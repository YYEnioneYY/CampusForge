export type CreateSessionRefreshTokenInput = {
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
};