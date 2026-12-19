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

import {
  ACCESS_REVOCATION_BATCH_SIZE,
  ACCESS_REVOCATION_LOCK_SECONDS,
  ACCESS_REVOCATION_CLEANUP_BATCH_SIZE,
  ACCESS_REVOCATION_MAX_RETRY_SECONDS,
} from './access-revocation.constants';

import type {
  ClaimedRevocationTask,
} from './types/claimed-revocation-task.type';

@Injectable()
export class AccessRevocationTaskService {
  private readonly logger = new Logger(
    AccessRevocationTaskService.name,
  );

  constructor(
    private readonly taskRepository:
      AccessRevocationTaskRepository,

    private readonly revocationRepository:
      AccessRevocationRepository,
  ) {}

  async processCreated(
    tasks: readonly ClaimedRevocationTask[],
  ): Promise<boolean> {
    let confirmed = true;

    for (
      let i = 0;
      i < tasks.length;
      i += ACCESS_REVOCATION_BATCH_SIZE
    ) {
      const batch = tasks.slice(
        i,
        i + ACCESS_REVOCATION_BATCH_SIZE,
      );

      const successful =
        await this.processBatch(batch);

      if (!successful) {
        confirmed = false;
      }
    }

    return confirmed;
  }

  async processPending(): Promise<void> {
    const tasks =
      await this.taskRepository.claimBatch(
        ACCESS_REVOCATION_BATCH_SIZE,
        ACCESS_REVOCATION_LOCK_SECONDS,
      );

    await this.processBatch(tasks);
  }

  async reconcile(): Promise<void> {
    const tasks =
      await this.taskRepository.claimBatch(
        ACCESS_REVOCATION_BATCH_SIZE,
        ACCESS_REVOCATION_LOCK_SECONDS,
        true,
      );

    await this.processBatch(tasks);
  }

  async cleanupExpired(): Promise<number> {
    return this.taskRepository
      .deleteExpiredBatch(
        ACCESS_REVOCATION_CLEANUP_BATCH_SIZE,
      );
  }

  private async processBatch(
    tasks: readonly ClaimedRevocationTask[],
  ): Promise<boolean> {
    const results = await Promise.allSettled(
      tasks.map((task) =>
        this.processTask(task),
      ),
    );

    let confirmed = true;

    for (const [index, result] of results.entries()) {
      if (result.status === 'rejected') {
        this.logger.error(
          `Revocation task ${tasks[index].id} failed`,
        );

        confirmed = false;

        continue;
      }

      if (!result.value) {
        confirmed = false;
      }
    }

    return confirmed;
  }

  private async processTask(
    task: ClaimedRevocationTask,
  ): Promise<boolean> {
    const ttlSeconds = Math.ceil(
      (
        task.expiresAt.getTime() -
        Date.now()
      ) / 1000,
    );

    if (ttlSeconds <= 0) {
      return true;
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
      } else {
        this.logger.warn(
          `Revocation task ${task.id} lost its lock`,
        );
      }

      return false;
    }

    try {
      const completed =
        await this.taskRepository.markCompleted(
          task.id,
          task.lockId,
        );

      if (!completed) {
        this.logger.warn(
          `Revocation task ${task.id} lost its lock after Redis confirmation`,
        );
      }
    } catch {
      this.logger.error(
        `Failed to persist Redis confirmation for task ${task.id}`,
      );
    }

    return true;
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
      ACCESS_REVOCATION_MAX_RETRY_SECONDS,
    );
  }
}