import {
  Injectable,
} from '@nestjs/common';

import {
  LogoutService,
} from '../services/logout.service';

import type {
  LogoutAllInput,
} from '../types/logout-all.input';

@Injectable()
export class LogoutAllUseCase {
  constructor(
    private readonly logoutService: LogoutService,
  ) {}

  execute(
    input: LogoutAllInput,
  ): Promise<{ success: true }> {
    return this.logoutService.byRefreshToken(
      input.refreshToken,

      input.exceptCurrent
        ? 'OTHERS'
        : 'ALL',
    );
  }
}