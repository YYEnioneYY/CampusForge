import {
  Injectable,
} from '@nestjs/common';

import {
  firstValueFrom,
} from 'rxjs';

import {
  OrganizationCreationRequestStatus,
} from '../../common/enums/organization-creation-request-status.enum';

import {
  OrganizationKafkaService,
} from '../../kafka/organization-kafka.service';

import {
  ORGANIZATION_CREATION_REQUEST_PATTERNS,
} from '../../kafka/patterns/organization-creation-request-patterns';

import {
  GetOrganizationCreationRequestsQueryDto,
} from './dto/get-organization-creation-requests-query.dto';

import {
  GetOrganizationCreationRequestsResponseDto,
} from './dto/get-organization-creation-requests-response.dto';

import type {
  GetOrganizationCreationRequestsKafkaResponse,
  GetOrganizationCreationRequestsPayload,
} from './types/get-organization-creation-requests.types';

import {
  GetOrganizationCreationRequestResponseDto,
} from './dto/get-organization-creation-request-response.dto';

import type {
  GetOrganizationCreationRequestKafkaResponse,
  GetOrganizationCreationRequestPayload,
} from './types/get-organization-creation-request.types';

import { TakeOrganizationCreationRequestInReviewKafkaResponse } from './types/take-organization-creation-request-in-review.types';
import { TakeOrganizationCreationRequestInReviewPayload } from './types/take-organization-creation-request-in-review.types';
import { TakeOrganizationCreationRequestInReviewResponseDto } from './dto/take-organization-creation-request-in-review-response.dto';

import type {
  RejectOrganizationCreationRequestKafkaResponse,
  RejectOrganizationCreationRequestPayload,
} from './types/reject-organization-creation-request.types';

import {
  RejectOrganizationCreationRequestResponseDto,
} from './dto/reject-organization-creation-request-response.dto';

@Injectable()
export class OrganizationCreationRequestsService {
  constructor(
    private readonly organizationKafkaService:
      OrganizationKafkaService,
  ) {}

  async getRequests(
    query:
      GetOrganizationCreationRequestsQueryDto,
  ): Promise<GetOrganizationCreationRequestsResponseDto> {
    const payload:
      GetOrganizationCreationRequestsPayload = {
        page:
          query.page ?? 1,

        limit:
          query.limit ?? 20,

        status:
          query.status ??
          OrganizationCreationRequestStatus.SUBMITTED,
      };

    return firstValueFrom(
      this.organizationKafkaService.send<
        GetOrganizationCreationRequestsKafkaResponse,
        GetOrganizationCreationRequestsPayload
      >(
        ORGANIZATION_CREATION_REQUEST_PATTERNS
          .GET_MODERATION_LIST,

        payload,
      ),
    );
  }

  async getRequest(
    requestId: string,
  ): Promise<GetOrganizationCreationRequestResponseDto> {
    const payload:
      GetOrganizationCreationRequestPayload = {
        requestId,
      };
    
    return firstValueFrom(
      this.organizationKafkaService.send<
        GetOrganizationCreationRequestKafkaResponse,
        GetOrganizationCreationRequestPayload
      >(
        ORGANIZATION_CREATION_REQUEST_PATTERNS
          .GET_MODERATION_BY_ID,
      
        payload,
      ),
    );
  }

  async takeInReview(
    moderatorUserId: string,
    requestId: string,
  ): Promise<TakeOrganizationCreationRequestInReviewResponseDto> {
    const payload:
      TakeOrganizationCreationRequestInReviewPayload = {
        requestId,
        moderatorUserId,
      };

    return firstValueFrom(
      this.organizationKafkaService.send<
        TakeOrganizationCreationRequestInReviewKafkaResponse,
        TakeOrganizationCreationRequestInReviewPayload
      >(
        ORGANIZATION_CREATION_REQUEST_PATTERNS
          .TAKE_IN_REVIEW,

        payload,
      ),
    );
  }

  async reject(
    moderatorUserId: string,
    requestId: string,
    reviewComment: string,
  ): Promise<RejectOrganizationCreationRequestResponseDto> {
    const payload:
      RejectOrganizationCreationRequestPayload = {
        requestId,
        moderatorUserId,
        reviewComment,
      };
    
    return firstValueFrom(
      this.organizationKafkaService.send<
        RejectOrganizationCreationRequestKafkaResponse,
        RejectOrganizationCreationRequestPayload
      >(
        ORGANIZATION_CREATION_REQUEST_PATTERNS
          .REJECT,
      
        payload,
      ),
    );
  }
}