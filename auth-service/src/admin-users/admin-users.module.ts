import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from 'src/users/users.module';
import { RefreshTokenModule } from '../refresh-token/refresh-token.module';
import { AccessRevocationModule } from 'src/access-revocation/access-revocation.module';

// This module
import { AdminUsersService } from './admin-users.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersRepository } from './admin-users.repository';
import { AdminAccessPolicy } from './policies/admin-access.policy';

// Use cases
import { GetAdminUsersUseCase } from './use-cases/get-admin-users.use-case';
import { GetAdminUserUseCase } from './use-cases/get-admin-user.use-case';
import { BlockUserUseCase } from './use-cases/block-user.use-case';
import { UnblockUserUseCase } from './use-cases/unblock-user.use-case';
import { ChangeUserRoleUseCase } from './use-cases/change-user-role.use-case';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    RefreshTokenModule,
    AccessRevocationModule,
  ],

  providers: [
    AdminUsersService, 
    AdminUsersRepository, 
    AdminAccessPolicy,
    GetAdminUsersUseCase,
    GetAdminUserUseCase,
    BlockUserUseCase,
    UnblockUserUseCase,
    ChangeUserRoleUseCase,
  ],

  exports: [AdminUsersService],

  controllers: [AdminUsersController],
})

export class AdminUsersModule {}