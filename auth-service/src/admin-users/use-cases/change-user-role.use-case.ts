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
    await this.adminAccessPolicy.assertActiveAdmin(
      input.actorUserId,
    );

    if (
      input.actorUserId ===
      input.targetUserId
    ) {
      throwRpcError(
        RpcErrorCode.FORBIDDEN,
        'Administrator cannot change their own role',
      );
    }

    const changedAt = new Date();

    await this.prisma.$transaction(
      async (transaction) => {
        const wasRoleSet =
          await this.repository.trySetRoleInTransaction(
            input.targetUserId,
            input.newRole,
            transaction,
          );

        if (!wasRoleSet) {
          throwRpcError(
            RpcErrorCode.USER_NOT_FOUND,
            'User was not found',
          );
        }

        await this.refreshTokenService
          .revokeAllUserTokensInTransaction(
            input.targetUserId,
            changedAt,
            transaction,
          );
      },
    );

    await this.accessRevocationService
      .revokeUserAccessTokens(
        input.targetUserId,
        changedAt,
      );

    return {
      success: true,
    };
  }
}