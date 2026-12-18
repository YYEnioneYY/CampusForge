export type CreateSessionInput = {
  userId: string;

  deviceId?: string | null;
  deviceName?: string | null;

  ipAddress?: string | null;
  userAgent?: string | null;
};