import {
  Controller,
} from '@nestjs/common';

import {
  MessagePattern,
  Payload,
} from '@nestjs/microservices';

import {
  ORGANIZATION_CREATION_REQUEST_PATTERNS,
} from '../kafka/patterns/organization-creation-request-patterns';

import {
  CreateOrganizationCreationRequestDto,
} from './dto/create-organization-creation-request.dto';

import {
  OrganizationCreationRequestsService,
} from './organization-creation-requests.service';

import type {
  CreateOrganizationCreationRequestResponse,
} from './types/create-organization-creation-request-response.type';

import {
  GetMyOrganizationCreationRequestsDto,
} from './dto/get-my-organization-creation-requests.dto';

import type {
  GetMyOrganizationCreationRequestsResponse,
} from './types/get-my-organization-creation-requests-response.type';

import {
  UpdateOrganizationCreationRequestDto,
} from './dto/update-organization-creation-request.dto';

import type {
  UpdateOrganizationCreationRequestResponse,
} from './types/update-organization-creation-request-response.type';

import { SubmitOrganizationCreationRequestDto } from './dto/submit-organization-creation-request.dto';
import { SubmitOrganizationCreationRequestResponse } from './types/submit-organization-creation-request-response.type';

import { DeleteOrganizationCreationRequestDraftDto } from './dto/delete-organization-creation-request-draft.dto';
import { DeleteOrganizationCreationRequestDraftResponse } from './types/delete-organization-creation-request-draft-response.type';

import {
  CancelOrganizationCreationRequestDto,
} from './dto/cancel-organization-creation-request.dto';

import type {
  CancelOrganizationCreationRequestResponse,
} from './types/cancel-organization-creation-request-response.type';

import {
  GetModerationOrganizationCreationRequestsDto,
} from './dto/get-moderation-organization-creation-requests.dto';

import type {
  GetModerationOrganizationCreationRequestsResponse,
} from './types/get-moderation-organization-creation-requests-response.type';

import {
  GetModerationOrganizationCreationRequestDto,
} from './dto/get-moderation-organization-creation-request.dto';

import type {
  GetModerationOrganizationCreationRequestResponse,
} from './types/get-moderation-organization-creation-request-response.type';

import { TakeOrganizationCreationRequestInReviewDto } from './dto/take-organization-creation-request-in-review.dto';
import type { TakeOrganizationCreationRequestInReviewResponse } from './types/take-organization-creation-request-in-review-response.type';

import {
  RejectOrganizationCreationRequestDto,
} from './dto/reject-organization-creation-request.dto';

import type {
  RejectOrganizationCreationRequestResponse,
} from './types/reject-organization-creation-request-response.type';

@Controller()
export class OrganizationCreationRequestsController {
  constructor(
    private readonly service:
      OrganizationCreationRequestsService,
  ) {}

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.CREATE_DRAFT)
  createDraft(
    @Payload()
    dto:
      CreateOrganizationCreationRequestDto,
  ): Promise<CreateOrganizationCreationRequestResponse> {
    return this.service
      .createDraft(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MY)
  getMy(
    @Payload()
    dto:
      GetMyOrganizationCreationRequestsDto,
  ): Promise<GetMyOrganizationCreationRequestsResponse> {
    return this.service.getMy(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.UPDATE_DRAFT)
  updateDraft(
    @Payload()
    dto:
      UpdateOrganizationCreationRequestDto,
  ): Promise<UpdateOrganizationCreationRequestResponse> {
    return this.service.updateDraft(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.SUBMIT)
  submit(
    @Payload()
    dto:
      SubmitOrganizationCreationRequestDto,
  ): Promise<SubmitOrganizationCreationRequestResponse> {
    return this.service.submit(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.DELETE_DRAFT)
  deleteDraft(
    @Payload()
    dto: DeleteOrganizationCreationRequestDraftDto,
  ): Promise<DeleteOrganizationCreationRequestDraftResponse> {
    return this.service.deleteDraft(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.CANCEL)
  cancel(
    @Payload()
    dto:
      CancelOrganizationCreationRequestDto,
  ): Promise<CancelOrganizationCreationRequestResponse> {
    return this.service.cancel(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MODERATION_LIST)
  getModerationList(
    @Payload()
    dto: GetModerationOrganizationCreationRequestsDto,
  ): Promise<GetModerationOrganizationCreationRequestsResponse> {
    return this.service.getModerationList(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MODERATION_BY_ID)
  getModerationById(
    @Payload()
    dto:
      GetModerationOrganizationCreationRequestDto,
  ): Promise<GetModerationOrganizationCreationRequestResponse> {
    return this.service.getModerationById(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.TAKE_IN_REVIEW)
  takeInReview(
    @Payload()
    dto: TakeOrganizationCreationRequestInReviewDto,
  ): Promise<TakeOrganizationCreationRequestInReviewResponse> {
    return this.service.takeInReview(dto);
  }

  @MessagePattern(ORGANIZATION_CREATION_REQUEST_PATTERNS.REJECT)
  reject(
    @Payload()
    dto: RejectOrganizationCreationRequestDto,
  ): Promise<RejectOrganizationCreationRequestResponse> {
    return this.service.reject(dto);
  }
}