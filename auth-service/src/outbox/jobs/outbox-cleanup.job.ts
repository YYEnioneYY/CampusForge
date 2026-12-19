import {
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  Interval,
} from '@nestjs/schedule';

import {
  OutboxConfig,
} from '../config/outbox.config';

import {
  OutboxRepository,
} from '../outbox.repository';

import {
  OUTBOX_CLEANUP_INTERVAL_MS,
  OUTBOX_CLEANUP_BATCH_SIZE,
} from '../outbox.constants';

@Injectable()
export class OutboxCleanupJob {
  private readonly logger = new Logger(
    OutboxCleanupJob.name,
  );

  private running = false;

  constructor(
    private readonly repository:
      OutboxRepository,

    private readonly config:
      OutboxConfig,
  ) {}

  @Interval(
    'outbox-cleanup',
    OUTBOX_CLEANUP_INTERVAL_MS,
  )
  async run(): Promise<void> {
    if (
      !this.config.cleanupEnabled ||
      this.running
    ) {
      return;
    }

    this.running = true;

    try {
      const deleted =
        await this.repository.deletePublishedBatch(
          this.config.retentionDays,
          OUTBOX_CLEANUP_BATCH_SIZE,
        );

      if (deleted > 0) {
        this.logger.debug(
          `Deleted ${deleted} published outbox events`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Failed to clean up outbox events',
        error instanceof Error
          ? error.stack
          : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}