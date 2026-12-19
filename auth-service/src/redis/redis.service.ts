import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  createClient,
} from 'redis';

import {
  SET_MAX_INTEGER_SCRIPT,
} from './scripts/set-max-integer.script';

@Injectable()
export class RedisService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(
    RedisService.name,
  );

  private readonly client: ReturnType<
    typeof createClient
  >;

  constructor(
    configService: ConfigService,
  ) {
    this.client = createClient({
      url: configService.getOrThrow<string>(
        'REDIS_URL',
      ),

      socket: {
        connectTimeout: 3_000,
      },

      disableOfflineQueue: true,

      commandsQueueMaxLength: 1_000,

      commandOptions: {
        timeout: 1_000,
      },
    });

    this.client.on('error', () => {
      this.logger.error(
        'Redis connection error',
      );
    });

    this.client.on('ready', () => {
      this.logger.log(
        'Redis is ready',
      );
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.withTimeout(
        this.client.connect(),
        10_000,
      );
    } catch {
      if (this.client.isOpen) {
        this.client.destroy();
      }

      throw new Error(
        'Redis initialization failed',
      );
    }
  }

  onApplicationShutdown(): void {
    if (this.client.isOpen) {
      this.client.destroy();
    }
  }

  async set(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<void> {
    if (
      !Number.isSafeInteger(ttlSeconds) ||
      ttlSeconds <= 0
    ) {
      throw new Error(
        'Redis TTL must be a positive integer',
      );
    }

    if (!this.client.isReady) {
      throw new Error(
        'Redis is unavailable',
      );
    }

    const result = await this.withTimeout(
      this.client.set(
        key,
        value,
        {
          EX: ttlSeconds,
        },
      ),
      1_000,
    );

    if (result !== 'OK') {
      throw new Error(
        'Redis SET was not confirmed',
      );
    }
  }

  async setMaxInteger(
    key: string,
    value: number,
    ttlSeconds: number,
  ): Promise<void> {
    if (
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      throw new Error(
        'Redis value must be a non-negative integer',
      );
    }
  
    if (
      !Number.isSafeInteger(ttlSeconds) ||
      ttlSeconds <= 0 ||
      !Number.isSafeInteger(ttlSeconds * 1000)
    ) {
      throw new Error(
        'Invalid Redis TTL',
      );
    }
  
    if (!this.client.isReady) {
      throw new Error(
        'Redis is unavailable',
      );
    }
  
    const result = await this.withTimeout(
      this.client.eval(
        SET_MAX_INTEGER_SCRIPT,
        {
          keys: [
            key,
          ],
        
          arguments: [
            value.toString(),
            (ttlSeconds * 1000).toString(),
          ],
        },
      ),
      1_000,
    );
  
    if (result !== 0 && result !== 1) {
      throw new Error(
        'Unexpected Redis script result',
      );
    }
  }

  private async withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    const timeout = new Promise<never>(
      (_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              'Redis operation timed out',
            ),
          );
        }, timeoutMs);
      },
    );

    try {
      return await Promise.race([
        operation,
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
}