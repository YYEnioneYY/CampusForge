import {
  Injectable,
} from '@nestjs/common';

import {
  SessionRevocationReason,
} from '../../generated/prisma/client';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  AuthSessionService,
} from '../services/auth-session.service';

import {
  AccessRevocationService,
} from '../../access-revocation/access-revocation.service';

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

    private readonly authSessionService:
      AuthSessionService,

    private readonly accessRevocationService:
      AccessRevocationService,
  ) {}

  async execute(
    input: SessionTarget,
  ): Promise<{ success: true }> {
    const tasks = await this.prisma.$transaction(
      async (transaction) => {
        const revokedAt = new Date();

        const sessionIds =
          await this.authSessionService
            .revokeInTransaction(
              {
                scope: 'ONE',

                userId: input.userId,
                sessionId: input.sessionId,

                reason:
                  SessionRevocationReason.LOGOUT,

                revokedAt,
              },
              transaction,
            );

        if (sessionIds.length !== 1) {
          throwRpcError(
            RpcErrorCode.SESSION_NOT_FOUND,
            'Active session was not found',
          );
        }

        return this.accessRevocationService
          .enqueueSessionRevocationsInTransaction(
            sessionIds,
            revokedAt,
            transaction,
          );
      },
    );

    await this.accessRevocationService
      .processCreatedTasks(tasks);

    return {
      success: true,
    };
  }
}