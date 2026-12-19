import {
  Injectable,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

@Injectable()
export class OutboxConfig {
  readonly batchSize: number;

  readonly maxAttempts: number;

  readonly lockTimeoutSeconds: number;

  readonly enabled: boolean;

  readonly concurrency: number;

  readonly cleanupEnabled: boolean;

  readonly retentionDays: number;

  constructor(
    private readonly configService: ConfigService,
  ) {
    this.batchSize =
      this.getPositiveInteger(
        'OUTBOX_BATCH_SIZE',
        20,
      );

    this.maxAttempts =
      this.getPositiveInteger(
        'OUTBOX_MAX_ATTEMPTS',
        25,
      );

    this.lockTimeoutSeconds =
      this.getPositiveInteger(
        'OUTBOX_LOCK_TIMEOUT_SECONDS',
        300,
      );

    this.enabled =
      this.getBoolean(
        'OUTBOX_PUBLISHER_ENABLED',
        true,
      );

    this.concurrency =
      this.getPositiveInteger(
        'OUTBOX_PUBLISH_CONCURRENCY',
        4,
      );
    
    this.cleanupEnabled =
      this.getBoolean(
        'OUTBOX_CLEANUP_ENABLED',
        false,
      );
    
    this.retentionDays =
      this.getPositiveInteger(
        'OUTBOX_RETENTION_DAYS',
        14,
      );
    
    if (this.lockTimeoutSeconds < 3) {
      throw new Error(
        'OUTBOX_LOCK_TIMEOUT_SECONDS must be at least 3',
      );
    }
  }

  private getPositiveInteger(
    key: string,
    defaultValue: number,
  ): number {
    const rawValue =
      this.configService.get<string | number>(
        key,
      );

    if (
      rawValue === undefined ||
      rawValue === null
    ) {
      return defaultValue;
    }

    const value = Number(rawValue);

    if (
      !Number.isSafeInteger(value) ||
      value <= 0
    ) {
      throw new Error(
        `${key} must be a positive integer`,
      );
    }

    return value;
  }

  private getBoolean(
    key: string,
    defaultValue: boolean,
  ): boolean {
    const rawValue =
      this.configService.get<string | boolean>(
        key,
      );

    if (
      rawValue === undefined ||
      rawValue === null
    ) {
      return defaultValue;
    }

    if (typeof rawValue === 'boolean') {
      return rawValue;
    }

    if (rawValue === 'true') {
      return true;
    }

    if (rawValue === 'false') {
      return false;
    }

    throw new Error(
      `${key} must be true or false`,
    );
  }
}