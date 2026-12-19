BEGIN;

ALTER TABLE "outbox_events"
ADD COLUMN "sequence_no" BIGINT,
ADD COLUMN "locked_until" TIMESTAMPTZ(3);

CREATE SEQUENCE "outbox_events_sequence_no_seq"
AS BIGINT;

ALTER SEQUENCE "outbox_events_sequence_no_seq"
OWNED BY "outbox_events"."sequence_no";

WITH numbered AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      ORDER BY "created_at", "id"
    ) AS seq
  FROM "outbox_events"
)

UPDATE "outbox_events" AS event
SET "sequence_no" = numbered.seq
FROM numbered
WHERE event."id" = numbered."id";

SELECT setval(
  'outbox_events_sequence_no_seq',
  COALESCE(MAX("sequence_no"), 0) + 1,
  false
)
FROM "outbox_events";

ALTER TABLE "outbox_events"
ALTER COLUMN "sequence_no" SET NOT NULL,
ALTER COLUMN "sequence_no" SET DEFAULT
  nextval('outbox_events_sequence_no_seq');

UPDATE "outbox_events"
SET "locked_until" = COALESCE(
  "locked_at" + INTERVAL '300 seconds',
  NOW()
)
WHERE "status" = 'PROCESSING';

CREATE UNIQUE INDEX "outbox_events_sequence_no_key"
ON "outbox_events"("sequence_no");

CREATE INDEX "outbox_events_aggregate_sequence_idx"
ON "outbox_events"(
  "aggregate_type",
  "aggregate_id",
  "sequence_no"
);

CREATE INDEX "outbox_events_status_locked_until_idx"
ON "outbox_events"(
  "status",
  "locked_until"
);

CREATE INDEX "outbox_events_cleanup_idx"
ON "outbox_events"(
  "status",
  "published_at",
  "id"
);

COMMIT;