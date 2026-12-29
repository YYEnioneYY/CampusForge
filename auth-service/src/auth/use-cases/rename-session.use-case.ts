import {
  Injectable,
} from '@nestjs/common';

import {
  SessionService,
} from '../../session/session.service';

import {
  RpcErrorCode,
} from '../../common/rpc/rpc-error-code';

import {
  throwRpcError,
} from '../../common/rpc/throw-rpc-error';

import type {
  RenameSessionInput,
} from '../../session/types/rename-session.input';

@Injectable()
export class RenameSessionUseCase {
  constructor(
    private readonly sessionService: SessionService,
  ) {}

  async execute(
    input: RenameSessionInput,
  ): Promise<{ success: true }> {
    const renamed =
      await this.sessionService.rename({
        userId: input.userId,
        sessionId: input.sessionId,
        sessionName: input.sessionName,
      });

    if (!renamed) {
      throwRpcError(
        RpcErrorCode.SESSION_NOT_FOUND,
        'Active session was not found',
      );
    }

    return {
      success: true,
    };
  }
}