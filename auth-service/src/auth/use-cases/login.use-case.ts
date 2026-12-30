import {
  Injectable,
} from '@nestjs/common';

import {
  Prisma,
  SessionRevocationReason,
  UserStatus,
} from '../../generated/prisma/client';

import {
  PrismaService,
} from '../../prisma/prisma.service';

import {
  UsersService,
} from '../../users/users.service';

import {
  PasswordService,
} from '../../password/password.service';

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
  LoginInput,
} from '../types/login.input';

import type {
  AuthResponse,
} from '../types/auth-response.type';

import { SessionRevocationService } from 'src/session-revocation/session-revocation.service';

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly prisma: PrismaService,

    private readonly usersService: UsersService,

    private readonly passwordService: PasswordService,

    private readonly authSessionService:
      AuthSessionService,

    private readonly accessRevocationService:
      AccessRevocationService,

    private readonly sessionRevocationService:
      SessionRevocationService,
  ) {}

  async execute(
    input: LoginInput,
  ): Promise<AuthResponse> {
    const email = input.email
      .trim()
      .toLowerCase();

    const candidate =
      await this.usersService.findByEmailForAuth(
        email,
      );

    if (!candidate) {
      await this.passwordService.hashPassword(
        input.password,
      );

      this.invalidCredentials();
    }

    const isPasswordValid =
      await this.passwordService.verifyPassword(
        input.password,
        candidate.passwordHash,
      );

    if (!isPasswordValid) {
      this.invalidCredentials();
    }

    const result = await this.prisma.$transaction(
      async (transaction) => {
        const currentUser =
          await this.usersService
            .tryRecordLoginInTransaction(
              candidate,
              transaction,
            );

        if (!currentUser) {
          this.invalidCredentials();
        }

        const {
          deletedAt,
          ...user
        } = currentUser;

        if (
          deletedAt ||
          user.status === UserStatus.DELETED
        ) {
          throwRpcError(
            RpcErrorCode.USER_DELETED,
            'User account was deleted',
          );
        }

        if (user.status === UserStatus.BLOCKED) {
          throwRpcError(
            RpcErrorCode.USER_BLOCKED,
            'User account is blocked',
          );
        }

        const revocationTasks = input.deviceId
          ? await this.revokeDeviceInTransaction(
              user.id,
              input.deviceId,
              transaction,
            )
          : [];

        const tokens =
          await this.authSessionService.startInTransaction(
            {
              userId: user.id,

              deviceId: input.deviceId,
              deviceName: input.deviceName,

              ipAddress: input.ipAddress,
              userAgent: input.userAgent,
            },
            transaction,
          );

        return {
          user,
          tokens,
          revocationTasks,
        };
      },
    );

    await this.sessionRevocationService
      .processAfterCommit(
        result.revocationTasks,
      );

    return {
      user: result.user,
      tokens: result.tokens,
    };
  }

  private async revokeDeviceInTransaction(
    userId: string,
    deviceId: string,
    transaction: Prisma.TransactionClient,
  ) {
    const revocation =
      await this.sessionRevocationService
        .revokeInTransaction(
          {
            scope: 'DEVICE',

            userId,
            deviceId,

            reason:
              SessionRevocationReason.DEVICE_REPLACED,

            revokedAt: new Date(),
          },
          transaction,
        );

    return revocation.tasks;
  }

  private invalidCredentials(): never {
    throwRpcError(
      RpcErrorCode.INVALID_CREDENTIALS,
      'Invalid email or password',
    );
  }
}