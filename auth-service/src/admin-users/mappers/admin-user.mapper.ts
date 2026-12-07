import type {
  AdminUserRecord,
} from '../admin-users.repository';

import type {
  AdminUserResponse,
} from '../types/admin-user-response.type';

export function mapAdminUserResponse(
  user: AdminUserRecord,
): AdminUserResponse {
  return {
    id: user.id,

    email: user.email,

    role: user.systemRole,

    status: user.status,

    emailVerified: Boolean(user.emailVerifiedAt),

    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,

    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,

    deletedAt: user.deletedAt?.toISOString() ?? null,

    createdAt: user.createdAt.toISOString(),

    updatedAt: user.updatedAt.toISOString(),
  };
}