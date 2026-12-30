import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
} from '../generated/prisma/client';

import {
  PrismaService,
} from '../prisma/prisma.service';

import type {
  CreateProfileData,
} from './types/create-profile-data.type';

@Injectable()
export class ProfileAccountRepository {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async createForUser(
    data: CreateProfileData,
    sequence: bigint,
  ): Promise<void> {
    const { userId } = data;

    await this.withAccountLock(
      userId,
      async (tx) => {
        const pending =
          await tx.pendingAccountState.findUnique({
            where: { userId },
          });

        const newer =
          pending && pending.sequence > sequence
            ? pending
            : null;

        await tx.userProfile.upsert({
          where: {
            userId,
          },

          create: {
            ...data,

            deletedAt:
              newer?.deletedAt ?? null,

            lastAccountEventSequence:
              newer?.sequence ?? sequence,
          },

          update: {},

          select: {
            id: true,
          },
        });

        if (pending) {
          await tx.pendingAccountState.delete({
            where: { userId },
          });
        }
      },
    );
  }

  async applyState(
    userId: string,
    sequence: bigint,
    deletedAt: Date | null,
  ): Promise<void> {
    await this.withAccountLock(
      userId,
      async (tx) => {
        const result =
          await tx.userProfile.updateMany({
            where: {
              userId,

              lastAccountEventSequence: {
                lt: sequence,
              },
            },

            data: {
              deletedAt,

              lastAccountEventSequence:
                sequence,
            },
          });

        if (result.count > 0) {
          return;
        }

        const existing =
          await tx.userProfile.findUnique({
            where: { userId },

            select: {
              id: true,
            },
          });

        if (existing) {
          return;
        }

        const pending =
          await tx.pendingAccountState.findUnique({
            where: { userId },
          });

        if (
          pending &&
          pending.sequence >= sequence
        ) {
          return;
        }

        await tx.pendingAccountState.upsert({
          where: {
            userId,
          },

          create: {
            userId,
            sequence,
            deletedAt,
          },

          update: {
            sequence,
            deletedAt,
          },
        });
      },
    );
  }

  private withAccountLock(
    userId: string,
    run: (
      tx: Prisma.TransactionClient,
    ) => Promise<void>,
  ): Promise<void> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT 1 AS ok

          FROM pg_advisory_xact_lock(
            hashtextextended(
              'profile-account:' ||
              ${userId}::uuid::text,
              0
            )
          )
        `;

        await run(tx);
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }
}