import type {
  SystemRole,
} from '../../generated/prisma/client';

export type ChangeUserRoleInput = {
  actorUserId: string;
  targetUserId: string;
  newRole: SystemRole;
};