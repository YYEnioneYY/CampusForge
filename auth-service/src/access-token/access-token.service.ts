import {
  Injectable,
} from '@nestjs/common';

import {
  JwtService,
} from '@nestjs/jwt';

import {
  randomUUID,
} from 'node:crypto';

import {
  AccessTokenConfig,
} from './config/access-token.config';

import type {
  AccessTokenPayload,
} from './types/access-token-payload.type';

import type {
  IssueAccessTokenInput,
} from './types/issue-access-token.input';

import type {
  IssuedAccessToken,
} from './types/issued-access-token.type';

import {
  SessionExpiredError,
} from '../common/errors/session-expired.error';

@Injectable()
export class AccessTokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: AccessTokenConfig,
  ) {}

  async issue(
    input: IssueAccessTokenInput,
  ): Promise<IssuedAccessToken> {
    const issuedAt = Math.floor(Date.now() / 1000);

    const expiresAt = Math.min(
      issuedAt + this.config.ttlSeconds,
        
      Math.floor(
        input.sessionExpiresAt.getTime() / 1000,
      ),
    );
    
    if (
      !Number.isSafeInteger(expiresAt) ||
      expiresAt <= issuedAt
    ) {
      throw new SessionExpiredError();
    }

    const payload: AccessTokenPayload = {
      sub: input.userId,
      sid: input.sessionId,
      jti: randomUUID(),

      iss: this.config.issuer,
      aud: this.config.audience,

      iat: issuedAt,
      exp: expiresAt,
    };

    const token =
      await this.jwtService.signAsync(
        payload,
        {
          privateKey: this.config.privateKey,

          algorithm: 'RS256',

          header: {
            alg: 'RS256',
            typ: 'at+jwt',
            kid: this.config.keyId,
          },
        },
      );

    return {
      token,
      expiresAt: new Date(expiresAt * 1000),
    };
  }
}