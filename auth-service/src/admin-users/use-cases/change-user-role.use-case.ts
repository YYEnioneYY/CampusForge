import {
  Injectable,
} from '@nestjs/common';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  RefreshTokenService,
} from '../../refresh-token/refresh-token.service';

import {
  AccessRevocationService,
} from '../../access-revocation/access-revocation.service';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import {
  AdminUsersRepository,
} from '../admin-users.repository';

import {
  AdminAccessPolicy,
} from '../policies/admin-access.policy';

import type {
  ChangeUserRoleInput,
} from '../types/change-user-role.input';

import type {
  ChangeUserRoleResponse,
} from '../types/change-user-role-response.type';

@Injectable()
export class ChangeUserRoleUseCase {
  constructor(
    private readonly prisma: PrismaService,

    private readonly repository:
      AdminUsersRepository,

    private readonly adminAccessPolicy:
      AdminAccessPolicy,

    private readonly refreshTokenService:
      RefreshTokenService,

    private readonly accessRevocationService:
      AccessRevocationService,
  ) {}

  async execute(
    input: ChangeUserRoleInput,
  ): Promise<ChangeUserRoleResponse> {
    const revocationTasks =
      await this.prisma.$transaction(
        async (transaction) => {
          const target =
            await this.adminAccessPolicy
              .lockTargetForAdminInTransaction(
                input.actorUserId,
                input.targetUserId,
                transaction,
              );

          if (target.isSelf) {
            throwRpcError(
              RpcErrorCode.FORBIDDEN,
              'Administrator cannot change their own role',
            );
          }

          const wasRoleSet =
            await this.repository
              .trySetRoleInTransaction(
                target.id,
                input.newRole,
                transaction,
              );

          if (!wasRoleSet) {
            throwRpcError(
              RpcErrorCode.USER_NOT_FOUND,
              'User was not found',
            );
          }

          const changedAt = new Date();

          await this.refreshTokenService
            .revokeAllUserTokensInTransaction(
              target.id,
              changedAt,
              transaction,
            );

          return this.accessRevocationService
            .enqueueUserRevocationInTransaction(
              target.id,
              changedAt,
              transaction,
            );
        },
      );

    await this.accessRevocationService
      .processCreatedTasks(
        revocationTasks,
      );

    return {
      success: true,
    };
  }
}