import type {
  AdminUserResponse,
} from './admin-user-response.type';

export type GetAdminUsersResponse = {
  items: AdminUserResponse[];

  meta: {
    page: number;
    limit: number;

    total: number;
    totalPages: number;

    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};