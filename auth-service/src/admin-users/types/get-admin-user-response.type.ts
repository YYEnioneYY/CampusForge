import type {
  AdminUserResponse,
} from './admin-user-response.type';

export type GetAdminUserResponse = {
  user: AdminUserResponse & {
    activeSessionsCount: number;
  };
};