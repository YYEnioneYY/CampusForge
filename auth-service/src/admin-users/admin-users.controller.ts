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

// Dto
import { AdminGetUsersDto } from './dto/admin-get-users.dto';

@Controller()
export class AdminUsersController {
  constructor(
    private readonly getAdminUsersUseCase: GetAdminUsersUseCase,
  ) {}

  @MessagePattern(AUTH_PATTERNS.ADMIN_GET_USERS)
  getUsers(
    @Payload()
    dto: AdminGetUsersDto,
  ) {
    return this.getAdminUsersUseCase.execute(dto);
  }
}