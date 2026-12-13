import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { RefreshTokenModule } from '../refresh-token/refresh-token.module';
import { AccessRevocationModule } from 'src/access-revocation/access-revocation.module';

// This module
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersRepository } from './admin-users.repository';
import { AdminAccessPolicy } from './policies/admin-access.policy';

// Use cases
import { GetAdminUsersUseCase } from './use-cases/get-admin-users.use-case';
import { GetAdminUserUseCase } from './use-cases/get-admin-user.use-case';
import { BlockUserUseCase } from './use-cases/block-user.use-case';
import { UnblockUserUseCase } from './use-cases/unblock-user.use-case';
import { ChangeUserRoleUseCase } from './use-cases/change-user-role.use-case';
import { RevokeUserSessionsUseCase } from './use-cases/revoke-user-sessions.use-case';

@Module({
  imports: [
    PrismaModule,
    RefreshTokenModule,
    AccessRevocationModule,
  ],

  providers: [
    AdminUsersRepository, 
    AdminAccessPolicy,
    GetAdminUsersUseCase,
    GetAdminUserUseCase,
    BlockUserUseCase,
    UnblockUserUseCase,
    ChangeUserRoleUseCase,
    RevokeUserSessionsUseCase,
  ],

  controllers: [AdminUsersController],
})

export class AdminUsersModule {}