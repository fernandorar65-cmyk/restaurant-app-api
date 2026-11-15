import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { Product } from '../../../domain/entities/product.entity.js';
import { ProductCategoryOrmEntity } from '../typeorm/entities/product-category.orm-entity.js';
import { ProductOrmEntity } from '../typeorm/entities/product.orm-entity.js';
import { TypeOrmProductRepository } from '../typeorm/repositories/typeorm-product.repository.js';

/**
 * TypeOrmProductRepository on Azure Table: the category filter (a subquery
 * on product_categories) is resolved by reading that table first.
 */
@Injectable()
export class TableProductRepository extends TypeOrmProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity)
    repository: Repository<ProductOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  override async findPage(
    filter: { restaurantId?: string; categoryId?: string },
    page: PageRequest,
  ): Promise<Page<Product>> {
    // id IN (SELECT product_id FROM product_categories WHERE category_id = ?)
    const productIds = filter.categoryId
      ? (
          await this.manager
            .getRepository(ProductCategoryOrmEntity)
            .find({ where: { categoryId: filter.categoryId } })
        ).map((link) => link.productId)
      : undefined;
    return this.findPageBy(
      {
        where: {
          restaurantId: filter.restaurantId,
          id: productIds ? In(productIds) : undefined,
        },
        order: { name: 'ASC' },
      },
      page,
    );
  }
}
