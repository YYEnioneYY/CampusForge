import {
  Injectable,
} from '@nestjs/common';

import {
  RedisService,
} from '../redis/redis.service';

@Injectable()
export class AccessRevocationRepository {
  constructor(
    private readonly redis: RedisService,
  ) {}

  async markSessionRevoked(
    sessionId: string,
    ttlSeconds: number,
  ): Promise<void> {
    await this.redis.setMaxInteger(
      `auth:session:revoked:${sessionId}`,
      1,
      ttlSeconds,
    );
  }

  async advanceUserRevokedAfter(
    userId: string,
    revokedAfter: number,
    ttlSeconds: number,
  ): Promise<void> {
    await this.redis.setMaxInteger(
      `auth:user:revoked-after:${userId}`,
      revokedAfter,
      ttlSeconds,
    );
  }
}