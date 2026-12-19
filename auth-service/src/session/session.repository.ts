import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  PrismaService,
} from '../prisma/prisma.service';

import type {
  CreateSessionInput,
} from './types/create-session.input';

import type {
  CreatedSession,
} from './types/created-session.type';

import type {
  LockedSession,
} from './types/locked-session.type';

import type {
  RevokeSessionsInput,
} from './types/revoke-sessions.input';

import type {
  UserSessionRecord,
} from './types/user-session.type';

import type {
  SessionTarget,
} from './types/session-target.type';

import type {
  RenameSessionInput,
} from './types/rename-session.input';

@Injectable()
export class SessionRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createInTransaction(
    input: CreateSessionInput,
    createdAt: Date,
    expiresAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<CreatedSession> {
    return transaction.session.create({
      data: {
        userId: input.userId,

        deviceId: input.deviceId ?? null,
        deviceName: input.deviceName ?? null,

        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,

        createdAt,
        lastSeenAt: createdAt,

        expiresAt,
      },

      select: {
        id: true,
        expiresAt: true,
      },
    });
  }

  async findUnrevokedForUpdateInTransaction(
    sessionId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<LockedSession | null> {
    const [session] =
      await transaction.$queryRaw<LockedSession[]>`
        SELECT
          "id",
          "user_id" AS "userId",
          "expires_at" AS "expiresAt"
        FROM "sessions"
        WHERE "id" = ${sessionId}::uuid
          AND "revoked_at" IS NULL
        FOR UPDATE
      `;

    return session ?? null;
  }

  async revokeActiveInTransaction(
    input: RevokeSessionsInput,
    transaction: Prisma.TransactionClient,
  ): Promise<{ id: string }[]> {
    if (
      !input.userId ||
      !input.reason ||
      !input.revokedAt
    ) {
      throw new Error(
        'Incomplete session revocation data',
      );
    }

    return transaction.session.updateManyAndReturn({
      where: {
        ...this.getRevocationFilter(input),

        userId: input.userId,

        revokedAt: null,

        expiresAt: {
          gt: input.revokedAt,
        },
      },

      data: {
        revokedAt: input.revokedAt,
        revocationReason: input.reason,
      },

      select: {
        id: true,
      },
    });
  }

  async findActiveUserSessions(
    userId: string,
    now: Date,
  ): Promise<UserSessionRecord[]> {
    return this.prisma.session.findMany({
      where: this.activeSessionsWhere(
        userId,
        now,
      ),

      orderBy: [
        {
          lastSeenAt: 'desc',
        },
        {
          id: 'asc',
        },
      ],

      select: {
        id: true,

        deviceName: true,
        sessionName: true,

        ipAddress: true,
        userAgent: true,

        expiresAt: true,
        lastSeenAt: true,
        createdAt: true,
      },
    });
  }

  async countActiveUserSessions(
    userId: string,
    now: Date,
  ): Promise<number> {
    return this.prisma.session.count({
      where: this.activeSessionsWhere(
        userId,
        now,
      ),
    });
  }

  async renameActiveSession(
    input: RenameSessionInput,
    now: Date,
  ): Promise<boolean> {
    const result =
      await this.prisma.session.updateMany({
        where: this.activeSessionWhere(
          input,
          now,
        ),

        data: {
          sessionName: input.sessionName,
        },
      });

    return result.count === 1;
  }

  async touchActiveSession(
    input: SessionTarget,
    seenAt: Date,
    updateBefore: Date,
  ): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        ...this.activeSessionWhere(
          input,
          seenAt,
        ),

        lastSeenAt: {
          lte: updateBefore,
        },
      },

      data: {
        lastSeenAt: seenAt,
      },
    });
  }

  async deleteEndedBatch(
    cutoff: Date,
    limit: number,
  ): Promise<number> {
    const result =
      await this.prisma.session.deleteMany({
        where: {
          OR: [
            {
              revokedAt: {
                lte: cutoff,
              },
            },
            {
              expiresAt: {
                lte: cutoff,
              },
            },
          ],
        
          refreshTokens: {
            none: {},
          },
        },
      
        limit,
      });
    
    return result.count;
  }


  // Приватные методы

  private getRevocationFilter(
    input: RevokeSessionsInput,
  ): Prisma.SessionWhereInput {
    switch (input.scope) {
      case 'ONE':
        if (input.sessionId) {
          return {
            id: input.sessionId,
          };
        }

        break;

      case 'OTHERS':
        if (input.currentSessionId) {
          return {
            id: {
              not: input.currentSessionId,
            },
          };
        }

        break;

      case 'DEVICE':
        if (input.deviceId) {
          return {
            deviceId: input.deviceId,
          };
        }

        break;

      case 'ALL':
        return {};
    }

    throw new Error(
      'Invalid session revocation scope',
    );
  }

  private activeSessionsWhere(
    userId: string,
    now: Date,
  ): Prisma.SessionWhereInput {
    if (!userId) {
      throw new Error(
        'Missing user ID for session lookup',
      );
    }

    return {
      userId,

      revokedAt: null,

      expiresAt: {
        gt: now,
      },

      refreshTokens: {
        some: {
          usedAt: null,
          revokedAt: null,

          expiresAt: {
            gt: now,
          },
        },
      },
    };
  }

  private activeSessionWhere(
    input: SessionTarget,
    now: Date,
  ): Prisma.SessionWhereInput {
    if (!input.sessionId) {
      throw new Error(
        'Missing session ID',
      );
    }

    return {
      ...this.activeSessionsWhere(
        input.userId,
        now,
      ),

      id: input.sessionId,
    };
  }
}