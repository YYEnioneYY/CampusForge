import type {
  AccessRevocationScope,
} from '../../generated/prisma/client';

export type ClaimedRevocationTask = {
  id: string;

  scope: AccessRevocationScope;
  targetId: string;

  revokedAt: Date;
  expiresAt: Date;

  attempts: number;

  lockId: string;
};