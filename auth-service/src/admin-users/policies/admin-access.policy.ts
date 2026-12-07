import {
  Injectable,
} from '@nestjs/common';

import {
  SystemRole,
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
}