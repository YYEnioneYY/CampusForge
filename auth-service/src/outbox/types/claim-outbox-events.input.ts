export type ClaimOutboxEventsInput = {
  workerId: string;

  batchSize: number;

  lockTimeoutSeconds: number;
};