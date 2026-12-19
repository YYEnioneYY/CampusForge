import {
  Injectable,
} from '@nestjs/common';

import type {
  Prisma,
} from '../generated/prisma/client';

import {
  OutboxRepository,
} from './outbox.repository';

import type {
  CreateOutboxEventInput,
} from './types/create-outbox-event.input';

@Injectable()
export class OutboxService {
  constructor(
    private readonly repository:
      OutboxRepository,
  ) {}

  async enqueue(
    transaction: Prisma.TransactionClient,
    input: CreateOutboxEventInput,
  ): Promise<{ id: string }> {
    return this.repository.createInTransaction(
      transaction,
      {
        ...input,

        eventVersion:
          input.eventVersion ?? 1,

        partitionKey:
          input.partitionKey ??
          input.aggregateId,
      },
    );
  }
}