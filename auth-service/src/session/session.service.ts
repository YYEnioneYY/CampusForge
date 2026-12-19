import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  SessionConfig,
} from './config/session.config';

import {
  SessionRepository,
} from './session.repository';

import type {
  CreateSessionInput,
} from './types/create-session.input';

import type {
  CreatedSession,
} from './types/created-session.type';

import type {
  LockedSession,
} from './types/locked-session.type';

import type {
  RevokeSessionsInput,
} from './types/revoke-sessions.input';

import type {
  GetUserSessionsInput,
} from './types/get-user-sessions.input';

import type {
  UserSessionResponse,
} from './types/user-session.type';

import type {
  SessionTarget,
} from './types/session-target.type';

import type {
  RenameSessionInput,
} from './types/rename-session.input';

@Injectable()
export class SessionService {
  constructor(
    private readonly repository: SessionRepository,
    private readonly config: SessionConfig,
  ) {}

  async createInTransaction(
    input: CreateSessionInput,
    transaction: Prisma.TransactionClient,
  ): Promise<CreatedSession> {
    const createdAt = new Date();

    const expiresAt = new Date(
      createdAt.getTime() +
        this.config.absoluteTtlMs,
    );

    return this.repository.createInTransaction(
      input,
      createdAt,
      expiresAt,
      transaction,
    );
  }

  async findActiveForUpdateInTransaction(
    sessionId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<LockedSession | null> {
    const session =
      await this.repository
        .findUnrevokedForUpdateInTransaction(
          sessionId,
          transaction,
        );

    if (
      !session ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      return null;
    }

    return session;
  }

  async revokeInTransaction(
    input: RevokeSessionsInput,
    transaction: Prisma.TransactionClient,
  ): Promise<string[]> {
    const sessions =
      await this.repository.revokeActiveInTransaction(
        input,
        transaction,
      );

    return sessions.map(
      (session) => session.id,
    );
  }

  async getUserSessions(
    input: GetUserSessionsInput,
  ): Promise<UserSessionResponse[]> {
    const sessions =
      await this.repository.findActiveUserSessions(
        input.userId,
        new Date(),
      );

    return sessions.map(
      (session) => ({
        ...session,

        isCurrent:
          session.id === input.currentSessionId,
      }),
    );
  }

  async countActiveUserSessions(
    userId: string,
  ): Promise<number> {
    return this.repository.countActiveUserSessions(
      userId,
      new Date(),
    );
  }

  async rename(
    input: RenameSessionInput,
  ): Promise<boolean> {
    return this.repository.renameActiveSession(
      {
        ...input,

        sessionName: input.sessionName.trim(),
      },
      new Date(),
    );
  }

  async touch(
    input: SessionTarget,
  ): Promise<void> {
    const seenAt = new Date();
  
    const updateBefore = new Date(
      seenAt.getTime() -
        this.config.activityUpdateIntervalMs,
    );
  
    await this.repository.touchActiveSession(
      input,
      seenAt,
      updateBefore,
    );
  }
}