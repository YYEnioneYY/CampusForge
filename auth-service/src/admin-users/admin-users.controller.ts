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

import {
  AdminUsersService,
} from './admin-users.service';

import { AdminGetUsersDto } from './dto/admin-get-users.dto';

@Controller()
export class AdminUsersController {
  constructor(
    private readonly adminUsersService: AdminUsersService,
  ) {}

  @MessagePattern(AUTH_PATTERNS.ADMIN_GET_USERS)
  getUsers(
    @Payload()
    dto: AdminGetUsersDto,
  ) {
    return this.adminUsersService.getUsers({
      actorUserId:
        dto.actorUserId,

      page:
        dto.page,

      limit:
        dto.limit,

      search:
        dto.search,

      status:
        dto.status,

      role:
        dto.role,
    });
  }
}