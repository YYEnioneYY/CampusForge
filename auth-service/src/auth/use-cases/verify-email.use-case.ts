import {
  Injectable,
} from '@nestjs/common';

import {
  EmailVerificationService,
} from '../../email-verification/email-verification.service';

@Injectable()
export class VerifyEmailUseCase {
  constructor(
    private readonly emailVerificationService:
      EmailVerificationService,
  ) {}

  async execute(
    token: string,
  ): Promise<{ success: true }> {
    await this.emailVerificationService
      .verifyEmail(token);

    return {
      success: true,
    };
  }
}