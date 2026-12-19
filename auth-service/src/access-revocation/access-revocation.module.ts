import {
  Module,
} from '@nestjs/common';

import {
  PrismaModule,
} from '../prisma/prisma.module';

import {
  RedisModule,
} from '../redis/redis.module';

import {
  AccessTokenModule,
} from '../access-token/access-token.module';

import {
  AccessRevocationRepository,
} from './access-revocation.repository';

import {
  AccessRevocationService,
} from './access-revocation.service';

import {
  AccessRevocationTaskRepository,
} from './access-revocation-task.repository';

import {
  AccessRevocationTaskService,
} from './access-revocation-task.service';

import {
  AccessRevocationJob,
} from './jobs/access-revocation.job';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    AccessTokenModule,
  ],

  providers: [
    AccessRevocationRepository,
    AccessRevocationTaskRepository,

    AccessRevocationTaskService,
    AccessRevocationService,

    AccessRevocationJob,
  ],

  exports: [
    AccessRevocationService,
  ],
})
export class AccessRevocationModule {}