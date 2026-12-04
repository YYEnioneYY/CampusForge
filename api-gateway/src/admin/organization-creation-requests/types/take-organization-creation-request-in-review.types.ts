import type {
  GetOrganizationCreationRequestKafkaResponse,
} from './get-organization-creation-request.types';

export type TakeOrganizationCreationRequestInReviewPayload = {
  requestId: string;
  moderatorUserId: string;
};

export type TakeOrganizationCreationRequestInReviewKafkaResponse =
  GetOrganizationCreationRequestKafkaResponse;