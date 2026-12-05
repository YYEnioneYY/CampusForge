import {
  Transform,
} from 'class-transformer';

import {
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RejectOrganizationCreationRequestDto {
  @IsUUID()
  requestId!: string;

  @IsUUID()
  moderatorUserId!: string;

  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reviewComment!: string;
}