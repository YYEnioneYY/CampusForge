import type {
  ClaimedRevocationTask,
} from '../../access-revocation/types/claimed-revocation-task.type';

export type SessionRevocationResult = {
  sessionIds: string[];

  tasks: ClaimedRevocationTask[];
};