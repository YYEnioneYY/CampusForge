import {
  Injectable,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

@Injectable()
export class SessionConfig {
  readonly absoluteTtlMs: number;
  readonly activityUpdateIntervalMs: number;

  constructor(
    config: ConfigService,
  ) {
    const seconds = Number(
      config.get<string>(
        'SESSION_ABSOLUTE_TTL_SECONDS',
      ) ?? 7_776_000,
    );

    this.absoluteTtlMs = seconds * 1000;

    if (
      !Number.isSafeInteger(seconds) ||
      seconds <= 0 ||
      !Number.isFinite(
        new Date(
          Date.now() + this.absoluteTtlMs,
        ).getTime(),
      )
    ) {
      throw new Error(
        'Invalid session lifetime',
      );
    }

    const activityIntervalSeconds = Number(
      config.getOrThrow<string>(
        'SESSION_ACTIVITY_UPDATE_INTERVAL_SECONDS',
      ),
    );

    if (
      !Number.isSafeInteger(activityIntervalSeconds) ||
      activityIntervalSeconds < 0 ||
      !Number.isSafeInteger(activityIntervalSeconds * 1000)
    ) {
      throw new Error(
        'Invalid session activity update interval',
      );
    }

    this.activityUpdateIntervalMs = activityIntervalSeconds * 1000;
  }
}