import {
  Module,
} from '@nestjs/common';

import {
  ConfigModule,
} from '@nestjs/config';

import {
  JwtModule,
} from '@nestjs/jwt';

import {
  AccessTokenConfig,
} from './config/access-token.config';

import {
  AccessTokenService,
} from './access-token.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
  ],

  providers: [
    AccessTokenConfig,
    AccessTokenService,
  ],

  exports: [
    AccessTokenService,
  ],
})
export class AccessTokenModule {}