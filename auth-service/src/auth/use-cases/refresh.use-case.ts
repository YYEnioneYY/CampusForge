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
  SessionService,
} from '../../session/session.service';

import {
  SessionRefreshTokenService,
} from '../../refresh-token/session-refresh-token.service';

import {
  AuthSessionService,
} from '../services/auth-session.service';

import {
  AccessRevocationService,
} from '../../access-revocation/access-revocation.service';

import {
  SessionExpiredError,
} from '../../common/errors/session-expired.error';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import type {
  RefreshInput,
} from '../types/refresh.input';

import type {
  AuthTokens,
} from '../types/auth-response.type';

import { SessionRevocationService } from 'src/session-revocation/session-revocation.service';

@Injectable()
export class RefreshUseCase {
  constructor(
    private readonly prisma: PrismaService,

    private readonly repository: AuthRepository,

    private readonly sessionService: SessionService,

    private readonly refreshTokenService:
      SessionRefreshTokenService,

    private readonly authSessionService:
      AuthSessionService,

    private readonly accessRevocationService:
      AccessRevocationService,

    private readonly sessionRevocationService:
      SessionRevocationService,
  ) {}

  async execute(
    input: RefreshInput,
  ): Promise<{ tokens: AuthTokens }> {
    const tokenHash =
      this.refreshTokenService.getLookupHash(
        input.refreshToken,
      );

    if (!tokenHash) {
      this.invalidToken();
    }

    const result = await this.prisma.$transaction(
      (transaction) =>
        this.rotateInTransaction(
          tokenHash,
          transaction,
        ),
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    if (result.status === 'REUSED') {
      await this.sessionRevocationService
        .processAfterCommit(
          result.tasks,
        );
      
      this.invalidToken();
    }

    return {
      tokens: result.tokens,
    };
  }

  private async rotateInTransaction(
    tokenHash: string,
    transaction: Prisma.TransactionClient,
  ) {
    const owner =
      await this.repository
        .lockRefreshOwnerInTransaction(
          tokenHash,
          transaction,
        );

    if (!owner) {
      this.invalidToken();
    }

    const session =
      await this.sessionService
        .findActiveForUpdateInTransaction(
          owner.sessionId,
          transaction,
        );

    if (
      !session ||
      session.userId !== owner.userId
    ) {
      this.invalidToken();
    }

    const consumed =
      await this.refreshTokenService
        .consumeByHashInTransaction(
          tokenHash,
          transaction,
        );

    if (
      consumed.status === 'INVALID' ||
      consumed.sessionId !== session.id
    ) {
      this.invalidToken();
    }

    if (consumed.status === 'REUSED') {
      const revocation =
        await this.sessionRevocationService
          .revokeInTransaction(
            {
              scope: 'ONE',
            
              userId: session.userId,
              sessionId: session.id,
            
              reason:
                SessionRevocationReason.TOKEN_REUSE,
            
              revokedAt: new Date(),
            },
            transaction,
          );
        
      return {
        status: 'REUSED' as const,
      
        tasks: revocation.tasks,
      };
    }

    if (owner.isDeleted) {
      throwRpcError(
        RpcErrorCode.USER_DELETED,
        'User account was deleted',
      );
    }

    if (owner.isBlocked) {
      throwRpcError(
        RpcErrorCode.USER_BLOCKED,
        'User account is blocked',
      );
    }

    try {
      const tokens =
        await this.authSessionService
          .issueTokensInTransaction(
            session,
            transaction,
          );

      return {
        status: 'ROTATED' as const,
        tokens,
      };
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        this.invalidToken();
      }

      throw error;
    }
  }

  private invalidToken(): never {
    throwRpcError(
      RpcErrorCode.INVALID_REFRESH_TOKEN,
      'Invalid refresh token',
    );
  }
}