export type LoginInput = {
  email: string;
  password: string;

  deviceId?: string | null;
  deviceName?: string | null;

  ipAddress?: string | null;
  userAgent?: string | null;
};