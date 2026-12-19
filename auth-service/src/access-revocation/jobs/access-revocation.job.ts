import {
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  Interval,
} from '@nestjs/schedule';

import {
  AccessRevocationTaskService,
} from '../access-revocation-task.service';

import {
  ACCESS_REVOCATION_PROCESS_INTERVAL_MS,
  ACCESS_REVOCATION_CLEANUP_INTERVAL_MS,
  ACCESS_REVOCATION_RECONCILE_INTERVAL_MS,
} from '../access-revocation.constants';

@Injectable()
export class AccessRevocationJob {
  private readonly logger = new Logger(
    AccessRevocationJob.name,
  );

  private processing = false;

  private reconciling = false;

  private cleaning = false;

  constructor(
    private readonly taskService:
      AccessRevocationTaskService,
  ) {}

  @Interval(
    'access-revocation-processing',
    ACCESS_REVOCATION_PROCESS_INTERVAL_MS,
  )
  async process(): Promise<void> {
    if (this.processing) {
      return;
    }

    this.processing = true;

    try {
      await this.taskService.processPending();
    } catch {
      this.logger.error(
        'Failed to process access revocation tasks',
      );
    } finally {
      this.processing = false;
    }
  }

  @Interval(
    'access-revocation-reconciliation',
    ACCESS_REVOCATION_RECONCILE_INTERVAL_MS,
  )
  async reconcile(): Promise<void> {
    if (this.reconciling) {
      return;
    }

    this.reconciling = true;

    try {
      await this.taskService.reconcile();
    } catch {
      this.logger.error(
        'Failed to reconcile access revocation tasks',
      );
    } finally {
      this.reconciling = false;
    }
  }

  @Interval(
    'access-revocation-cleanup',
    ACCESS_REVOCATION_CLEANUP_INTERVAL_MS,
  )
  async cleanup(): Promise<void> {
    if (this.cleaning) {
      return;
    }

    this.cleaning = true;

    try {
      await this.taskService.cleanupExpired();
    } catch {
      this.logger.error(
        'Failed to clean up access revocation tasks',
      );
    } finally {
      this.cleaning = false;
    }
  }
}