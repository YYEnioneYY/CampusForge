import {
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  Cron,
  CronExpression,
} from '@nestjs/schedule';

import {
  SessionRefreshTokenRepository,
} from '../session-refresh-token.repository';

@Injectable()
export class SessionRefreshTokenCleanupJob {
  private readonly logger = new Logger(
    SessionRefreshTokenCleanupJob.name,
  );

  constructor(
    private readonly repository: SessionRefreshTokenRepository,
  ) {}

  @Cron(
    CronExpression.EVERY_5_MINUTES,
    {
      name: 'session-refresh-token-cleanup',
      waitForCompletion: true,
    },
  )
  async deleteExpiredTokens(): Promise<void> {
    const cutoff = new Date();

    const batchSize = 1_000;
    const maxBatches = 10;

    let total = 0;

    for (let i = 0; i < maxBatches; i++) {
      const count =
        await this.repository.deleteExpiredBatch(
          cutoff,
          batchSize,
        );

      total += count;

      if (count < batchSize) {
        break;
      }
    }

    if (total > 0) {
      this.logger.log(
        `Deleted ${total} expired session refresh tokens`,
      );
    }
  }
}