import {
  Injectable,
} from '@nestjs/common';

import {
  createHmac,
  randomBytes,
} from 'node:crypto';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  RefreshTokenConfig,
} from './config/refresh-token.config';

import {
  SessionRefreshTokenRepository,
} from './session-refresh-token.repository';

import type {
  IssueRefreshTokenInput,
} from './types/issue-refresh-token.input';

import type {
  IssuedRefreshToken,
} from './types/issued-refresh-token.type';

import type {
  ConsumeRefreshTokenResult,
} from './types/consume-refresh-token-result.type';

@Injectable()
export class SessionRefreshTokenService {
  constructor(
    private readonly repository: SessionRefreshTokenRepository,
    private readonly config: RefreshTokenConfig,
  ) {}

  async issueInTransaction(
    input: IssueRefreshTokenInput,
    transaction: Prisma.TransactionClient,
  ): Promise<IssuedRefreshToken> {
    const now = Date.now();

    const expiresAt = this.calculateExpiresAt(
      now,
      input.sessionExpiresAt,
    );

    const token = this.generateToken();

    const tokenHash = this.hashToken(token);

    await this.repository.createInTransaction(
      {
        sessionId: input.sessionId,
        tokenHash,
        expiresAt,
      },
      transaction,
    );

    return {
      token,
      expiresAt,
    };
  }

  async consumeInTransaction(
    token: string,
    transaction: Prisma.TransactionClient,
  ): Promise<ConsumeRefreshTokenResult> {
    if (
      token.length !== 43 ||
      !/^[A-Za-z0-9_-]+$/.test(token)
    ) {
      return {
        status: 'INVALID',
      };
    }

    const tokenHash = this.hashToken(token);

    const now = new Date();

    const sessionId =
      await this.repository.tryConsumeInTransaction(
        tokenHash,
        now,
        transaction,
      );

    if (sessionId) {
      return {
        status: 'CONSUMED',
        sessionId,
      };
    }

    const usedSessionId =
      await this.repository.findUsedSessionIdInTransaction(
        tokenHash,
        now,
        transaction,
      );

    if (usedSessionId) {
      return {
        status: 'REUSED',
        sessionId: usedSessionId,
      };
    }

    return {
      status: 'INVALID',
    };
  }

  async revokeActiveForSessionsInTransaction(
    sessionIds: string[],
    revokedAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<number> {
    if (sessionIds.length === 0) {
      return 0;
    }
  
    return this.repository
      .revokeActiveForSessionsInTransaction(
        sessionIds,
        revokedAt,
        transaction,
      );
  }

  private generateToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private hashToken(
    token: string,
  ): string {
    return createHmac(
      'sha256',
      this.config.hashSecret,
    )
      .update(token)
      .digest('hex');
  }

  private calculateExpiresAt(
    now: number,
    sessionExpiresAt: Date,
  ): Date {
    const sessionExpiresAtMs =
      sessionExpiresAt.getTime();

    if (
      !Number.isFinite(sessionExpiresAtMs) ||
      sessionExpiresAtMs <= now
    ) {
      throw new Error(
        'Cannot issue a refresh token for an expired session',
      );
    }

    const tokenExpiresAt =
      now + this.config.ttlSeconds * 1000;

    return new Date(
      Math.min(
        tokenExpiresAt,
        sessionExpiresAtMs,
      ),
    );
  }
}