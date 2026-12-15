import {
  Injectable,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  createPrivateKey,
  type KeyObject,
} from 'node:crypto';

@Injectable()
export class AccessTokenConfig {
  readonly privateKey: KeyObject;
  readonly keyId: string;

  readonly issuer: string;
  readonly audience: string;

  readonly ttlSeconds: number;

  constructor(
    private readonly configService: ConfigService,
  ) {
    const privateKeyBase64 = this.configService.getOrThrow<string>(
      'JWT_ACCESS_PRIVATE_KEY_BASE64'
    );

    this.privateKey = createPrivateKey(
      Buffer.from(
        privateKeyBase64,
        'base64',
      ),
    );

    if (
      this.privateKey.asymmetricKeyType !== 'rsa' ||
      (this.privateKey.asymmetricKeyDetails
        ?.modulusLength ?? 0) < 2048
    ) {
      throw new Error(
        'JWT access private key must be RSA with at least 2048 bits',
      );
    }

    this.keyId =
      this.configService.getOrThrow<string>(
        'JWT_ACCESS_KEY_ID',
      );

    this.issuer =
      this.configService.getOrThrow<string>(
        'JWT_ACCESS_ISSUER',
      );

    this.audience =
      this.configService.getOrThrow<string>(
        'JWT_ACCESS_AUDIENCE',
      );

    this.ttlSeconds = this.parseTtl(
      this.configService.getOrThrow<string>(
        'JWT_ACCESS_EXPIRES_IN',
      ),
    );
  }

  private parseTtl(
    value: string,
  ): number {
    const match =
      value.trim().match(/^(\d+)(s|m|h|d)$/);

    if (!match) {
      throw new Error(
        'Invalid JWT_ACCESS_EXPIRES_IN format',
      );
    }

    const multipliers: Record<string, number> = {
      s: 1,
      m: 60,
      h: 3600,
      d: 86400,
    };

    const seconds =
      Number(match[1]) * multipliers[match[2]];

    if (
      !Number.isSafeInteger(seconds) ||
      seconds <= 0
    ) {
      throw new Error(
        'Invalid access token lifetime',
      );
    }

    return seconds;
  }
}