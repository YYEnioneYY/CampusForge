export type MarkOutboxEventFailedInput = {
  eventId: string;

  workerId: string;

  maxAttempts: number;

  delaySeconds: number;

  errorMessage: string;
};