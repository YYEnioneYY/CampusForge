import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
} from '../generated/prisma/client';

@Injectable()
export class AuthRepository {
  async lockRefreshOwnerInTransaction(
    tokenHash: string,
    transaction: Prisma.TransactionClient,
    lock: 'SHARE' | 'UPDATE' = 'SHARE',
  ) {
    const lockClause =
      lock === 'UPDATE'
        ? Prisma.sql`FOR UPDATE OF u`
        : Prisma.sql`FOR SHARE OF u`;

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

        ${lockClause}
      `;

    return owner ?? null;
  }

  async lockLogoutSessionInTransaction(
    tokenHash: string,
    transaction: Prisma.TransactionClient,
  ) {
    const owner =
      await this.lockRefreshOwnerInTransaction(
        tokenHash,
        transaction,
        'UPDATE',
      );
    
    if (!owner) {
      return null;
    }
  
    const [session] =
      await transaction.$queryRaw<{
        userId: string;
        sessionId: string;
      }[]>`
        SELECT
          s."user_id" AS "userId",
          s."id" AS "sessionId"
    
        FROM "sessions" AS s
    
        JOIN "session_refresh_tokens" AS t
          ON t."session_id" = s."id"
    
        WHERE s."id" = ${owner.sessionId}::uuid
    
          AND s."user_id" = ${owner.userId}::uuid
    
          AND s."revoked_at" IS NULL
    
          AND s."expires_at" > clock_timestamp()
    
          AND t."token_hash" = ${tokenHash}::char(64)
    
          AND t."used_at" IS NULL
    
          AND t."revoked_at" IS NULL
    
          AND t."expires_at" > clock_timestamp()
    
        FOR UPDATE OF s
      `;
    
    return session ?? null;
  }
}