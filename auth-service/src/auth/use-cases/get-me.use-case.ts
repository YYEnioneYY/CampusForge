import {
  Injectable,
} from '@nestjs/common';

import {
  UserStatus,
} from '../../generated/prisma/client';

import {
  UsersService,
} from '../../users/users.service';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

@Injectable()
export class GetMeUseCase {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  async execute(
    userId: string,
  ) {
    const user =
      await this.usersService.findMeById(
        userId,
      );

    if (!user) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }

    if (
      user.deletedAt ||
      user.status === UserStatus.DELETED
    ) {
      throwRpcError(
        RpcErrorCode.USER_DELETED,
        'User account was deleted',
      );
    }

    if (user.status === UserStatus.BLOCKED) {
      throwRpcError(
        RpcErrorCode.USER_BLOCKED,
        'User account is blocked',
      );
    }

    return {
      user: {
        id: user.id,
        email: user.email,

        role: user.systemRole,
        status: user.status,

        emailVerified:
          Boolean(user.emailVerifiedAt),

        emailVerifiedAt:
          user.emailVerifiedAt,

        lastLoginAt:
          user.lastLoginAt,

        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }
}