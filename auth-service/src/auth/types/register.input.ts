export type RegisterInput = {
  email: string;
  password: string;

  firstName: string;
  lastName: string;

  personalDataConsent: boolean;

  deviceId?: string | null;
  deviceName?: string | null;

  ipAddress?: string | null;
  userAgent?: string | null;
};