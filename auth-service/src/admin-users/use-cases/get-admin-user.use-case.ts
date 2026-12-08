import {
  Injectable,
} from '@nestjs/common';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import {
  RefreshTokenService,
} from '../../refresh-token/refresh-token.service';

import {
  AdminUsersRepository,
} from '../admin-users.repository';

import {
  AdminAccessPolicy,
} from '../policies/admin-access.policy';

import {
  mapAdminUserResponse,
} from '../mappers/admin-user.mapper';

import type {
  GetAdminUserInput,
} from '../types/get-admin-user.input';

import type {
  GetAdminUserResponse,
} from '../types/get-admin-user-response.type';

@Injectable()
export class GetAdminUserUseCase {
  constructor(
    private readonly repository: AdminUsersRepository,
    private readonly adminAccessPolicy: AdminAccessPolicy,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async execute(
    input: GetAdminUserInput,
  ): Promise<GetAdminUserResponse> {
    await this.adminAccessPolicy.assertActiveAdmin(
      input.actorUserId,
    );

    const user = await this.repository.findById(
      input.targetUserId,
    );

    if (!user) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }

    const activeSessionsCount = await this.refreshTokenService.countActiveUserSessions(
      user.id,
    );

    return {
      user: {
        ...mapAdminUserResponse(user),
        activeSessionsCount,
      },
    };
  }
}