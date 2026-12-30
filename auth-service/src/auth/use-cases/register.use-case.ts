import {
  Injectable,
  Logger,
} from '@nestjs/common';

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
  ConsentService,
} from '../../consent/consent.service';

import {
  OutboxService,
} from '../../outbox/outbox.service';

import {
  EmailVerificationService,
} from '../../email-verification/email-verification.service';

import {
  AuthSessionService,
} from '../services/auth-session.service';

import {
  USER_ACCOUNT_TOPIC,
  USER_ACCOUNT_EVENT_TYPES,
} from '../../common/kafka/user-account-events';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import type {
  RegisterInput,
} from '../types/register.input';

import type {
  AuthResponse,
} from '../types/auth-response.type';

@Injectable()
export class RegisterUseCase {
  private readonly logger = new Logger(
    RegisterUseCase.name,
  );

  constructor(
    private readonly prisma: PrismaService,

    private readonly usersService: UsersService,

    private readonly passwordService: PasswordService,

    private readonly consentService: ConsentService,

    private readonly authSessionService:
      AuthSessionService,

    private readonly outboxService: OutboxService,

    private readonly emailVerificationService:
      EmailVerificationService,
  ) {}

  async execute(
    input: RegisterInput,
  ): Promise<AuthResponse> {
    if (input.personalDataConsent !== true) {
      throwRpcError(
        RpcErrorCode.VALIDATION_ERROR,
        'Personal data consent is required',
      );
    }

    const email = input.email
      .trim()
      .toLowerCase();

    const passwordHash =
      await this.passwordService.hashPassword(
        input.password,
      );

    const result = await this.prisma.$transaction(
      async (transaction) => {
        const user =
          await this.usersService.createUser(
            {
              email,
              passwordHash,
              lastLoginAt: new Date(),
            },
            transaction,
          );

        await this.consentService.recordRegistrationConsent(
          {
            userId: user.id,

            ipAddress: input.ipAddress ?? null,
            userAgent: input.userAgent ?? null,
          },
          transaction,
        );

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

        await this.outboxService.enqueue(
          transaction,
          {
            topic: USER_ACCOUNT_TOPIC,
          
            eventType:
              USER_ACCOUNT_EVENT_TYPES.CREATED,
          
            aggregateType: 'User',
            aggregateId: user.id,
          
            payload: {
              userId: user.id,
            
              firstName: input.firstName,
              lastName: input.lastName,
            },
          },
        );

        return {
          user: {
            id: user.id,
            email: user.email,

            systemRole: user.systemRole,
            status: user.status,

            emailVerifiedAt: user.emailVerifiedAt,
            createdAt: user.createdAt,
          },

          tokens,
        };
      },
    );

    void this.emailVerificationService
      .sendVerificationEmail({
        userId: result.user.id,
        email: result.user.email,
        name: input.firstName,
      })
      .catch(() => {
        this.logger.error(
          `Failed to send verification email for user ${result.user.id}`,
        );
      });

    return result;
  }
}