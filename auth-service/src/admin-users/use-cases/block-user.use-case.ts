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
              'You cannot block yourself',
            );
          }

          const wasBlocked =
            await this.repository
              .tryBlockInTransaction(
                target.id,
                transaction,
              );

          if (!wasBlocked) {
            throwRpcError(
              RpcErrorCode.FORBIDDEN,
              'User cannot be blocked in the current state',
            );
          }

          const blockedAt = new Date();

          await this.refreshTokenService
            .revokeAllUserTokensInTransaction(
              target.id,
              blockedAt,
              transaction,
            );

          return this.accessRevocationService
            .enqueueUserRevocationInTransaction(
              target.id,
              blockedAt,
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