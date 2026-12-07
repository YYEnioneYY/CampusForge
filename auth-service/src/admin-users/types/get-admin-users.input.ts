import type {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

export type GetAdminUsersInput = {
  actorUserId: string;

  page?: number;
  limit?: number;

  search?: string;
  status?: UserStatus;
  role?: SystemRole;
};