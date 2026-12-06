import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  Body,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import {
  Roles,
} from '../../common/decorators/roles.decorator';

import {
  SystemRole,
} from '../../common/enums/system-role.enum';

import {
  AccessTokenGuard,
} from '../../common/guards/access-token.guard';

import {
  RolesGuard,
} from '../../common/guards/roles.guard';

import {
  GetOrganizationCreationRequestsQueryDto,
} from './dto/get-organization-creation-requests-query.dto';

import {
  GetOrganizationCreationRequestsResponseDto,
} from './dto/get-organization-creation-requests-response.dto';

import {
  OrganizationCreationRequestsService,
} from './organization-creation-requests.service';

import {
  GetOrganizationCreationRequestResponseDto,
} from './dto/get-organization-creation-request-response.dto';

import {
  CurrentUser,
} from '../../common/decorators/current-user.decorator';

import type {
  AuthenticatedUser,
} from '../../common/types/authenticated-user.type';

import {
  TakeOrganizationCreationRequestInReviewResponseDto,
} from './dto/take-organization-creation-request-in-review-response.dto';

import {
  RejectOrganizationCreationRequestDto,
} from './dto/reject-organization-creation-request.dto';

import {
  RejectOrganizationCreationRequestResponseDto,
} from './dto/reject-organization-creation-request-response.dto';

@ApiTags('Moderation — Organization creation requests')
@ApiBearerAuth('access-token')
@Controller('admin/organization-creation-requests')
@UseGuards(
  AccessTokenGuard,
  RolesGuard,
)
@Roles(
  SystemRole.MODERATOR,
  SystemRole.ADMIN,
)
export class OrganizationCreationRequestsController {
  constructor(
    private readonly service:
      OrganizationCreationRequestsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Получение заявок на создание организаций',
  })
  getRequests(
    @Query()
    query:
      GetOrganizationCreationRequestsQueryDto,
  ): Promise<GetOrganizationCreationRequestsResponseDto> {
    return this.service
      .getRequests(query);
  }

  @Get(':requestId')
  @ApiOperation({
    summary:
      'Получение конкретной заявки на создание организации',
  })
  getRequest(
    @Param(
      'requestId',
      ParseUUIDPipe,
    )
    requestId: string,
  ): Promise<GetOrganizationCreationRequestResponseDto> {
    return this.service.getRequest(requestId);
  }

  @Post(':requestId/take-in-review')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Взятие заявки на создание организации в работу',
  })
  takeInReview(
    @CurrentUser()
    user:
      AuthenticatedUser,

    @Param(
      'requestId',
      ParseUUIDPipe,
    )
    requestId: string,
  ): Promise<TakeOrganizationCreationRequestInReviewResponseDto> {
    return this.service
      .takeInReview(
        user.sub,
        requestId,
      );
  }

  @Post(':requestId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Отклонение заявки на создание организации',
  })
  reject(
    @CurrentUser()
    user: AuthenticatedUser,

    @Param(
      'requestId',
      ParseUUIDPipe,
    )
    requestId: string,

    @Body()
    dto: RejectOrganizationCreationRequestDto,
  ): Promise<RejectOrganizationCreationRequestResponseDto> {
    return this.service.reject(
      user.sub,
      requestId,
      dto.reviewComment,
    );
  }
}