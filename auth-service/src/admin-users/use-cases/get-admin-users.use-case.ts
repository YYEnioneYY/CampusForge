import {
  Injectable,
} from '@nestjs/common';

import {
  AdminUsersRepository,
} from '../admin-users.repository';

import {
  mapAdminUserResponse,
} from '../mappers/admin-user.mapper';

import {
  AdminAccessPolicy,
} from '../policies/admin-access.policy';

import type {
  GetAdminUsersInput,
} from '../types/get-admin-users.input';

import type {
  GetAdminUsersResponse,
} from '../types/get-admin-users-response.type';

@Injectable()
export class GetAdminUsersUseCase {
  constructor(
    private readonly accessPolicy: AdminAccessPolicy,

    private readonly repository: AdminUsersRepository,
  ) {}

  async execute(
    input: GetAdminUsersInput,
  ): Promise<GetAdminUsersResponse> {
    await this.accessPolicy
      .assertActiveAdmin(
        input.actorUserId,
      );

    const page =
      Math.max(
        input.page ?? 1,
        1,
      );

    const limit =
      Math.min(
        Math.max(
          input.limit ?? 20,
          1,
        ),
        100,
      );

    const search =
      input.search
        ?.trim() || undefined;

    const {
      total,
      users,
    } = await this.repository
      .findPage({
        page,
        limit,
        search,

        status:
          input.status,

        role:
          input.role,
      });

    const totalPages =
      Math.ceil(
        total / limit,
      );

    return {
      items:
        users.map(
          mapAdminUserResponse,
        ),

      meta: {
        page,
        limit,

        total,
        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1,
      },
    };
  }
}