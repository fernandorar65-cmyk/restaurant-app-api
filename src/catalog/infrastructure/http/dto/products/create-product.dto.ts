import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ProductMenuPlacementDto {
  @ApiProperty({ description: 'Menú de la misma sede' })
  @IsUUID()
  menuId: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Sección activa de ese menú; sin ella, el producto queda sin sección',
  })
  @IsOptional()
  @IsUUID()
  menuSectionId?: string | null;

  @ApiPropertyOptional({ default: 0, description: 'Orden dentro de su sección (menor primero)' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class CreateProductDto {
  @ApiProperty({ example: '424590bf-8d98-41c3-8ab9-e50440292401' })
  @IsUUID()
  restaurantId: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Categorías de la organización de la sede (puede tener varias o ninguna)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  categoryIds?: string[];

  @ApiProperty({ example: 'CEV-01', description: 'Único dentro del restaurante' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @ApiProperty({ example: 'Ceviche clásico' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ type: String, example: 'Pescado fresco marinado en limón' })
  @IsOptional()
  @IsString()
  @MaxLength(800)
  description?: string | null;

  @ApiPropertyOptional({ type: String, example: 'https://cdn.example.com/ceviche.jpg' })
  @IsOptional()
  @IsUrl()
  @MaxLength(1000)
  imageUrl?: string | null;

  @ApiProperty({ example: 32.5, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ApiPropertyOptional({ type: Number, example: 15 })
  @IsOptional()
  @IsInt()
  @Min(0)
  preparationMinutes?: number | null;

  @ApiPropertyOptional({
    description: 'false = agotado hoy (sigue en la carta, no se puede pedir)', default: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    description: 'Se puede pedir para recojo', default: true })
  @IsOptional()
  @IsBoolean()
  isTakeawayAllowed?: boolean;

  @ApiPropertyOptional({
    description: 'Se puede pedir por delivery', default: true })
  @IsOptional()
  @IsBoolean()
  isDeliveryAllowed?: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['picante', 'bandera'],
    description: 'Etiquetas libres para buscar y filtrar (hasta 20; se ignoran repetidas)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ type: String, nullable: true, example: '300 g' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  portion?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'En plato hondo, con arroz aparte',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  presentation?: string | null;

  @ApiPropertyOptional({
    type: ProductMenuPlacementDto,
    description: 'Lo agrega a un menú en la misma transacción (crear y publicar en una llamada)',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProductMenuPlacementDto)
  menu?: ProductMenuPlacementDto;
}
