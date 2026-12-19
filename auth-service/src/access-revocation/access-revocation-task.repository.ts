import {
  Injectable,
} from '@nestjs/common';

import {
  randomUUID,
} from 'node:crypto';

import {
  Prisma,
} from '../generated/prisma/client';

import type {
  AccessRevocationScope,
} from '../generated/prisma/client';

import {
  PrismaService,
} from '../prisma/prisma.service';

import type {
  ClaimedRevocationTask,
} from './types/claimed-revocation-task.type';

import {
  ACCESS_REVOCATION_LOCK_SECONDS,
  ACCESS_REVOCATION_RECHECK_SECONDS,
} from './access-revocation.constants';

@Injectable()
export class AccessRevocationTaskRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createInTransaction(
    scope: AccessRevocationScope,
    targetIds: readonly string[],
    revokedAt: Date,
    expiresAt: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<ClaimedRevocationTask[]> {
    const ids = [...new Set(targetIds)];

    if (ids.length === 0) {
      return [];
    }

    const lockId = randomUUID();

    const rows = Prisma.join(
      ids.map(
        (targetId) => Prisma.sql`
          (
            ${randomUUID()}::uuid,
            ${targetId}::uuid
          )
        `,
      ),
    );

    return transaction
      .$queryRaw<ClaimedRevocationTask[]>`
        INSERT INTO "access_revocation_tasks" (
          "id",
          "scope",
          "target_id",
          "revoked_at",
          "expires_at",
          "attempts",
          "locked_until",
          "lock_id",
          "created_at",
          "updated_at"
        )

        SELECT
          entry."id",

          ${scope}::"access_revocation_scope",

          entry."target_id",

          ${revokedAt}::timestamptz,

          ${expiresAt}::timestamptz,

          1,

          statement_timestamp() + (
            ${ACCESS_REVOCATION_LOCK_SECONDS}::int
            * INTERVAL '1 second'
          ),

          ${lockId}::uuid,

          statement_timestamp(),

          statement_timestamp()

        FROM (
          VALUES ${rows}
        ) AS entry(
          "id",
          "target_id"
        )

        RETURNING
          "id",
          "scope",
          "target_id" AS "targetId",
          "revoked_at" AS "revokedAt",
          "expires_at" AS "expiresAt",
          "attempts",
          "lock_id" AS "lockId"
      `;
  }

  async claimBatch(
    batchSize: number,
    lockSeconds: number,
    reconcile = false,
  ): Promise<ClaimedRevocationTask[]> {
    const lockId = randomUUID();

    const stateFilter = reconcile
      ? Prisma.sql`
          task."completed_at" IS NOT NULL
        `
      : Prisma.sql`
          task."completed_at" IS NULL
        `;

    return this.prisma
      .$queryRaw<ClaimedRevocationTask[]>`
        WITH candidates AS (
          SELECT task."id"

          FROM "access_revocation_tasks" AS task

          WHERE ${stateFilter}

            AND task."expires_at" > NOW()

            AND task."available_at" <= NOW()

            AND (
              task."locked_until" IS NULL
              OR task."locked_until" <= NOW()
            )

          ORDER BY
            task."available_at" ASC,
            task."created_at" ASC,
            task."id" ASC

          LIMIT ${batchSize}::int

          FOR UPDATE SKIP LOCKED
        )

        UPDATE "access_revocation_tasks" AS task

        SET
          "lock_id" = ${lockId}::uuid,

          "locked_until" =
            NOW() + (
              ${lockSeconds}::int
              * INTERVAL '1 second'
            ),

          "attempts" = CASE
            WHEN task."completed_at" IS NOT NULL
              THEN 1
            ELSE task."attempts" + 1
          END,

          "completed_at" = NULL,

          "updated_at" = NOW()

        FROM candidates

        WHERE task."id" = candidates."id"

        RETURNING
          task."id",
          task."scope",
          task."target_id" AS "targetId",
          task."revoked_at" AS "revokedAt",
          task."expires_at" AS "expiresAt",
          task."attempts",
          task."lock_id" AS "lockId"
      `;
  }

  async markCompleted(
    taskId: string,
    lockId: string,
  ): Promise<boolean> {
    const count = await this.prisma.$executeRaw`
      UPDATE "access_revocation_tasks"

      SET
        "completed_at" = NOW(),

        "available_at" =
          NOW() + (
            ${ACCESS_REVOCATION_RECHECK_SECONDS}::int
            * INTERVAL '1 second'
          ),

        "locked_until" = NULL,
        "lock_id" = NULL,

        "last_error" = NULL,

        "updated_at" = NOW()

      WHERE "id" = ${taskId}::uuid
        AND "lock_id" = ${lockId}::uuid
        AND "locked_until" > NOW()
        AND "completed_at" IS NULL
    `;

    return count === 1;
  }

  async reschedule(
    taskId: string,
    lockId: string,
    delaySeconds: number,
    errorMessage: string,
  ): Promise<boolean> {
    const count = await this.prisma.$executeRaw`
      UPDATE "access_revocation_tasks"

      SET
        "available_at" =
          NOW() + (
            ${delaySeconds}::int
            * INTERVAL '1 second'
          ),

        "locked_until" = NULL,
        "lock_id" = NULL,

        "last_error" = ${errorMessage.slice(0, 500)},

        "updated_at" = NOW()

      WHERE "id" = ${taskId}::uuid
        AND "lock_id" = ${lockId}::uuid
        AND "locked_until" > NOW()
        AND "completed_at" IS NULL
    `;

    return count === 1;
  }

  async deleteExpiredBatch(
    batchSize: number,
  ): Promise<number> {
    return this.prisma.$executeRaw`
      WITH expired AS (
        SELECT "id"
        FROM "access_revocation_tasks"

        WHERE "expires_at" <= NOW()

        ORDER BY "expires_at" ASC

        LIMIT ${batchSize}::int

        FOR UPDATE SKIP LOCKED
      )

      DELETE FROM "access_revocation_tasks" AS task

      USING expired

      WHERE task."id" = expired."id"
    `;
  }
}