import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  SessionService,
} from '../session/session.service';

import {
  SessionRefreshTokenService,
} from '../refresh-token/session-refresh-token.service';

import {
  AccessRevocationService,
} from '../access-revocation/access-revocation.service';

import type {
  RevokeSessionsInput,
} from '../session/types/revoke-sessions.input';

import type {
  ClaimedRevocationTask,
} from '../access-revocation/types/claimed-revocation-task.type';

import type {
  SessionRevocationResult,
} from './types/session-revocation-result.type';

@Injectable()
export class SessionRevocationService {
  constructor(
    private readonly sessionService:
      SessionService,

    private readonly refreshTokenService:
      SessionRefreshTokenService,

    private readonly accessRevocationService:
      AccessRevocationService,
  ) {}

  async revokeInTransaction(
    input: RevokeSessionsInput,
    transaction: Prisma.TransactionClient,
  ): Promise<SessionRevocationResult> {
    const sessionIds =
      await this.sessionService.revokeInTransaction(
        input,
        transaction,
      );

    if (sessionIds.length === 0) {
      return {
        sessionIds,
        tasks: [],
      };
    }

    await this.refreshTokenService
      .revokeActiveForSessionsInTransaction(
        sessionIds,
        input.revokedAt,
        transaction,
      );

    const tasks =
      await this.accessRevocationService
        .enqueueSessionRevocationsInTransaction(
          sessionIds,
          input.revokedAt,
          transaction,
        );

    return {
      sessionIds,
      tasks,
    };
  }

  processAfterCommit(
    tasks: readonly ClaimedRevocationTask[],
  ): Promise<void> {
    return this.accessRevocationService
      .processCreatedTasks(tasks);
  }
}