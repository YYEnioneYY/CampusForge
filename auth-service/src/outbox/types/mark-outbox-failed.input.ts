export type MarkOutboxEventFailedInput = {
  eventId: string;

  workerId: string;

  attempts: number;

  maxAttempts: number;

  nextAttemptAt: Date;

  errorMessage: string;
};