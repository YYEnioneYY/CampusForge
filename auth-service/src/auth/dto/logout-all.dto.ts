import {
  IsBoolean,
  IsString,
  ValidateIf,
} from 'class-validator';

export class LogoutAllDto {
  @IsString()
  refreshToken!: string;

  @ValidateIf(
    (_, value) => value !== undefined,
  )
  @IsBoolean()
  exceptCurrent?: boolean;
}