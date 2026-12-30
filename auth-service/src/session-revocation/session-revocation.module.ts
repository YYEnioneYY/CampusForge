import {
  Module,
} from '@nestjs/common';

import {
  SessionModule,
} from '../session/session.module';

import {
  RefreshTokenModule,
} from '../refresh-token/refresh-token.module';

import {
  AccessRevocationModule,
} from '../access-revocation/access-revocation.module';

import {
  SessionRevocationService,
} from './session-revocation.service';

@Module({
  imports: [
    SessionModule,
    RefreshTokenModule,
    AccessRevocationModule,
  ],

  providers: [
    SessionRevocationService,
  ],

  exports: [
    SessionRevocationService,
  ],
})
export class SessionRevocationModule {}