import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Product } from '../../../../domain/entities/product.entity.js';
import { ProductStatus } from '../../../../domain/enums/product-status.enum.js';

export class ProductResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  restaurantId: string;

  @ApiProperty({ example: 'CEV-01' })
  code: string;

  @ApiProperty({ example: 'Ceviche clásico' })
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  imageUrl: string | null;

  @ApiProperty({ example: 32.5 })
  price: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  preparationMinutes: number | null;

  @ApiProperty({ type: [String], example: ['picante'] })
  tags: string[];

  @ApiPropertyOptional({ type: String, nullable: true, example: '300 g' })
  portion: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  presentation: string | null;

  @ApiProperty()
  isAvailable: boolean;

  @ApiProperty()
  isTakeawayAllowed: boolean;

  @ApiProperty()
  isDeliveryAllowed: boolean;

  @ApiProperty({ enum: ProductStatus })
  status: ProductStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromDomain(product: Product): ProductResponseDto {
    const dto = new ProductResponseDto();
    dto.id = product.id;
    dto.restaurantId = product.restaurantId;
    dto.code = product.code;
    dto.name = product.name;
    dto.description = product.description;
    dto.imageUrl = product.imageUrl;
    dto.price = product.price;
    dto.preparationMinutes = product.preparationMinutes;
    dto.tags = product.tags;
    dto.portion = product.portion;
    dto.presentation = product.presentation;
    dto.isAvailable = product.isAvailable;
    dto.isTakeawayAllowed = product.isTakeawayAllowed;
    dto.isDeliveryAllowed = product.isDeliveryAllowed;
    dto.status = product.status;
    dto.createdAt = product.createdAt;
    dto.updatedAt = product.updatedAt;
    return dto;
  }
}
