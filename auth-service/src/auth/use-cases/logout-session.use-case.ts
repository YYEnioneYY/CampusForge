import {
  Injectable,
} from '@nestjs/common';

import {
  SessionRevocationReason,
} from '../../generated/prisma/client';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import { SessionRevocationService } from 'src/session-revocation/session-revocation.service';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import type {
  SessionTarget,
} from '../../session/types/session-target.type';

@Injectable()
export class LogoutSessionUseCase {
  constructor(
    private readonly prisma: PrismaService,

    private readonly sessionRevocationService:
      SessionRevocationService,
  ) {}

  async execute(
    input: SessionTarget,
  ): Promise<{ success: true }> {
    const tasks = await this.prisma.$transaction(
      async (transaction) => {
        const revocation =
          await this.sessionRevocationService
            .revokeInTransaction(
              {
                scope: 'ONE',

                userId: input.userId,
                sessionId: input.sessionId,

                reason:
                  SessionRevocationReason.LOGOUT,

                revokedAt: new Date(),
              },
              transaction,
            );

        if (revocation.sessionIds.length !== 1) {
          throwRpcError(
            RpcErrorCode.SESSION_NOT_FOUND,
            'Active session was not found',
          );
        }

        return revocation.tasks;
      },
    );

    await this.sessionRevocationService
      .processAfterCommit(tasks);

    return {
      success: true,
    };
  }
}