import type {
  OrganizationCreationRequestKafkaItem,
} from '../../../organization-creation-requests/types/organization-creation-request.types';

export type GetOrganizationCreationRequestPayload = {
  requestId: string;
};

export type ModerationOrganizationCreationRequestKafkaItem =
  OrganizationCreationRequestKafkaItem & {
    applicantUserId: string;
    reviewedByUserId: string | null;
    reviewStartedAt: string | null;
  };

export type GetOrganizationCreationRequestKafkaResponse = {
  request:
    ModerationOrganizationCreationRequestKafkaItem;
};