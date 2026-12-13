import {
  Controller,
} from '@nestjs/common';

import {
  MessagePattern,
  Payload,
} from '@nestjs/microservices';

import {
  AUTH_PATTERNS,
} from '../common/kafka/auth-patterns';

// Use cases
import { GetAdminUsersUseCase } from './use-cases/get-admin-users.use-case';
import { GetAdminUserUseCase } from './use-cases/get-admin-user.use-case';
import { BlockUserUseCase } from './use-cases/block-user.use-case';
import { UnblockUserUseCase } from './use-cases/unblock-user.use-case';
import { ChangeUserRoleUseCase } from './use-cases/change-user-role.use-case';
import { RevokeUserSessionsUseCase } from './use-cases/revoke-user-sessions.use-case';

// Dto
import { AdminGetUsersDto } from './dto/admin-get-users.dto';
import { AdminGetUserDto } from './dto/admin-get-user.dto';
import { AdminBlockUserDto } from './dto/admin-block-user.dto';
import { AdminUnblockUserDto } from './dto/admin-unblock-user.dto';
import { AdminChangeUserRoleDto } from './dto/admin-change-user-role.dto';
import { AdminRevokeUserSessionsDto } from './dto/admin-revoke-user-sessions.dto';

@Controller()
export class AdminUsersController {
  constructor(
    private readonly getAdminUsersUseCase: GetAdminUsersUseCase,
    private readonly getAdminUserUseCase: GetAdminUserUseCase,
    private readonly blockUserUseCase: BlockUserUseCase,
    private readonly unblockUserUseCase: UnblockUserUseCase,
    private readonly changeUserRoleUseCase: ChangeUserRoleUseCase,
    private readonly revokeUserSessionsUseCase: RevokeUserSessionsUseCase,
  ) {}

  @MessagePattern(AUTH_PATTERNS.ADMIN_GET_USERS)
  getUsers(
    @Payload()
    dto: AdminGetUsersDto,
  ) {
    return this.getAdminUsersUseCase.execute(dto);
  }

  @MessagePattern(AUTH_PATTERNS.ADMIN_GET_USER)
  getUser(
    @Payload()
    dto: AdminGetUserDto,
  ) {
    return this.getAdminUserUseCase.execute(dto);
  }

  @MessagePattern(AUTH_PATTERNS.ADMIN_BLOCK_USER)
  blockUser(
    @Payload()
    dto: AdminBlockUserDto,
  ) {
    return this.blockUserUseCase.execute(dto);
  }

  @MessagePattern(AUTH_PATTERNS.ADMIN_UNBLOCK_USER)
  unblockUser(
    @Payload()
    dto: AdminUnblockUserDto,
  ) {
    return this.unblockUserUseCase.execute(dto);
  }

  @MessagePattern(AUTH_PATTERNS.ADMIN_CHANGE_USER_ROLE)
  changeUserRole(
    @Payload()
    dto: AdminChangeUserRoleDto,
  ) {
    return this.changeUserRoleUseCase.execute(dto);
  }

  @MessagePattern(AUTH_PATTERNS.ADMIN_REVOKE_USER_SESSIONS)
  revokeUserSessions(
    @Payload()
    dto: AdminRevokeUserSessionsDto,
  ) {
    return this.revokeUserSessionsUseCase.execute(dto);
  }
}