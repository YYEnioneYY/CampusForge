import { Injectable } from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import type {
  CreateOutboxEventInput,
} from './types/create-outbox-event.input';

import type {
  ClaimOutboxEventsInput,
} from './types/claim-outbox-events.input';

import type {
  MarkOutboxEventPublishedInput,
} from './types/mark-outbox-published.input';

import type {
  MarkOutboxEventFailedInput,
} from './types/mark-outbox-failed.input';

import { PrismaService } from '../prisma/prisma.service';
import type { ClaimedOutboxEvent } from './types/claimed-outbox-event.type';

@Injectable()
export class OutboxRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createInTransaction(
    transaction: Prisma.TransactionClient,
    input: Required<CreateOutboxEventInput>,
  ): Promise<{ id: string }> {
    const aggregateKey = JSON.stringify([
      input.aggregateType,
      input.aggregateId,
    ]);

    await transaction.$queryRaw`
      SELECT 1::int AS ok

      FROM pg_advisory_xact_lock(
        hashtextextended(
          ${aggregateKey}::text,
          0
        )
      )
    `;

    return transaction.outboxEvent.create({
      data: {
        topic: input.topic,

        eventType: input.eventType,

        eventVersion: input.eventVersion,

        aggregateType: input.aggregateType,

        aggregateId: input.aggregateId,

        partitionKey: input.partitionKey,

        payload: input.payload,
      },

      select: {
        id: true,
      },
    });
  }

  async recoverExpired(
    limit: number,
    maxAttempts: number,
  ): Promise<number> {
    const rows = await this.prisma.$queryRaw<{
      id: string;
      dead: boolean;
    }[]>`
      WITH expired AS (
        SELECT "id"

        FROM "outbox_events"

        WHERE "status" = 'PROCESSING'

          AND (
            "locked_until" IS NULL
            OR "locked_until" <= NOW()
          )

        ORDER BY
          "locked_until" NULLS FIRST,
          "id"

        LIMIT ${limit}::int

        FOR UPDATE SKIP LOCKED
      )

      UPDATE "outbox_events" AS event

      SET
        "status" = (
          CASE
            WHEN event."attempts" >= ${maxAttempts}::int
              THEN 'DEAD'
            ELSE 'PENDING'
          END
        )::"OutboxEventStatus",

        "locked_at" = NULL,
        "locked_by" = NULL,
        "locked_until" = NULL,

        "available_at" = NOW(),

        "updated_at" = NOW(),

        "last_error" =
          'Lease expired, delivery unknown'

      FROM expired

      WHERE event."id" = expired."id"

      RETURNING
        event."id",
        (event."status" = 'DEAD') AS dead
    `;

    return rows.filter(
      (row) => row.dead,
    ).length;
  }

  async claimBatch(
    input: ClaimOutboxEventsInput,
  ): Promise<ClaimedOutboxEvent[]> {
    const {
      workerId,
      batchSize,
      lockTimeoutSeconds,
    } = input;

    return this.prisma
      .$queryRaw<ClaimedOutboxEvent[]>`
        WITH candidates AS (
          SELECT event."id"

          FROM "outbox_events" AS event

          WHERE event."status" = 'PENDING'

            AND event."available_at" <= NOW()

            AND NOT EXISTS (
              SELECT 1

              FROM "outbox_events" AS previous

              WHERE previous."aggregate_type" =
                event."aggregate_type"

                AND previous."aggregate_id" =
                  event."aggregate_id"

                AND previous."sequence_no" <
                  event."sequence_no"

                AND previous."status" IN (
                  'PENDING',
                  'PROCESSING',
                  'DEAD'
                )
            )

          ORDER BY
            event."available_at",
            event."sequence_no"

          LIMIT ${batchSize}::int

          FOR UPDATE SKIP LOCKED
        )

        UPDATE "outbox_events" AS event

        SET
          "status" = 'PROCESSING',

          "locked_by" = ${workerId},

          "locked_at" = clock_timestamp(),

          "locked_until" =
            clock_timestamp() + (
              ${lockTimeoutSeconds}::int
              * INTERVAL '1 second'
            ),

          "attempts" = event."attempts" + 1,

          "updated_at" = clock_timestamp()

        FROM candidates

        WHERE event."id" = candidates."id"

        RETURNING
          event."id",
          event."sequence_no" AS "sequenceNo",
          event."topic",

          event."event_type" AS "eventType",

          event."event_version" AS "eventVersion",

          event."aggregate_type" AS "aggregateType",

          event."aggregate_id" AS "aggregateId",

          event."partition_key" AS "partitionKey",

          event."payload",

          event."attempts",

          event."created_at" AS "createdAt"
      `;
  }

  async markPublished(
    input: MarkOutboxEventPublishedInput,
  ): Promise<boolean> {
    const count = await this.prisma.$executeRaw`
      UPDATE "outbox_events"

      SET
        "status" = 'PUBLISHED',

        "published_at" = clock_timestamp(),

        "locked_at" = NULL,
        "locked_by" = NULL,
        "locked_until" = NULL,

        "last_error" = NULL,

        "updated_at" = clock_timestamp()

      WHERE "id" = ${input.eventId}::uuid

        AND "status" = 'PROCESSING'

        AND "locked_by" = ${input.workerId}

        AND "locked_until" > clock_timestamp()
    `;

    return count === 1;
  }

  async markFailed(
    input: MarkOutboxEventFailedInput,
  ): Promise<{
    updated: boolean;
    dead: boolean;
  }> {
    const rows = await this.prisma.$queryRaw<{
      dead: boolean;
    }[]>`
      UPDATE "outbox_events"

      SET
        "status" = (
          CASE
            WHEN "attempts" >= ${input.maxAttempts}::int
              THEN 'DEAD'
            ELSE 'PENDING'
          END
        )::"OutboxEventStatus",

        "available_at" =
          NOW() + (
            ${input.delaySeconds}::int
            * INTERVAL '1 second'
          ),

        "locked_at" = NULL,
        "locked_by" = NULL,
        "locked_until" = NULL,

        "last_error" = ${input.errorMessage},

        "updated_at" = NOW()

      WHERE "id" = ${input.eventId}::uuid

        AND "status" = 'PROCESSING'

        AND "locked_by" = ${input.workerId}

        AND "locked_until" > clock_timestamp()

      RETURNING
        ("status" = 'DEAD') AS dead
    `;

    return {
      updated: rows.length === 1,
      dead: rows[0]?.dead ?? false,
    };
  }

  async deletePublishedBatch(
    retentionDays: number,
    limit: number,
  ): Promise<number> {
    return this.prisma.$executeRaw`
      WITH expired AS (
        SELECT "id"

        FROM "outbox_events"

        WHERE "status" = 'PUBLISHED'

          AND "published_at" <
            NOW() - (
              ${retentionDays}::int
              * INTERVAL '1 day'
            )

        ORDER BY
          "published_at",
          "id"

        LIMIT ${limit}::int

        FOR UPDATE SKIP LOCKED
      )

      DELETE FROM "outbox_events" AS event

      USING expired

      WHERE event."id" = expired."id"

        AND event."status" = 'PUBLISHED'
    `;
  }
}