import {
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  AccessRevocationScope,
} from '../generated/prisma/client';

import {
  AccessRevocationRepository,
} from './access-revocation.repository';

import {
  AccessRevocationTaskRepository,
} from './access-revocation-task.repository';

import type {
  ClaimedRevocationTask,
} from './types/claimed-revocation-task.type';

@Injectable()
export class AccessRevocationTaskService {
  private readonly logger = new Logger(
    AccessRevocationTaskService.name,
  );

  private readonly batchSize = 20;
  private readonly lockSeconds = 15;

  constructor(
    private readonly taskRepository:
      AccessRevocationTaskRepository,

    private readonly revocationRepository:
      AccessRevocationRepository,
  ) {}

  async processPending(): Promise<void> {
    const tasks =
      await this.taskRepository.claimBatch(
        this.batchSize,
        this.lockSeconds,
      );

    await this.processBatch(tasks);
  }

  async processCreated(
    taskIds: readonly string[],
  ): Promise<void> {
    if (taskIds.length === 0) {
      return;
    }

    for (
      let i = 0;
      i < taskIds.length;
      i += this.batchSize
    ) {
      const ids = taskIds.slice(
        i,
        i + this.batchSize,
      );

      const tasks =
        await this.taskRepository.claimBatch(
          this.batchSize,
          this.lockSeconds,
          ids,
        );

      await this.processBatch(tasks);
    }

    const pending =
      await this.taskRepository.hasPending(
        taskIds,
      );

    if (pending) {
      throw new Error(
        'Access revocation is pending',
      );
    }
  }

  async cleanupExpired(): Promise<number> {
    return this.taskRepository
      .deleteExpiredBatch(500);
  }

  private async processBatch(
    tasks: ClaimedRevocationTask[],
  ): Promise<void> {
    const results = await Promise.allSettled(
      tasks.map((task) =>
        this.processTask(task),
      ),
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error(
          'Failed to persist access revocation task state',
        );
      }
    }
  }

  private async processTask(
    task: ClaimedRevocationTask,
  ): Promise<void> {
    const ttlSeconds = Math.ceil(
      (
        task.expiresAt.getTime() -
        Date.now()
      ) / 1000,
    );

    if (ttlSeconds <= 0) {
      return;
    }

    try {
      await this.applyRevocation(
        task,
        ttlSeconds,
      );
    } catch {
      const delaySeconds =
        this.getRetryDelaySeconds(
          task.attempts,
        );

      const updated =
        await this.taskRepository.reschedule(
          task.id,
          task.lockId,
          delaySeconds,
          'Redis revocation failed',
        );

      if (updated) {
        this.logger.warn(
          `Revocation task ${task.id} failed, retry in ${delaySeconds}s`,
        );
      }

      return;
    }

    const completed =
      await this.taskRepository.markCompleted(
        task.id,
        task.lockId,
      );

    if (!completed) {
      this.logger.warn(
        `Revocation task ${task.id} lost its lock`,
      );
    }
  }

  private async applyRevocation(
    task: ClaimedRevocationTask,
    ttlSeconds: number,
  ): Promise<void> {
    switch (task.scope) {
      case AccessRevocationScope.USER: {
        const revokedAfter = Math.floor(
          task.revokedAt.getTime() / 1000,
        );

        await this.revocationRepository
          .advanceUserRevokedAfter(
            task.targetId,
            revokedAfter,
            ttlSeconds,
          );

        return;
      }

      case AccessRevocationScope.SESSION: {
        await this.revocationRepository
          .markSessionRevoked(
            task.targetId,
            ttlSeconds,
          );

        return;
      }

      default:
        throw new Error(
          'Unsupported access revocation scope',
        );
    }
  }

  private getRetryDelaySeconds(
    attempts: number,
  ): number {
    return Math.min(
      2 ** Math.min(
        Math.max(attempts - 1, 0),
        5,
      ),
      30,
    );
  }
}