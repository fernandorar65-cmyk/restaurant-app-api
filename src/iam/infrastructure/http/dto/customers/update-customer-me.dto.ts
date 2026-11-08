import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { UpdateMeDto } from '../auth/update-me.dto.js';

export class UpdateCustomerMeDto extends UpdateMeDto {
  @ApiPropertyOptional({ type: String, example: 'Vegetariana, sin maní' })
  @IsOptional()
  @IsString()
  dietaryPreferences?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Maní, mariscos',
    description: 'Alergias del comensal (texto libre). null las borra',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allergies?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    example: '1994-05-21',
    description: 'Fecha de nacimiento (YYYY-MM-DD), no futura',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  birthDate?: string | null;

  @ApiPropertyOptional({ description: 'Acepta recibir promociones' })
  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;
}
