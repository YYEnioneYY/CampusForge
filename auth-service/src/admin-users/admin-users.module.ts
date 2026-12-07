import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RefreshTokenModule } from '../refresh-token/refresh-token.module';
import { UsersModule } from '../users/users.module';
import { AdminUsersService } from './admin-users.service';
import { AccessRevocationModule } from 'src/access-revocation/access-revocation.module';
import { AdminUsersController } from './admin-users.controller';

import { AdminUsersRepository } from './admin-users.repository';
import { AdminAccessPolicy } from './policies/admin-access.policy';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    RefreshTokenModule,
    AccessRevocationModule,
  ],
  providers: [AdminUsersService, AdminUsersRepository, AdminAccessPolicy],
  exports: [AdminUsersService],
  controllers: [AdminUsersController],
})

export class AdminUsersModule {}