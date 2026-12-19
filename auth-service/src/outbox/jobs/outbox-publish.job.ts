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
  OUTBOX_PUBLISH_INTERVAL_MS,
} from '../outbox.constants';

import {
  OutboxPublisherService,
} from '../outbox-publisher.service';

@Injectable()
export class OutboxPublishJob {
  private readonly logger = new Logger(
    OutboxPublishJob.name,
  );

  private processing = false;

  constructor(
    private readonly config:
      OutboxConfig,

    private readonly publisher:
      OutboxPublisherService,
  ) {}

  @Interval(
    'outbox-publisher',
    OUTBOX_PUBLISH_INTERVAL_MS,
  )
  async run(): Promise<void> {
    if (
      !this.config.enabled ||
      this.processing
    ) {
      return;
    }

    this.processing = true;

    try {
      await this.publisher.publishBatch();
    } catch (error) {
      this.logger.error(
        'Failed to process outbox batch',
        error instanceof Error
          ? error.stack
          : undefined,
      );
    } finally {
      this.processing = false;
    }
  }
}