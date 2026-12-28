import {
  Injectable,
} from '@nestjs/common';

import {
  LogoutService,
} from '../services/logout.service';

import type {
  LogoutInput,
} from '../types/logout.input';

@Injectable()
export class LogoutUseCase {
  constructor(
    private readonly logoutService: LogoutService,
  ) {}

  execute(
    input: LogoutInput,
  ): Promise<{ success: true }> {
    return this.logoutService.byRefreshToken(
      input.refreshToken,
      'CURRENT',
    );
  }
}