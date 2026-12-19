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

export const ACCESS_TOKEN_TTL_SECONDS =
  Symbol('ACCESS_TOKEN_TTL_SECONDS');

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
  ],

  providers: [
    AccessTokenConfig,
    AccessTokenService,

    {
      provide: ACCESS_TOKEN_TTL_SECONDS,

      inject: [
        AccessTokenConfig,
      ],

      useFactory: (
        config: AccessTokenConfig,
      ): number => config.ttlSeconds,
    },
  ],

  exports: [
    AccessTokenService,
    ACCESS_TOKEN_TTL_SECONDS,
  ],
})
export class AccessTokenModule {}