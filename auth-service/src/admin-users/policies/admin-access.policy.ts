import {
  Injectable,
} from '@nestjs/common';

import {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

import type {
  Prisma,
} from '../../generated/prisma/client';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import {
  AdminUsersRepository,
} from '../admin-users.repository';

@Injectable()
export class AdminAccessPolicy {
  constructor(
    private readonly repository: AdminUsersRepository,
  ) {}

  async assertActiveAdmin(
    actorUserId: string,
  ): Promise<void> {
    const actor = await this.repository.findActorAccessStateById(
      actorUserId,
    );

    if (
      !actor ||
      actor.deletedAt ||
      actor.status !==
        UserStatus.ACTIVE ||
      actor.systemRole !==
        SystemRole.ADMIN
    ) {
      throwRpcError(
        RpcErrorCode.FORBIDDEN,
        'Admin role is required',
      );
    }
  }

  async lockTargetForAdminInTransaction(
    actorUserId: string,
    targetUserId: string,
    transaction: Prisma.TransactionClient,
  ) {
    const users =
      await this.repository
        .lockActionUsersInTransaction(
          actorUserId,
          targetUserId,
          transaction,
        );
      
    const actor = users.find(
      (user) =>
        user.id === actorUserId.toLowerCase(),
    );
  
    if (
      !actor ||
      !actor.isActive ||
      !actor.isAdmin ||
      actor.isDeleted
    ) {
      throwRpcError(
        RpcErrorCode.FORBIDDEN,
        'Admin role is required',
      );
    }
  
    const target = users.find(
      (user) =>
        user.id === targetUserId.toLowerCase(),
    );
  
    if (!target || target.isDeleted) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }
  
    return {
      id: target.id,
      isSelf: target.id === actor.id,
    };
  }
}