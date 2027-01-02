import { Injectable } from '@nestjs/common';
import {
  Prisma,
  SystemRole,
  UserStatus,
} from '../generated/prisma/client';
import { CreateUserInput } from './types/create-user.input';
import {
  UsersRepository,
} from './users.repository';

import {
  RpcErrorCode,
} from '../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../common/rpc/throw-rpc-error';

import type {
  LoginCredentials,
} from './types/login-credentials.type';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async findByEmail(email: string) {
    return this.usersRepository.findByEmail(email);
  }

  async createUser(
    input: CreateUserInput,
    transaction: Prisma.TransactionClient,
  ) {
    try {
      return await this.usersRepository.createUser(
        {
          email: input.email,
          passwordHash: input.passwordHash,

          systemRole: SystemRole.USER,
          status: UserStatus.PENDING,

          lastLoginAt: input.lastLoginAt ?? null,
        },
        transaction,
      );
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = error.meta?.target;

        if (
          Array.isArray(target) &&
          target.length === 1 &&
          target[0] === 'email'
        ) {
          throwRpcError(
            RpcErrorCode.USER_ALREADY_EXISTS,
            'User with this email already exists',
          );
        }
      }

      throw error;
    }
  }

  async findByEmailForAuth(email: string) {
    return this.usersRepository.findByEmailForAuth(email);
  }

  async tryRecordLoginInTransaction(
    credentials: LoginCredentials,
    transaction: Prisma.TransactionClient,
  ) {
    return this.usersRepository
      .tryRecordLoginInTransaction(
        credentials,
        transaction,
      );
  }

  async lockForEmailVerificationInTransaction(
    userId: string,
    transaction: Prisma.TransactionClient,
  ) {
    return this.usersRepository
      .lockForEmailVerificationInTransaction(
        userId,
        transaction,
      );
  }

  async findMeById(userId: string) {
    return this.usersRepository.findMeById(userId);
  }

  async updateLastLoginAt(userId: string): Promise<void> {
    await this.usersRepository.updateLastLoginAt(userId);
  }

  async activateAfterEmailVerification(
    userId: string,
    verifiedAt: Date,
    tx: Prisma.TransactionClient,
  ) {
    return this.usersRepository.activateAfterEmailVerification(
      userId,
      verifiedAt,
      tx,
    );
  }

  async findByEmailForPasswordReset(email: string) {
    return this.usersRepository.findByEmailForPasswordReset(email);
  }

  async findByIdForSensitiveAction(userId: string) {
    return this.usersRepository.findByIdForSensitiveAction(userId);
  }

  async updatePassword(
    userId: string,
    passwordHash: string,
    tx: Prisma.TransactionClient,
  ) {
    return this.usersRepository.updatePassword(
      userId,
      passwordHash,
      tx,
    );
  }

  async softDeleteInTransaction(
    userId: string,
    deletedAt: Date,
    tx: Prisma.TransactionClient,
  ) {
    return this.usersRepository.softDeleteInTransaction(
      userId,
      deletedAt,
      tx,
    );
  }

  async findByEmailForAccountRestore(email: string) {
    return this.usersRepository.findByEmailForAccountRestore(
      email,
    );
  }

  async restoreUserInTransaction(
    userId: string,
    status: UserStatus,
    tx: Prisma.TransactionClient,
  ) {
    return this.usersRepository.restoreUserInTransaction(
      userId,
      status,
      tx,
    );
  }
}