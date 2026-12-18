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
}