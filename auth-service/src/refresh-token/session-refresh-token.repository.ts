import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import type {
  CreateSessionRefreshTokenInput,
} from './types/create-session-refresh-token.input';

@Injectable()
export class SessionRefreshTokenRepository {
  async createInTransaction(
    input: CreateSessionRefreshTokenInput,
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.sessionRefreshToken.create({
      data: {
        sessionId: input.sessionId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },

      select: {
        id: true,
      },
    });
  }
}