import type {
  SessionRevocationReason,
} from '../../generated/prisma/client';

type RevokeSessionsBase = {
  userId: string;
  reason: SessionRevocationReason;
  revokedAt: Date;
};

export type RevokeSessionsInput =
  RevokeSessionsBase & (
    | {
        scope: 'ONE';
        sessionId: string;
      }
    | {
        scope: 'ALL';
      }
    | {
        scope: 'OTHERS';
        currentSessionId: string;
      }
    | {
        scope: 'DEVICE';
        deviceId: string;
      }
  );