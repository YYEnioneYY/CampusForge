import {
  Injectable,
} from '@nestjs/common';

import {
  UserStatus,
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

import {
  AdminAccessPolicy,
} from '../policies/admin-access.policy';

import type {
  UnblockUserInput,
} from '../types/unblock-user.input';

import type {
  UnblockUserResponse,
} from '../types/unblock-user-response.type';

@Injectable()
export class UnblockUserUseCase {
  constructor(
    private readonly repository:
      AdminUsersRepository,

    private readonly adminAccessPolicy:
      AdminAccessPolicy,
  ) {}

  async execute(
    input: UnblockUserInput,
  ): Promise<UnblockUserResponse> {
    await this.adminAccessPolicy.assertActiveAdmin(
      input.actorUserId,
    );

    const wasUnblocked =
      await this.repository.tryUnblock(
        input.targetUserId,
      );

    if (wasUnblocked) {
      return {
        success: true,
      };
    }

    const currentUser =
      await this.repository.findUnblockStateById(
        input.targetUserId,
      );

    if (
      !currentUser ||
      currentUser.deletedAt ||
      currentUser.status ===
        UserStatus.DELETED
    ) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }

    if (
      currentUser.status !==
      UserStatus.BLOCKED
    ) {
      return {
        success: true,
      };
    }

    throwRpcError(
      RpcErrorCode.FORBIDDEN,
      'User cannot be unblocked in the current state',
    );
  }
}