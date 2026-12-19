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

@Injectable()
export class AccessRevocationJob {
  private readonly logger = new Logger(
    AccessRevocationJob.name,
  );

  private processing = false;

  private cleaning = false;

  constructor(
    private readonly taskService:
      AccessRevocationTaskService,
  ) {}

  @Interval(
    'access-revocation-processing',
    1_000,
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
    'access-revocation-cleanup',
    60_000,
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