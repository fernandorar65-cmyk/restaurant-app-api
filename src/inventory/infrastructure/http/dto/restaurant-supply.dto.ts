import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type {
  MovementResult,
  RestaurantSupplyView,
} from '../../../application/restaurant-supplies/restaurant-supplies.service.js';
import { InventoryMovement } from '../../../domain/entities/inventory-movement.entity.js';
import {
  MANUAL_MOVEMENT_TYPES,
  MovementTypeCode,
} from '../../../domain/enums/movement-type-code.enum.js';
import { CreateSupplyDto } from './supply.dto.js';
import { PaymentMethod } from '../../../../common/domain/payment-method.enum.js';
import type { ManualMovementType } from '../../../domain/enums/movement-type-code.enum.js';

/** A new master supply created while enabling it (its organization is the restaurant's). */
export class NewSupplyDto extends OmitType(CreateSupplyDto, ['organizationId'] as const) {}

export class EnableRestaurantSupplyDto {
  @ApiProperty({ description: 'Sede donde se habilita el insumo' })
  @IsUUID()
  restaurantId: string;

  @ApiPropertyOptional({
    description: 'Insumo maestro existente de la misma organización (o supply para crear uno)',
  })
  @IsOptional()
  @IsUUID()
  supplyId?: string;

  @ApiPropertyOptional({
    type: NewSupplyDto,
    description: 'Insumo maestro nuevo: se crea en la organización y se habilita aquí en la misma transacción',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NewSupplyDto)
  supply?: NewSupplyDto;

  @ApiPropertyOptional({ example: 5, default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minimumQuantity?: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Distribuidora Lima',
    description: 'Proveedor habitual en esta sede',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplier?: string | null;
}

export class ConfigureRestaurantSupplyDto {
  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minimumQuantity?: number;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Proveedor habitual; null lo quita' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplier?: string | null;

  @ApiPropertyOptional({ description: 'false = desactivar en la sede, true = reactivar' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class MovementAuthorDto {
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiPropertyOptional({ type: String, description: 'Repetir la misma clave devuelve el mismo movimiento' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  idempotencyKey?: string | null;
}

export class PurchaseExpenseDto {
  @ApiProperty({ description: 'Categoría de gasto de la organización (activa)' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ enum: PaymentMethod, nullable: true })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod | null;
}

export class RegisterMovementDto extends MovementAuthorDto {
  @ApiProperty({ enum: MANUAL_MOVEMENT_TYPES })
  @IsIn(MANUAL_MOVEMENT_TYPES)
  type: ManualMovementType;

  @ApiProperty({ example: 10, description: 'Siempre positiva; el tipo define si suma o resta' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity: number;

  @ApiPropertyOptional({ type: Number, example: 4.5, description: 'Solo en compras: recalcula el costo promedio' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  unitCost?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Mercado Mayorista',
    description: 'Solo en compras: pasa a ser el proveedor habitual del insumo en la sede',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplier?: string | null;

  @ApiPropertyOptional({
    type: () => PurchaseExpenseDto,
    description:
      'Solo en compras con unitCost: registra el costo (cantidad × costo unitario) como gasto de la sede, con fecha de hoy y ligado al movimiento, en la misma transacción',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PurchaseExpenseDto)
  registerExpense?: PurchaseExpenseDto;
}

export class CountDto extends MovementAuthorDto {
  @ApiProperty({ example: 18, description: 'Cantidad realmente encontrada' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  countedQuantity: number;
}

export class ReverseMovementDto {
  @ApiProperty({ example: 'Compra registrada dos veces' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  notes: string;

  @ApiPropertyOptional({
    description: 'Repetirla devuelve la misma reversión (200) en vez de crear otra', type: String })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  idempotencyKey?: string | null;
}

export class SupplySummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'ARROZ' })
  code: string;

  @ApiProperty({ example: 'Arroz' })
  name: string;

  @ApiProperty({ example: 'KG' })
  unitCode: string;
}

export class RestaurantSupplyResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  restaurantId: string;

  @ApiProperty({ type: SupplySummaryDto })
  supply: SupplySummaryDto;

  @ApiProperty()
  currentQuantity: number;

  @ApiProperty()
  minimumQuantity: number;

  @ApiProperty()
  averageUnitCost: number;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Proveedor habitual en la sede' })
  supplier: string | null;

  @ApiProperty({ description: 'Alerta: el saldo llegó o bajó del mínimo' })
  lowStock: boolean;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromView({ restaurantSupply, supply }: RestaurantSupplyView): RestaurantSupplyResponseDto {
    const dto = new RestaurantSupplyResponseDto();
    dto.id = restaurantSupply.id;
    dto.restaurantId = restaurantSupply.restaurantId;
    dto.supply = { id: supply.id, code: supply.code, name: supply.name, unitCode: supply.unitCode };
    dto.currentQuantity = restaurantSupply.currentQuantity;
    dto.minimumQuantity = restaurantSupply.minimumQuantity;
    dto.averageUnitCost = restaurantSupply.averageUnitCost;
    dto.supplier = restaurantSupply.supplier;
    dto.lowStock = restaurantSupply.isLowStock;
    dto.isActive = restaurantSupply.isActive;
    dto.createdAt = restaurantSupply.createdAt;
    dto.updatedAt = restaurantSupply.updatedAt;
    return dto;
  }
}

export class InventoryMovementResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  restaurantSupplyId: string;

  @ApiProperty({ enum: MovementTypeCode })
  type: MovementTypeCode;

  @ApiProperty({ description: 'Positivo = entrada, negativo = salida' })
  quantityDelta: number;

  @ApiProperty()
  previousQuantity: number;

  @ApiProperty()
  resultingQuantity: number;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Solo en conteos' })
  countedQuantity: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  unitCost: number | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  originModule: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  originId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  idempotencyKey: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  createdByUserId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  reversalOfMovementId: string | null;

  @ApiProperty()
  createdAt: Date;

  static fromDomain(movement: InventoryMovement): InventoryMovementResponseDto {
    const dto = new InventoryMovementResponseDto();
    dto.id = movement.id;
    dto.restaurantSupplyId = movement.restaurantSupplyId;
    dto.type = movement.type;
    dto.quantityDelta = movement.quantityDelta;
    dto.previousQuantity = movement.previousQuantity;
    dto.resultingQuantity = movement.resultingQuantity;
    dto.countedQuantity = movement.countedQuantity;
    dto.unitCost = movement.unitCost;
    dto.notes = movement.notes;
    dto.originModule = movement.originModule;
    dto.originId = movement.originId;
    dto.idempotencyKey = movement.idempotencyKey;
    dto.createdByUserId = movement.createdByUserId;
    dto.reversalOfMovementId = movement.reversalOfMovementId;
    dto.createdAt = movement.createdAt;
    return dto;
  }
}

export class MovementResultResponseDto {
  @ApiProperty({ type: RestaurantSupplyResponseDto })
  restaurantSupply: RestaurantSupplyResponseDto;

  @ApiPropertyOptional({
    type: InventoryMovementResponseDto,
    nullable: true,
    description: 'null si el conteo coincidió con el saldo registrado',
  })
  movement: InventoryMovementResponseDto | null;

  static from(result: MovementResult): MovementResultResponseDto {
    const dto = new MovementResultResponseDto();
    dto.restaurantSupply = RestaurantSupplyResponseDto.fromView(result.view);
    dto.movement = result.movement ? InventoryMovementResponseDto.fromDomain(result.movement) : null;
    return dto;
  }
}
