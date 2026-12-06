import type {
  GetOrganizationCreationRequestKafkaResponse,
} from './get-organization-creation-request.types';

export type RejectOrganizationCreationRequestPayload = {
  requestId: string;
  moderatorUserId: string;
  reviewComment: string;
};

export type RejectOrganizationCreationRequestKafkaResponse =
  GetOrganizationCreationRequestKafkaResponse;