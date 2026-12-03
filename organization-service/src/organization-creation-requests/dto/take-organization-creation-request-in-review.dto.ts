import {
  IsUUID,
} from 'class-validator';

export class TakeOrganizationCreationRequestInReviewDto {
  @IsUUID()
  requestId!: string;

  @IsUUID()
  moderatorUserId!: string;
}