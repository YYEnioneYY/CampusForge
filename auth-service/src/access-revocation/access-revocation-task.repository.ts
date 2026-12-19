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
  ): Promise<string[]> {
    const ids = [...new Set(targetIds)];

    if (ids.length === 0) {
      return [];
    }

    const tasks = await transaction
      .accessRevocationTask
      .createManyAndReturn({
        data: ids.map((targetId) => ({
          scope,
          targetId,
          revokedAt,
          expiresAt,
        })),

        select: {
          id: true,
        },
      });

    return tasks.map((task) => task.id);
  }

  async claimBatch(
    batchSize: number,
    lockSeconds: number,
    taskIds?: readonly string[],
  ): Promise<ClaimedRevocationTask[]> {
    if (taskIds?.length === 0) {
      return [];
    }

    const lockId = randomUUID();

    const idFilter = taskIds
      ? Prisma.sql`
          AND task."id" IN (
            ${Prisma.join(
              taskIds.map(
                (id) => Prisma.sql`${id}::uuid`,
              ),
            )}
          )
        `
      : Prisma.empty;

    return this.prisma
      .$queryRaw<ClaimedRevocationTask[]>`
        WITH candidates AS (
          SELECT task."id"
          FROM "access_revocation_tasks" AS task

          WHERE task."completed_at" IS NULL

            AND task."expires_at" > NOW()

            AND task."available_at" <= NOW()

            AND (
              task."locked_until" IS NULL
              OR task."locked_until" <= NOW()
            )

            ${idFilter}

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

          "attempts" = task."attempts" + 1,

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

  async hasPending(
    taskIds: readonly string[],
  ): Promise<boolean> {
    if (taskIds.length === 0) {
      return false;
    }

    const task = await this.prisma
      .accessRevocationTask
      .findFirst({
        where: {
          id: {
            in: [...taskIds],
          },

          completedAt: null,

          expiresAt: {
            gt: new Date(),
          },
        },

        select: {
          id: true,
        },
      });

    return task !== null;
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