import {
  OrganizationCreationRequestResponseDto,
} from '../../../organization-creation-requests/dto/organization-creation-request-response.dto';

export class ModerationOrganizationCreationRequestDetailsDto
  extends OrganizationCreationRequestResponseDto
{
  applicantUserId!: string;

  reviewedByUserId!: string | null;

  reviewStartedAt!: string | null;
}