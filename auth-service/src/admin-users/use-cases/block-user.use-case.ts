import {
  Injectable,
} from '@nestjs/common';

import {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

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
  BlockUserInput,
} from '../types/block-user.input';

import type {
  BlockUserResponse,
} from '../types/block-user-response.type';

@Injectable()
export class BlockUserUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: AdminUsersRepository,
    private readonly adminAccessPolicy: AdminAccessPolicy,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly accessRevocationService: AccessRevocationService,
  ) {}

  async execute(
    input: BlockUserInput,
  ): Promise<BlockUserResponse> {
    await this.adminAccessPolicy.assertActiveAdmin(
      input.actorUserId,
    );

    if (
      input.actorUserId ===
      input.targetUserId
    ) {
      throwRpcError(
        RpcErrorCode.FORBIDDEN,
        'You cannot block yourself',
      );
    }

    const targetUser =
      await this.repository.findById(
        input.targetUserId,
      );

    if (
      !targetUser ||
      targetUser.deletedAt ||
      targetUser.status ===
        UserStatus.DELETED
    ) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }

    if (
      targetUser.systemRole ===
      SystemRole.ADMIN
    ) {
      throwRpcError(
        RpcErrorCode.FORBIDDEN,
        'You cannot block another admin',
      );
    }

    const blockedAt = new Date();

    if (
      targetUser.status ===
      UserStatus.BLOCKED
    ) {
      await this.refreshTokenService
        .revokeAllUserTokens(
          targetUser.id,
          blockedAt,
        );

      await this.accessRevocationService
        .revokeUserAccessTokens(
          targetUser.id,
          blockedAt,
        );

      return {
        success: true,
      };
    }

    await this.prisma.$transaction(
      async (transaction) => {
        await this.repository
          .updateStatusInTransaction(
            targetUser.id,
            UserStatus.BLOCKED,
            transaction,
          );

        await this.refreshTokenService
          .revokeAllUserTokensInTransaction(
            targetUser.id,
            blockedAt,
            transaction,
          );
      },
    );

    await this.accessRevocationService.revokeUserAccessTokens(
      targetUser.id,
      blockedAt,
    );

    return {
      success: true,
    };
  }
}