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
  SessionConfig,
} from './config/session.config';

import {
  SessionRepository,
} from './session.repository';

import {
  SessionService,
} from './session.service';

import {
  SessionCleanupJob,
} from './jobs/session-cleanup.job';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
  ],

  providers: [
    SessionConfig,
    SessionRepository,
    SessionService,
    SessionCleanupJob,
  ],

  exports: [
    SessionService,
  ],
})
export class SessionModule {}