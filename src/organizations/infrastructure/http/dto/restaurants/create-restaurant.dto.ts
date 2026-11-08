import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateRestaurantDto {
  @ApiProperty({ example: '424590bf-8d98-41c3-8ab9-e50440292401' })
  @IsUUID()
  organizationId: string;

  @ApiProperty({ example: 'Sabores Miraflores', minLength: 2 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({
    example: 'MIRAFLORES',
    description: 'Único dentro de la organización. Se genera a partir del slug si no se envía',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({
    example: 'sabores-miraflores',
    description: 'Se genera a partir del nombre si no se envía',
  })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  slug?: string;

  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ type: String, example: 'Av. Larco 123, Miraflores' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @ApiPropertyOptional({ type: String, example: '+51 1 234 5678' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({ type: String, example: 'miraflores@sabores.pe' })
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional({ type: Number, example: -12.1211 })
  @IsOptional()
  @IsLatitude()
  latitude?: number | null;

  @ApiPropertyOptional({ type: Number, example: -77.0297 })
  @IsOptional()
  @IsLongitude()
  longitude?: number | null;

  @ApiPropertyOptional({ example: 'PEN', description: 'Por defecto, la de la organización' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currencyCode?: string;

  @ApiPropertyOptional({ example: 'America/Lima', description: 'Por defecto, la de la organización' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 20,
    default: 0,
    description: 'Pisos vacíos con los que arranca el plano ("Piso 1", "Piso 2"...)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  floorsCount?: number;
}
