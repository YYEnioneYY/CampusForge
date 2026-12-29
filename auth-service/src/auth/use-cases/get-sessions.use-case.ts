import {
  Injectable,
} from '@nestjs/common';

import {
  SessionService,
} from '../../session/session.service';

import type {
  GetUserSessionsInput,
} from '../../session/types/get-user-sessions.input';

import type {
  UserSessionResponse,
} from '../../session/types/user-session.type';

@Injectable()
export class GetSessionsUseCase {
  constructor(
    private readonly sessionService: SessionService,
  ) {}

  async execute(
    input: GetUserSessionsInput,
  ): Promise<{ sessions: UserSessionResponse[] }> {
    const sessions =
      await this.sessionService.getUserSessions(
        input,
      );

    return {
      sessions,
    };
  }
}