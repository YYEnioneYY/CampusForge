import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
  UserStatus,
  SystemRole,
} from '../generated/prisma/client';

import {
  PrismaService,
} from '../prisma/prisma.service';

import type {
  FindAdminUsersPageInput,
} from './types/find-admin-users-page.input';

const adminUserSelect = {
  id: true,
  email: true,

  systemRole: true,
  status: true,

  emailVerifiedAt: true,
  lastLoginAt: true,
  deletedAt: true,

  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type AdminUserRecord =
  Prisma.UserGetPayload<{
    select:
      typeof adminUserSelect;
  }>;

@Injectable()
export class AdminUsersRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findActorAccessStateById(
    userId: string,
  ) {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        id: true,
        systemRole: true,
        status: true,
        deletedAt: true,
      },
    });
  }

  async lockActionUsersInTransaction(
    actorUserId: string,
    targetUserId: string,
    transaction: Prisma.TransactionClient,
  ) {
    return transaction.$queryRaw<{
      id: string;
      isActive: boolean;
      isAdmin: boolean;
      isDeleted: boolean;
    }[]>`
      SELECT
        "id",
  
        ("status" = 'active')
          AS "isActive",
  
        ("system_role" = 'admin')
          AS "isAdmin",
  
        (
          "deleted_at" IS NOT NULL
          OR "status" = 'deleted'
        ) AS "isDeleted"
  
      FROM "users"
  
      WHERE "id" IN (
        ${actorUserId}::uuid,
        ${targetUserId}::uuid
      )
  
      ORDER BY "id"
  
      FOR UPDATE
    `;
  }

  async findPage(
    input: FindAdminUsersPageInput,
  ) {
    const where:
      Prisma.UserWhereInput = {
        ...(input.status !== undefined
          ? {
              status:
                input.status,
            }
          : {}),

        ...(input.role !== undefined
          ? {
              systemRole:
                input.role,
            }
          : {}),

        ...(input.search
          ? {
              email: {
                contains:
                  input.search,

                mode:
                  'insensitive',
              },
            }
          : {}),
      };

    const skip =
      (input.page - 1) *
      input.limit;

    const [
      total,
      users,
    ] = await this.prisma.$transaction([
      this.prisma.user.count({
        where,
      }),

      this.prisma.user.findMany({
        where,

        orderBy: [
          {
            createdAt:
              'desc',
          },
          {
            id:
              'desc',
          },
        ],

        skip,

        take:
          input.limit,

        select:
          adminUserSelect,
      }),
    ]);

    return {
      total,
      users,
    };
  }

  async findById(
    userId: string,
  ): Promise<AdminUserRecord | null> {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },

      select:
        adminUserSelect,
    });
  }

  async tryBlockInTransaction(
    userId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<boolean> {
    const result =
      await transaction.user.updateMany({
        where: {
          id: userId,

          deletedAt: null,

          status: {
            not:
              UserStatus.DELETED,
          },

          systemRole: {
            not:
              SystemRole.ADMIN,
          },
        },

        data: {
          status:
            UserStatus.BLOCKED,
        },
      });

    return result.count === 1;
  }

  async findBlockStateInTransaction(
    userId: string,
    transaction: Prisma.TransactionClient,
  ) {
    return transaction.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        systemRole: true,
        status: true,
        deletedAt: true,
      },
    });
  }

  async tryUnblock(
    userId: string,
  ): Promise<boolean> {
    const pendingResult =
      await this.prisma.user.updateMany({
        where: {
          id: userId,

          status:
            UserStatus.BLOCKED,

          deletedAt: null,

          emailVerifiedAt: null,
        },

        data: {
          status:
            UserStatus.PENDING,
        },
      });

    if (pendingResult.count === 1) {
      return true;
    }

    const activeResult =
      await this.prisma.user.updateMany({
        where: {
          id: userId,

          status:
            UserStatus.BLOCKED,

          deletedAt: null,

          emailVerifiedAt: {
            not: null,
          },
        },

        data: {
          status:
            UserStatus.ACTIVE,
        },
      });

    return activeResult.count === 1;
  }

  async findUnblockStateById(
    userId: string,
  ) {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        status: true,
        deletedAt: true,
      },
    });
  }

  async trySetRoleInTransaction(
    userId: string,
    systemRole: SystemRole,
    transaction: Prisma.TransactionClient,
  ): Promise<boolean> {
    const result =
      await transaction.user.updateMany({
        where: {
          id: userId,

          deletedAt: null,

          status: {
            not:
              UserStatus.DELETED,
          },
        },

        data: {
          systemRole,
        },
      });

    return result.count === 1;
  }
}