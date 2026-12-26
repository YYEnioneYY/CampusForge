import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../../generated/prisma/client';

import {
  SessionService,
} from '../../session/session.service';

import {
  SessionRefreshTokenService,
} from '../../refresh-token/session-refresh-token.service';

import {
  AccessTokenService,
} from '../../access-token/access-token.service';

import type {
  CreateSessionInput,
} from '../../session/types/create-session.input';

import type {
  AuthTokens,
} from '../types/auth-response.type';

import type {
  RevokeSessionsInput,
} from '../../session/types/revoke-sessions.input';

import type {
  LockedSession,
} from '../../session/types/locked-session.type';

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly sessionService: SessionService,

    private readonly refreshTokenService:
      SessionRefreshTokenService,

    private readonly accessTokenService:
      AccessTokenService,
  ) {}

  async startInTransaction(
    input: CreateSessionInput,
    transaction: Prisma.TransactionClient,
  ): Promise<AuthTokens> {
    const session =
      await this.sessionService.createInTransaction(
        input,
        transaction,
      );
    
    return this.issueTokensInTransaction(
      {
        ...session,
      
        userId: input.userId,
      },
      transaction,
    );
  }
  
  async issueTokensInTransaction(
    session: LockedSession,
    transaction: Prisma.TransactionClient,
  ): Promise<AuthTokens> {
    const refreshToken =
      await this.refreshTokenService.issueInTransaction(
        {
          sessionId: session.id,
          sessionExpiresAt: session.expiresAt,
        },
        transaction,
      );
    
    const accessToken =
      await this.accessTokenService.issue({
        userId: session.userId,
      
        sessionId: session.id,
        sessionExpiresAt: session.expiresAt,
      });
    
    return {
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
    
      refreshToken: refreshToken.token,
      refreshTokenExpiresAt: refreshToken.expiresAt,
    };
  }

  async revokeInTransaction(
    input: RevokeSessionsInput,
    transaction: Prisma.TransactionClient,
  ): Promise<string[]> {
    const sessionIds =
      await this.sessionService.revokeInTransaction(
        input,
        transaction,
      );

    await this.refreshTokenService
      .revokeActiveForSessionsInTransaction(
        sessionIds,
        input.revokedAt,
        transaction,
      );

    return sessionIds;
  }
}