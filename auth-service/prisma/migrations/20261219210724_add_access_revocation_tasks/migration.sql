-- CreateEnum
CREATE TYPE "access_revocation_scope" AS ENUM ('USER', 'SESSION');

-- CreateTable
CREATE TABLE "access_revocation_tasks" (
    "id" UUID NOT NULL,
    "scope" "access_revocation_scope" NOT NULL,
    "target_id" UUID NOT NULL,
    "revoked_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_until" TIMESTAMPTZ(3),
    "lock_id" UUID,
    "completed_at" TIMESTAMPTZ(3),
    "last_error" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "access_revocation_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "access_revocation_tasks_completed_at_available_at_idx" ON "access_revocation_tasks"("completed_at", "available_at");

-- CreateIndex
CREATE INDEX "access_revocation_tasks_expires_at_idx" ON "access_revocation_tasks"("expires_at");
