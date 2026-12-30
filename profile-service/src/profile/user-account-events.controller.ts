import {
  Controller,
} from '@nestjs/common';

import {
  Ctx,
  EventPattern,
  KafkaContext,
  Payload,
} from '@nestjs/microservices';

import {
  plainToInstance,
} from 'class-transformer';

import type {
  ClassConstructor,
} from 'class-transformer';

import {
  isUUID,
  validate,
} from 'class-validator';

import {
  USER_ACCOUNT_TOPIC,
  USER_ACCOUNT_EVENT_TYPES,
} from '../kafka/patterns/user-account-events';

import {
  ProfileService,
} from './profile.service';

import {
  CreateUserProfileDto,
} from './dto/create-user-profile.dto';

import {
  AccountDeletedEventDto,
} from './dto/account-deleted-event.dto';

import {
  AccountRestoredEventDto,
} from './dto/account-restored-event.dto';

@Controller()
export class UserAccountEventsController {
  constructor(
    private readonly profileService:
      ProfileService,
  ) {}

  @EventPattern(USER_ACCOUNT_TOPIC)
  async handle(
    @Payload() payload: unknown,
    @Ctx() context: KafkaContext,
  ): Promise<void> {
    const message = context.getMessage();

    const headers = message.headers;

    const eventId = this.readText(
      headers?.['x-event-id'],
    );

    const eventType = this.readText(
      headers?.['x-event-type'],
    );

    const version = this.readText(
      headers?.['x-event-version'],
    );

    const sequence = this.readSequence(
      headers?.['x-event-sequence'],
    );

    const key = this.readText(message.key);

    if (!isUUID(eventId) || !isUUID(key)) {
      throw new Error(
        'Invalid account event identifiers',
      );
    }

    if (version !== '1') {
      throw new Error(
        'Unsupported account event version',
      );
    }

    switch (eventType) {
      case USER_ACCOUNT_EVENT_TYPES.CREATED: {
        const dto = await this.parsePayload(
          CreateUserProfileDto,
          payload,
          key,
        );

        return this.profileService.createForUser(
          dto,
          sequence,
        );
      }

      case USER_ACCOUNT_EVENT_TYPES.DELETED: {
        const dto = await this.parsePayload(
          AccountDeletedEventDto,
          payload,
          key,
        );

        return this.profileService
          .handleAccountDeleted(
            dto,
            sequence,
          );
      }

      case USER_ACCOUNT_EVENT_TYPES.RESTORED: {
        const dto = await this.parsePayload(
          AccountRestoredEventDto,
          payload,
          key,
        );

        return this.profileService
          .handleAccountRestored(
            dto,
            sequence,
          );
      }

      default:
        throw new Error(
          'Unsupported account event type',
        );
    }
  }

  private readText(
    value: unknown,
  ): string {
    if (typeof value === 'string') {
      return value;
    }

    if (Buffer.isBuffer(value)) {
      return value.toString('utf8');
    }

    throw new Error(
      'Missing or invalid Kafka metadata',
    );
  }

  private readSequence(
    value: unknown,
  ): bigint {
    const raw = this.readText(value);

    if (!/^[1-9]\d{0,18}$/.test(raw)) {
      throw new Error(
        'Invalid event sequence',
      );
    }

    const sequence = BigInt(raw);

    if (sequence > 9223372036854775807n) {
      throw new Error(
        'Event sequence overflow',
      );
    }

    return sequence;
  }

  private async parsePayload<
    T extends { userId: string },
  >(
    dtoClass: ClassConstructor<T>,
    payload: unknown,
    key: string,
  ): Promise<T> {
    if (
      !payload ||
      typeof payload !== 'object' ||
      Array.isArray(payload)
    ) {
      throw new Error(
        'Invalid account event payload',
      );
    }

    const dto = plainToInstance(
      dtoClass,
      payload,
    );

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    });

    if (errors.length > 0) {
      throw new Error(
        'Account event validation failed',
      );
    }

    if (dto.userId !== key) {
      throw new Error(
        'Account event key mismatch',
      );
    }

    return dto;
  }
}