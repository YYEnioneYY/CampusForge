import {
  Injectable,
} from '@nestjs/common';

import {
  SessionService,
} from '../../session/session.service';

import type {
  SessionTarget,
} from '../../session/types/session-target.type';

@Injectable()
export class TouchSessionUseCase {
  constructor(
    private readonly sessionService: SessionService,
  ) {}

  execute(
    input: SessionTarget,
  ): Promise<void> {
    return this.sessionService.touch(input);
  }
}