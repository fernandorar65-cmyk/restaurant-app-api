import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { ProductStatus } from '../../../../domain/enums/product-status.enum.js';
import { CreateProductDto } from './create-product.dto.js';

/** Categories and menus are managed through their own routes. */
export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['restaurantId', 'categoryIds', 'menu'] as const),
) {
  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}
