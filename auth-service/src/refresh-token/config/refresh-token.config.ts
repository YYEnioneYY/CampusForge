import {
  Injectable,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

@Injectable()
export class RefreshTokenConfig {
  readonly hashSecret: string;
  readonly ttlSeconds: number;

  constructor(
    private readonly configService: ConfigService,
  ) {
    this.hashSecret =
      this.configService.getOrThrow<string>(
        'REFRESH_TOKEN_HASH_SECRET',
      );

    this.ttlSeconds = Number(
      this.configService.getOrThrow<string>(
        'REFRESH_TOKEN_TTL_SECONDS',
      ),
    );

    if (
      !Number.isSafeInteger(this.ttlSeconds) ||
      this.ttlSeconds <= 0 ||
      !Number.isSafeInteger(this.ttlSeconds * 1000)
    ) {
      throw new Error(
        'Invalid refresh token lifetime',
      );
    }
  }
}