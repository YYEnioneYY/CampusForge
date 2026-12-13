import {
  Injectable,
} from '@nestjs/common';

import {
  UserStatus,
} from '../../generated/prisma/client';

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
  RevokeUserSessionsInput,
} from '../types/revoke-user-sessions.input';

import type {
  RevokeUserSessionsResponse,
} from '../types/revoke-user-sessions-response.type';

@Injectable()
export class RevokeUserSessionsUseCase {
  constructor(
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
    input: RevokeUserSessionsInput,
  ): Promise<RevokeUserSessionsResponse> {
    await this.adminAccessPolicy.assertActiveAdmin(
      input.actorUserId,
    );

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

    const revokedAt = new Date();

    const revokedSessionsCount =
      await this.refreshTokenService
        .revokeAllUserTokens(
          input.targetUserId,
          revokedAt,
        );

    await this.accessRevocationService
      .revokeUserAccessTokens(
        input.targetUserId,
        revokedAt,
      );

    return {
      revokedSessionsCount,
    };
  }
}