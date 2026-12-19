export type UserSessionRecord = {
  id: string;

  deviceName: string | null;
  sessionName: string | null;

  ipAddress: string | null;
  userAgent: string | null;

  expiresAt: Date;
  lastSeenAt: Date;
  createdAt: Date;
};

export type UserSessionResponse =
  UserSessionRecord & {
    isCurrent: boolean;
  };