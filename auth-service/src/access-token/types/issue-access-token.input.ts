export type IssueAccessTokenInput = {
  userId: string;
  sessionId: string;

  sessionExpiresAt: Date;
};