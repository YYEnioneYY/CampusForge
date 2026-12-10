import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
  UserStatus,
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

  async updateStatusInTransaction(
    userId: string,
    status: UserStatus,
    transaction: Prisma.TransactionClient,
  ): Promise<AdminUserRecord> {
    return transaction.user.update({
      where: {
        id: userId,
      },

      data: {
        status,
      },

      select: adminUserSelect,
    });
  }
}