import {
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  Cron,
} from '@nestjs/schedule';

import {
  SessionConfig,
} from '../config/session.config';

import {
  SessionRepository,
} from '../session.repository';

@Injectable()
export class SessionCleanupJob {
  private readonly logger = new Logger(
    SessionCleanupJob.name,
  );

  private readonly batchSize = 1_000;
  private readonly maxBatches = 10;

  constructor(
    private readonly repository: SessionRepository,
    private readonly config: SessionConfig,
  ) {}

  @Cron(
    '0 7 * * * *',
    {
      name: 'session-cleanup',
      waitForCompletion: true,
    },
  )
  async deleteEndedSessions(): Promise<void> {
    const cutoff = new Date(
      Date.now() - this.config.retentionMs,
    );

    let total = 0;

    for (
      let i = 0;
      i < this.maxBatches;
      i++
    ) {
      const count =
        await this.repository.deleteEndedBatch(
          cutoff,
          this.batchSize,
        );

      total += count;

      if (count < this.batchSize) {
        break;
      }
    }

    if (total > 0) {
      this.logger.log(
        `Deleted ${total} ended sessions`,
      );
    }
  }
}