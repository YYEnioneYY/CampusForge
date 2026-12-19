import {
  Inject,
  Injectable,
} from '@nestjs/common';

import {
  ACCESS_TOKEN_TTL_SECONDS,
} from '../access-token/access-token.module';

import {
  AccessRevocationRepository,
} from './access-revocation.repository';

import {
  AccessRevocationScope,
} from '../generated/prisma/client';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  AccessRevocationTaskRepository,
} from './access-revocation-task.repository';

import {
  AccessRevocationTaskService,
} from './access-revocation-task.service';

import {
  RpcErrorCode,
} from '../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../common/rpc/throw-rpc-error';

import type {
  ClaimedRevocationTask,
} from './types/claimed-revocation-task.type';

@Injectable()
export class AccessRevocationService {
  constructor(
    private readonly repository:
      AccessRevocationRepository,

    private readonly taskRepository:
      AccessRevocationTaskRepository,

    private readonly taskService:
      AccessRevocationTaskService,

    @Inject(ACCESS_TOKEN_TTL_SECONDS)
    private readonly ttlSeconds: number,
  ) {}

  async enqueueUserRevocationInTransaction(
    userId: string,
    revokedAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<ClaimedRevocationTask[]> {
    return this.taskRepository.createInTransaction(
      AccessRevocationScope.USER,
      [userId],
      revokedAt,
      this.getRevocationExpiresAt(revokedAt),
      transaction,
    );
  }
  
  async enqueueSessionRevocationsInTransaction(
    sessionIds: readonly string[],
    revokedAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<ClaimedRevocationTask[]> {
    return this.taskRepository.createInTransaction(
      AccessRevocationScope.SESSION,
      sessionIds,
      revokedAt,
      this.getRevocationExpiresAt(revokedAt),
      transaction,
    );
  }
  
  async processCreatedTasks(
    tasks: readonly ClaimedRevocationTask[],
  ): Promise<void> {
    const confirmed =
      await this.taskService.processCreated(
        tasks,
      );
    
    if (!confirmed) {
      throwRpcError(
        RpcErrorCode.ACCESS_REVOCATION_PENDING,
        'The operation was committed, but access revocation is pending',
      );
    }
  }

  private getRevocationExpiresAt(
    revokedAt: Date,
  ): Date {
    const timestamp = revokedAt.getTime();

    if (
      !Number.isSafeInteger(timestamp) ||
      timestamp < 0
    ) {
      throw new Error(
        'Invalid access revocation date',
      );
    }

    return new Date(
      Math.max(
        Date.now(),
        timestamp,
      ) + this.ttlSeconds * 1000,
    );
  }

  // OLD
  async revokeSession(
    sessionId: string,
  ): Promise<void> {
    await this.repository.markSessionRevoked(
      sessionId,
      this.ttlSeconds,
    );
  }

  async revokeSessions(
    sessionIds: readonly string[],
  ): Promise<void> {
    const ids = [
      ...new Set(sessionIds),
    ];

    const batchSize = 50;

    let firstFailure:
      | PromiseRejectedResult
      | undefined;

    for (
      let i = 0;
      i < ids.length;
      i += batchSize
    ) {
      const batch = ids.slice(
        i,
        i + batchSize,
      );

      const results = await Promise.allSettled(
        batch.map((sessionId) =>
          this.revokeSession(sessionId),
        ),
      );

      firstFailure ??= results.find(
        (result) =>
          result.status === 'rejected',
      );
    }

    if (firstFailure) {
      throw firstFailure.reason;
    }
  }

  async revokeUserAccessTokens(
    userId: string,
    revokedAt: Date,
  ): Promise<void> {
    const revokedAfter = Math.floor(
      revokedAt.getTime() / 1000,
    );

    if (
      !Number.isSafeInteger(revokedAfter) ||
      revokedAfter < 0
    ) {
      throw new Error(
        'Invalid access revocation date',
      );
    }

    await this.repository.advanceUserRevokedAfter(
      userId,
      revokedAfter,
      this.ttlSeconds,
    );
  }
}