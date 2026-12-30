import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
  SessionRevocationReason,
} from '../../generated/prisma/client';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  AuthRepository,
} from '../auth.repository';

import {
  AuthSessionService,
} from './auth-session.service';

import {
  SessionRefreshTokenService,
} from '../../refresh-token/session-refresh-token.service';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import type {
  SessionTarget,
} from '../../session/types/session-target.type';

import type {
  RevokeSessionsInput,
} from '../../session/types/revoke-sessions.input';

import {
  SessionRevocationService,
} from '../../session-revocation/session-revocation.service';

type LogoutScope =
  | 'CURRENT'
  | 'ALL'
  | 'OTHERS';

@Injectable()
export class LogoutService {
  constructor(
    private readonly prisma: PrismaService,

    private readonly repository: AuthRepository,

    private readonly refreshTokenService:
      SessionRefreshTokenService,

    private readonly authSessionService:
      AuthSessionService,

    private readonly sessionRevocationService:
      SessionRevocationService,
  ) {}

  async byRefreshToken(
    token: string,
    scope: LogoutScope,
  ): Promise<{ success: true }> {
    const tokenHash =
      this.refreshTokenService.getLookupHash(
        token,
      );

    if (!tokenHash) {
      this.invalidToken();
    }

    const tasks = await this.prisma.$transaction(
      async (transaction) => {
        const currentSession =
          await this.repository
            .lockLogoutSessionInTransaction(
              tokenHash,
              transaction,
            );

        if (!currentSession) {
          this.invalidToken();
        }

        const revokedAt = new Date();

        const input = this.buildRevocationInput(
          scope,
          currentSession,
          revokedAt,
        );

        const revocation =
          await this.sessionRevocationService
            .revokeInTransaction(
              input,
              transaction,
            );
          
        if (
          scope !== 'OTHERS' &&
          !revocation.sessionIds.includes(
            currentSession.sessionId,
          )
        ) {
          this.invalidToken();
        }

        return revocation.tasks;
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    await this.sessionRevocationService
      .processAfterCommit(tasks);

    return {
      success: true,
    };
  }

  private buildRevocationInput(
    scope: LogoutScope,
    currentSession: SessionTarget,
    revokedAt: Date,
  ): RevokeSessionsInput {
    const {
      userId,
      sessionId,
    } = currentSession;

    switch (scope) {
      case 'CURRENT':
        return {
          scope: 'ONE',

          userId,
          sessionId,

          reason:
            SessionRevocationReason.LOGOUT,

          revokedAt,
        };

      case 'ALL':
        return {
          scope: 'ALL',

          userId,

          reason:
            SessionRevocationReason.LOGOUT_ALL,

          revokedAt,
        };

      case 'OTHERS':
        return {
          scope: 'OTHERS',

          userId,

          currentSessionId: sessionId,

          reason:
            SessionRevocationReason.LOGOUT_ALL,

          revokedAt,
        };
    }
  }

  private invalidToken(): never {
    throwRpcError(
      RpcErrorCode.INVALID_REFRESH_TOKEN,
      'Invalid refresh token',
    );
  }
}