import type {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

export type AdminUserResponse = {
  id: string;
  email: string;

  role: SystemRole;
  status: UserStatus;

  emailVerified: boolean;
  emailVerifiedAt: string | null;

  lastLoginAt: string | null;
  deletedAt: string | null;

  createdAt: string;
  updatedAt: string;
};