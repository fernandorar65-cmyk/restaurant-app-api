import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import {
  localDate,
  paginate,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { withoutUndefined } from '../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { InventoryMovement } from '../../../domain/entities/inventory-movement.entity.js';
import type { RestaurantMovementFilter } from '../../../domain/repositories/inventory-movement.repository.js';
import { InventoryMovementTypeOrmEntity } from '../typeorm/entities/inventory-movement-type.orm-entity.js';
import { InventoryMovementOrmEntity } from '../typeorm/entities/inventory-movement.orm-entity.js';
import { RestaurantSupplyOrmEntity } from '../typeorm/entities/restaurant-supply.orm-entity.js';
import { InventoryMovementMapper } from '../typeorm/mappers/inventory.mappers.js';
import { TypeOrmInventoryMovementRepository } from '../typeorm/repositories/typeorm-inventory-movement.repository.js';

/** TypeOrmInventoryMovementRepository on Azure Table: the restaurant listing without SQL. */
@Injectable()
export class TableInventoryMovementRepository extends TypeOrmInventoryMovementRepository {
  constructor(
    @InjectRepository(InventoryMovementOrmEntity)
    repository: Repository<InventoryMovementOrmEntity>,
    @InjectRepository(InventoryMovementTypeOrmEntity)
    types: Repository<InventoryMovementTypeOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository, types);
  }

  override async findByRestaurant(
    filter: RestaurantMovementFilter,
    page: PageRequest,
  ): Promise<Page<InventoryMovement>> {
    // INNER JOIN restaurant_supplies stock ON stock.restaurant_id (+ supply_id).
    const stock = await this.manager
      .getRepository(RestaurantSupplyOrmEntity)
      .find({
        where: withoutUndefined({
          restaurantId: filter.restaurantId,
          supplyId: filter.supplyId,
        }),
      });
    if (stock.length === 0) {
      return { items: [], total: 0, page: page.page, limit: page.limit };
    }
    const rows = (
      await this.manager.getRepository(InventoryMovementOrmEntity).find({
        where: {
          restaurantSupplyId: In(stock.map((row) => row.id)),
          movementType: filter.type ? { code: filter.type } : undefined,
        },
        relations: { movementType: true },
        order: { createdAt: 'DESC', sequence: 'DESC' },
      })
    ).filter((row) => {
      // (created_at AT TIME ZONE :timeZone)::date BETWEEN :from AND :to
      const businessDate = localDate(row.createdAt, filter.timeZone);
      return (
        (!filter.from || businessDate >= filter.from) &&
        (!filter.to || businessDate <= filter.to)
      );
    });
    const result = paginate(rows, page);
    return {
      ...result,
      items: result.items.map((row) => InventoryMovementMapper.toDomain(row)),
    };
  }
}
