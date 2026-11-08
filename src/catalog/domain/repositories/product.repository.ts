import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { Product } from '../entities/product.entity.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  findByIds(ids: string[]): Promise<Product[]>;
  findByCode(restaurantId: string, code: string): Promise<Product | null>;
  findPage(
    filter: {
    restaurantId?: string;
    categoryId?: string;
  },
    page: PageRequest,
  ): Promise<Page<Product>>;
  save(product: Product, tx?: TransactionContext): Promise<Product>;
  delete(id: string): Promise<boolean>;
}
