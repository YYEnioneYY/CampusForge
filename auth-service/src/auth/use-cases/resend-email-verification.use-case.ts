import {
  Injectable,
} from '@nestjs/common';

import {
  EmailVerificationService,
} from '../../email-verification/email-verification.service';

@Injectable()
export class ResendEmailVerificationUseCase {
  constructor(
    private readonly emailVerificationService:
      EmailVerificationService,
  ) {}

  async execute(
    userId: string,
  ): Promise<{ success: true }> {
    await this.emailVerificationService
      .sendVerificationEmail({
        userId,
        name: 'Друг',
      });

    return {
      success: true,
    };
  }
}