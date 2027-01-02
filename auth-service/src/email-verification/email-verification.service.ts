import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import { RpcErrorCode } from '../common/rpc/rpc-error-code';
import { throwRpcError } from '../common/rpc/throw-rpc-error';
import { NotificationProducerService } from '../notification-producer/notification-producer.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { EmailVerificationRepository } from './email-verification.repository';
import { CreateVerificationTokenOptions } from './types/create-verification-token-options.type';
import { CreateVerificationTokenResult } from './types/create-verification-token-result.type';
import { SendEmailVerificationInput } from './types/send-email-verification.input';
import { SendVerificationEmailEventInput } from './types/send-verification-email-event.input';

@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly notificationProducerService: NotificationProducerService,
    private readonly usersService: UsersService,
    private readonly emailVerificationRepository: EmailVerificationRepository,
  ) {}

  async sendVerificationEmail(
    input: SendEmailVerificationInput,
  ): Promise<void> {
    const event = await this.prisma.$transaction(
      async (transaction) => {
        const user = await this.lockEligibleUser(
          input.userId,
          transaction,
        );

        const now = new Date();

        await this.assertCanResend(
          user.id,
          now,
          transaction,
        );

        const token = this.generateToken();

        const verificationUrl =
          this.buildVerificationUrl(token);

        await this.emailVerificationRepository
          .invalidateActiveTokensAndCreate(
            {
              userId: user.id,

              tokenHash:
                this.hashToken(token),

              expiresAt:
                this.getExpiresAt(),

              createdAt: now,
            },
            transaction,
          );

        return {
          userId: user.id,
          email: user.email,

          name: input.name,

          verificationUrl,
        };
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    await this.notificationProducerService
      .sendEmailVerification(event);
  }

  async verifyEmail(
    token: string,
  ): Promise<void> {
    const tokenHash = this.hashToken(token);

    const record =
      await this.emailVerificationRepository
        .findByTokenHash(tokenHash);

    if (
      !record ||
      record.usedAt ||
      record.expiresAt <= new Date()
    ) {
      this.invalidToken();
    }

    await this.prisma.$transaction(
      async (transaction) => {
        const user = await this.lockEligibleUser(
          record.userId,
          transaction,
        );

        const now = new Date();

        const consumed =
          await this.emailVerificationRepository
            .markAsUsedIfActiveInTransaction(
              record.id,
              now,
              transaction,
            );

        if (!consumed) {
          this.invalidToken();
        }

        await this.usersService
          .activateAfterEmailVerification(
            user.id,
            now,
            transaction,
          );
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  private async lockEligibleUser(
    userId: string,
    transaction: Prisma.TransactionClient,
  ) {
    const user =
      await this.usersService
        .lockForEmailVerificationInTransaction(
          userId,
          transaction,
        );

    if (!user) {
      throwRpcError(
        RpcErrorCode.USER_NOT_FOUND,
        'User was not found',
      );
    }

    if (user.isDeleted) {
      throwRpcError(
        RpcErrorCode.USER_DELETED,
        'User account was deleted',
      );
    }

    if (user.isBlocked) {
      throwRpcError(
        RpcErrorCode.USER_BLOCKED,
        'User account is blocked',
      );
    }

    if (user.emailVerifiedAt) {
      throwRpcError(
        RpcErrorCode.EMAIL_ALREADY_VERIFIED,
        'Email is already verified',
      );
    }

    return user;
  }

  private invalidToken(): never {
    throwRpcError(
      RpcErrorCode.INVALID_EMAIL_VERIFICATION_TOKEN,
      'Invalid email verification token',
    );
  }

  async deleteExpiredAndUsedTokens(): Promise<number> {
    const now = new Date();
    const usedBefore = new Date(
      now.getTime() - 24 * 60 * 60 * 1000,
    );

    return this.emailVerificationRepository.deleteExpiredAndOldUsedTokens(
      now,
      usedBefore,
    );
  }

  private async assertCanResend(
    userId: string,
    now: Date,
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    const cooldownMs = this.getResendCooldownMs();

    if (cooldownMs === 0) {
      return;
    }

    const lastTokenCreatedAt =
      await this.emailVerificationRepository
        .findLatestCreatedAtByUserId(
          userId,
          transaction,
        );

    if (!lastTokenCreatedAt) {
      return;
    }

    const elapsedMs = now.getTime() - lastTokenCreatedAt.getTime();

    if (elapsedMs >= cooldownMs) {
      return;
    }

    const retryAfterSeconds = Math.ceil(
      (cooldownMs - elapsedMs) / 1000,
    );

    throwRpcError(
      RpcErrorCode.EMAIL_VERIFICATION_RESEND_TOO_SOON,
      `You can request a new verification email in ${retryAfterSeconds} seconds`,
    );
  }

  private getResendCooldownMs(): number {
    const value = this.configService.get<string>(
      'EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS',
      '60',
    );

    const seconds = Number(value);

    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new Error(
        'Invalid EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS value',
      );
    }

    return seconds * 1000;
  }

  private generateToken(): string {
    return randomBytes(32).toString('hex');
  }

  private hashToken(token: string): string {
    const secret = this.configService.getOrThrow<string>(
      'EMAIL_VERIFICATION_TOKEN_HASH_SECRET',
    );

    return createHmac('sha256', secret)
      .update(token)
      .digest('hex');
  }

  private buildVerificationUrl(token: string): string {
    const frontendUrl =
      this.configService.getOrThrow<string>('FRONTEND_URL');

    const url = new URL('/verify-email', frontendUrl);
    url.searchParams.set('token', token);

    return url.toString();
  }

  private getExpiresAt(): Date {
    const expiresIn = this.configService.get<string>(
      'EMAIL_VERIFICATION_TOKEN_EXPIRES_IN',
      '1d',
    );

    return this.expiresInToDate(expiresIn);
  }

  private expiresInToDate(value: string): Date {
    const normalizedValue = value.trim();
    const match = normalizedValue.match(/^(\d+)(s|m|h|d)$/);

    if (!match) {
      throw new Error(
        'Invalid email verification expiration format. Use values like 15m, 1h, 1d',
      );
    }

    const amount = Number(match[1]);
    const unit = match[2];

    const multiplierMap: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };

    return new Date(
      Date.now() + amount * multiplierMap[unit],
    );
  }
}