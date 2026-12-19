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

    const revocationTasks = await this.prisma.$transaction(
      async (transaction) => {
        const wasBlocked =
          await this.repository.tryBlockInTransaction(
            input.targetUserId,
            transaction,
          );
        
        if (!wasBlocked) {
          const currentUser =
            await this.repository
              .findBlockStateInTransaction(
                input.targetUserId,
                transaction,
              );
            
          if (
            !currentUser ||
            currentUser.deletedAt ||
            currentUser.status === UserStatus.DELETED
          ) {
            throwRpcError(
              RpcErrorCode.USER_NOT_FOUND,
              'User was not found',
            );
          }
        
          if (
            currentUser.systemRole ===
            SystemRole.ADMIN
          ) {
            throwRpcError(
              RpcErrorCode.FORBIDDEN,
              'You cannot block another admin',
            );
          }
        
          throwRpcError(
            RpcErrorCode.FORBIDDEN,
            'User cannot be blocked in the current state',
          );
        }
      
        const blockedAt = new Date();
      
        await this.refreshTokenService
          .revokeAllUserTokensInTransaction(
            input.targetUserId,
            blockedAt,
            transaction,
          );
        
        return this.accessRevocationService
          .enqueueUserRevocationInTransaction(
            input.targetUserId,
            blockedAt,
            transaction,
          );
      },
    );

    await this.accessRevocationService.processCreatedTasks(revocationTasks);

    return {
      success: true,
    };
  }
}