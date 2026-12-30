import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { TokenModule } from './token/token.module';
import { RefreshTokenModule } from './refresh-token/refresh-token.module';
import { PasswordModule } from './password/password.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';

import { ScheduleModule } from '@nestjs/schedule';
import { NotificationProducerModule } from './notification-producer/notification-producer.module';
import { EmailVerificationModule } from './email-verification/email-verification.module';
import { PasswordResetModule } from './password-reset/password-reset.module';
import { validateEnv } from './config/env.validation';
import { PasswordChangeModule } from './password-change/password-change.module';
import { AdminUsersModule } from './admin-users/admin-users.module';
import { AccessRevocationModule } from './access-revocation/access-revocation.module';
import { AccountDeletionModule } from './account-deletion/account-deletion.module';
import { AccountRestoreModule } from './account-restore/account-restore.module';
import { OutboxModule } from './outbox/outbox.module';
import { ConsentModule } from './consent/consent.module';
import { AccessTokenModule } from './access-token/access-token.module';
import { SessionModule } from './session/session.module';
import { SessionRevocationModule } from './session-revocation/session-revocation.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    PrismaModule,
    TokenModule,
    RefreshTokenModule,
    PasswordModule,
    UsersModule,
    AuthModule,
    NotificationProducerModule,
    EmailVerificationModule,
    PasswordResetModule,
    PasswordChangeModule,
    AdminUsersModule,
    AccessRevocationModule,
    AccountDeletionModule,
    AccountRestoreModule,
    OutboxModule,
    ConsentModule,
    AccessTokenModule,
    SessionModule,
    SessionRevocationModule,
  ],
})
export class AppModule {}