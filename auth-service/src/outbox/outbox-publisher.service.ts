import {
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  ClientKafka,
} from '@nestjs/microservices';

import {
  randomUUID,
} from 'node:crypto';

import {
  lastValueFrom,
} from 'rxjs';

import {
  OUTBOX_KAFKA_CLIENT,
} from './outbox.constants';

import {
  OutboxConfig,
} from './config/outbox.config';

import {
  OutboxRepository,
} from './outbox.repository';

import type {
  ClaimedOutboxEvent,
} from './types/claimed-outbox-event.type';

@Injectable()
export class OutboxPublisherService {
  private readonly logger = new Logger(
    OutboxPublisherService.name,
  );

  constructor(
    @Inject(OUTBOX_KAFKA_CLIENT)
    private readonly kafkaClient: ClientKafka,

    private readonly repository:
      OutboxRepository,

    private readonly config:
      OutboxConfig,
  ) {}

  async publishBatch(): Promise<void> {
    const workerId = randomUUID();

    const events =
      await this.repository.claimBatch({
        workerId,

        batchSize:
          this.config.batchSize,

        lockTimeoutSeconds:
          this.config.lockTimeoutSeconds,
      });

    for (const event of events) {
      await this.publishEvent(
        event,
        workerId,
      );
    }
  }

  private async publishEvent(
    event: ClaimedOutboxEvent,
    workerId: string,
  ): Promise<void> {
    try {
      await lastValueFrom(
        this.kafkaClient.emit(
          event.topic,
          {
            key: event.partitionKey,

            value: event.payload,

            headers: {
              'x-event-id':
                event.id,

              'x-event-type':
                event.eventType,

              'x-event-version':
                String(event.eventVersion),
            },
          },
        ),
      );
    } catch (error) {
      await this.handlePublishFailure(
        event,
        workerId,
        error,
      );

      return;
    }

    try {
      const updated =
        await this.repository.markPublished({
          eventId: event.id,
          workerId,
        });

      if (!updated) {
        this.logger.warn(
          `Outbox event ${event.id} lost its lock after Kafka ACK`,
        );

        return;
      }

      this.logger.debug(
        `Published event ${event.id} to ${event.topic}`,
      );
    } catch (error) {
      this.logger.error(
        `Kafka acknowledged ${event.id}, but saving PUBLISHED failed`,
        this.getErrorStack(error),
      );
    }
  }

  private async handlePublishFailure(
    event: ClaimedOutboxEvent,
    workerId: string,
    error: unknown,
  ): Promise<void> {
    const delaySeconds =
      this.getRetryDelaySeconds(
        event.attempts,
      );

    const nextAttemptAt = new Date(
      Date.now() + delaySeconds * 1000,
    );

    try {
      const result =
        await this.repository.markFailed({
          eventId: event.id,

          workerId,

          attempts: event.attempts,

          maxAttempts:
            this.config.maxAttempts,

          nextAttemptAt,

          errorMessage:
            this.getErrorMessage(error),
        });

      if (!result.updated) {
        this.logger.warn(
          `Outbox event ${event.id} lost its lock`,
        );

        return;
      }

      if (result.dead) {
        this.logger.error(
          `Outbox event ${event.id} moved to DEAD after ${event.attempts} attempts`,
        );

        return;
      }

      this.logger.warn(
        `Failed to publish ${event.id}, retry in ${delaySeconds}s`,
      );
    } catch (markError) {
      this.logger.error(
        `Failed to persist publishing error for event ${event.id}`,
        this.getErrorStack(markError),
      );
    }
  }

  private getRetryDelaySeconds(
    attempts: number,
  ): number {
    return Math.min(
      5 * 2 ** Math.max(
        0,
        Math.min(attempts - 1, 6),
      ),
      300,
    );
  }

  private getErrorMessage(
    error: unknown,
  ): string {
    if (error instanceof Error) {
      return `${error.name}: ${error.message}`
        .slice(0, 4_000);
    }

    return 'Unknown Kafka publishing error';
  }

  private getErrorStack(
    error: unknown,
  ): string | undefined {
    return error instanceof Error
      ? error.stack
      : undefined;
  }
}