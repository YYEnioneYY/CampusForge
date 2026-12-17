import {
  Injectable,
} from '@nestjs/common';

import {
  PrismaService,
} from '../prisma/prisma.service';

import type {
  Prisma,
} from '../generated/prisma/client';

import type {
  CreateSessionRefreshTokenInput,
} from './types/create-session-refresh-token.input';

@Injectable()
export class SessionRefreshTokenRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createInTransaction(
    input: CreateSessionRefreshTokenInput,
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.sessionRefreshToken.create({
      data: {
        sessionId: input.sessionId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },

      select: {
        id: true,
      },
    });
  }

  async tryConsumeInTransaction(
    tokenHash: string,
    now: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<string | null> {
    const [token] =
      await transaction.sessionRefreshToken
        .updateManyAndReturn({
          where: {
            tokenHash,

            usedAt: null,
            revokedAt: null,

            expiresAt: {
              gt: now,
            },
          },

          data: {
            usedAt: now,
          },

          select: {
            sessionId: true,
          },
        });

    return token?.sessionId ?? null;
  }

  async findUsedSessionIdInTransaction(
    tokenHash: string,
    now: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<string | null> {
    const token =
      await transaction.sessionRefreshToken
        .findUnique({
          where: {
            tokenHash,

            usedAt: {
              not: null,
            },

            revokedAt: null,

            expiresAt: {
              gt: now,
            },
          },

          select: {
            sessionId: true,
          },
        });

    return token?.sessionId ?? null;
  }

  async revokeActiveForSessionsInTransaction(
    sessionIds: string[],
    revokedAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<number> {
    const result =
      await transaction.sessionRefreshToken
        .updateMany({
          where: {
            sessionId: {
              in: sessionIds,
            },

            usedAt: null,
            revokedAt: null,

            expiresAt: {
              gt: revokedAt,
            },
          },

          data: {
            revokedAt,
          },
        });

    return result.count;
  }

  async deleteExpiredBatch(
    cutoff: Date,
    limit: number,
  ): Promise<number> {
    const result =
      await this.prisma.sessionRefreshToken
        .deleteMany({
          where: {
            expiresAt: {
              lte: cutoff,
            },
          },
        
          limit,
        });
      
    return result.count;
  }
}