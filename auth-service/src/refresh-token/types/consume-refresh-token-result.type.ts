export type ConsumeRefreshTokenResult =
  | {
      status: 'CONSUMED';
      sessionId: string;
    }
  | {
      status: 'REUSED';
      sessionId: string;
    }
  | {
      status: 'INVALID';
    };