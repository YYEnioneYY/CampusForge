import {
  Module,
} from '@nestjs/common';

import {
  ConfigModule,
} from '@nestjs/config';

import {
  PrismaModule,
} from '../prisma/prisma.module';

import {
  RefreshTokenConfig,
} from './config/refresh-token.config';

import {
  SessionRefreshTokenService,
} from './session-refresh-token.service';

import {
  SessionRefreshTokenRepository,
} from './session-refresh-token.repository';

import {
  SessionRefreshTokenCleanupJob,
} from './jobs/session-refresh-token-cleanup.job';

// Legacy

import {
  RefreshTokenService,
} from './refresh-token.service';

import {
  RefreshTokenRepository,
} from './refresh-token.repository';

import {
  RefreshTokenCleanupService,
} from './refresh-token-cleanup/refresh-token-cleanup.service';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
  ],

  providers: [
    RefreshTokenConfig,
    SessionRefreshTokenRepository,
    SessionRefreshTokenService,
    SessionRefreshTokenCleanupJob,

    // Legacy
    RefreshTokenService,
    RefreshTokenRepository,
    RefreshTokenCleanupService,
  ],

  exports: [
    SessionRefreshTokenService,

    // Legacy
    RefreshTokenService,
  ],
})
export class RefreshTokenModule {}