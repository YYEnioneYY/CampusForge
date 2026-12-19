import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import type {
  CreateSessionInput,
} from './types/create-session.input';

import type {
  CreatedSession,
} from './types/created-session.type';

import type {
  LockedSession,
} from './types/locked-session.type';

@Injectable()
export class SessionRepository {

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
}