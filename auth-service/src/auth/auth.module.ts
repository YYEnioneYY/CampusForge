import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordModule } from '../password/password.module';
import { UsersModule } from '../users/users.module';
import { TokenModule } from '../token/token.module';
import { RefreshTokenModule } from '../refresh-token/refresh-token.module';
import { EmailVerificationModule } from '../email-verification/email-verification.module';
import { PasswordResetModule } from '../password-reset/password-reset.module';
import { PasswordChangeModule } from '../password-change/password-change.module';
import { AccessRevocationModule } from 'src/access-revocation/access-revocation.module';
import { AccountDeletionModule } from '../account-deletion/account-deletion.module';
import { AccountRestoreModule } from 'src/account-restore/account-restore.module';
import { OutboxModule } from '../outbox/outbox.module';
import { ConsentModule } from 'src/consent/consent.module';

// Modules
import { AccessTokenModule } from '../access-token/access-token.module';
import { SessionModule } from '../session/session.module';
import { SessionRevocationModule } from '../session-revocation/session-revocation.module';

// Services
import { AuthSessionService } from './services/auth-session.service';
import { LogoutService } from './services/logout.service';

// Repository
import { AuthRepository } from './auth.repository';

// Use cases
import { RegisterUseCase} from './use-cases/register.use-case';
import { LoginUseCase } from './use-cases/login.use-case';
import { RefreshUseCase } from './use-cases/refresh.use-case';
import { LogoutUseCase } from './use-cases/logout.use-case';
import { LogoutAllUseCase } from './use-cases/logout-all.use-case';
import { LogoutSessionUseCase } from './use-cases/logout-session.use-case';
import { GetSessionsUseCase } from './use-cases/get-sessions.use-case';
import { RenameSessionUseCase } from './use-cases/rename-session.use-case';
import { TouchSessionUseCase } from './use-cases/touch-session.use-case';
import { GetMeUseCase } from './use-cases/get-me.use-case';
import { ResendEmailVerificationUseCase } from './use-cases/resend-email-verification.use-case';
import { VerifyEmailUseCase } from './use-cases/verify-email.use-case';

@Module({
  imports: [
    AccessTokenModule,
    SessionModule,
    SessionRevocationModule,

    UsersModule,
    PasswordModule,
    TokenModule,
    RefreshTokenModule,
    EmailVerificationModule,
    PasswordResetModule,
    PasswordChangeModule,
    AccessRevocationModule,
    AccountDeletionModule,
    AccountRestoreModule,
    ConsentModule,
    OutboxModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,

    // Services
    AuthSessionService,
    LogoutService,

    // Repositories
    AuthRepository,

    // Use cases
    RegisterUseCase,
    LoginUseCase,
    RefreshUseCase,

    LogoutUseCase,
    LogoutAllUseCase,
    LogoutSessionUseCase,

    GetSessionsUseCase,
    RenameSessionUseCase,
    TouchSessionUseCase,

    GetMeUseCase,

    ResendEmailVerificationUseCase,
    VerifyEmailUseCase,
  ],
})
export class AuthModule {}