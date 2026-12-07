import type {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

export type FindAdminUsersPageInput = {
  page: number;
  limit: number;

  search?: string;
  status?: UserStatus;
  role?: SystemRole;
};