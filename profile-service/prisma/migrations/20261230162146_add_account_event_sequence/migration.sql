-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "last_account_event_sequence" BIGINT NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "pending_account_states" (
    "user_id" UUID NOT NULL,
    "sequence" BIGINT NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pending_account_states_pkey" PRIMARY KEY ("user_id")
);
