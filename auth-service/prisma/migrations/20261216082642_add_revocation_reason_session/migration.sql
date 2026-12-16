-- CreateEnum
CREATE TYPE "session_revocation_reason" AS ENUM ('LOGOUT', 'LOGOUT_ALL', 'ADMIN_REVOKED', 'PASSWORD_CHANGED', 'PASSWORD_RESET', 'ACCOUNT_BLOCKED', 'ACCOUNT_DELETED', 'ROLE_CHANGED', 'TOKEN_REUSE', 'DEVICE_REPLACED');

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "revocation_reason" "session_revocation_reason";
