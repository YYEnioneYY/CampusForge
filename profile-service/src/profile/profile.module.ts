import { Module } from '@nestjs/common';
import { ProfilesController } from './profile.controller';
import { ProfileService } from './profile.service';
import { ProfileRepository } from './profile.repository';
import { KafkaModule } from 'src/kafka/kafka.module';

import { ProfileAccountRepository } from './profile-account.repository';
import { UserAccountEventsController } from './user-account-events.controller';

@Module({
  imports: [KafkaModule],
  controllers: [ProfilesController, UserAccountEventsController],
  providers: [
    ProfileService,
    ProfileRepository,
    ProfileAccountRepository,
  ],
  exports: [ProfileService],
})
export class ProfileModule {}