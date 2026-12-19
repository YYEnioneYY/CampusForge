import type {
  SessionTarget,
} from './session-target.type';

export type RenameSessionInput = SessionTarget & {
  sessionName: string;
};