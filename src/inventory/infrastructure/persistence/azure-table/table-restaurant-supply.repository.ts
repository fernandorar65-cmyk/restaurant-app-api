import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import { paginate } from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { withoutUndefined } from '../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { RestaurantSupply } from '../../../domain/entities/restaurant-supply.entity.js';
import type { RestaurantSupplyFilter } from '../../../domain/repositories/restaurant-supply.repository.js';
import { RestaurantSupplyOrmEntity } from '../typeorm/entities/restaurant-supply.orm-entity.js';
import { TypeOrmRestaurantSupplyRepository } from '../typeorm/repositories/typeorm-restaurant-supply.repository.js';

/** TypeOrmRestaurantSupplyRepository on Azure Table: the filtered listing without SQL. */
@Injectable()
export class TableRestaurantSupplyRepository extends TypeOrmRestaurantSupplyRepository {
  constructor(
    @InjectRepository(RestaurantSupplyOrmEntity)
    repository: Repository<RestaurantSupplyOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  override async findPage(
    filter: RestaurantSupplyFilter,
    page: PageRequest,
  ): Promise<Page<RestaurantSupply>> {
    const rows = (
      await this.manager.getRepository(RestaurantSupplyOrmEntity).find({
        where: withoutUndefined({
          restaurantId: filter.restaurantId,
          supplyId: filter.supplyId,
          isActive: filter.isActive,
        }),
        order: { createdAt: 'ASC' },
      })
    ).filter(
      // minimum_quantity > 0 AND current_quantity <= minimum_quantity (or NOT).
      (row) =>
        filter.lowStock === undefined ||
        (row.minimumQuantity > 0 &&
          row.currentQuantity <= row.minimumQuantity) === filter.lowStock,
    );
    const result = paginate(rows, page);
    return { ...result, items: result.items.map((row) => this.toDomain(row)) };
  }
}
