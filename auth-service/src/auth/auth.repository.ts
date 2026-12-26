import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

@Injectable()
export class AuthRepository {
  async lockRefreshOwnerInTransaction(
    tokenHash: string,
    transaction: Prisma.TransactionClient,
  ) {
    const [owner] =
      await transaction.$queryRaw<{
        userId: string;
        sessionId: string;

        isDeleted: boolean;
        isBlocked: boolean;
      }[]>`
        SELECT
          u."id" AS "userId",

          s."id" AS "sessionId",

          (
            u."deleted_at" IS NOT NULL
            OR u."status" = 'deleted'
          ) AS "isDeleted",

          (
            u."status" = 'blocked'
          ) AS "isBlocked"

        FROM "session_refresh_tokens" AS t

        JOIN "sessions" AS s
          ON s."id" = t."session_id"

        JOIN "users" AS u
          ON u."id" = s."user_id"

        WHERE t."token_hash" = ${tokenHash}::char(64)

          AND t."revoked_at" IS NULL

          AND t."expires_at" > statement_timestamp()

        FOR SHARE OF u
      `;

    return owner ?? null;
  }
}