import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';
import { Supply } from '../entities/supply.entity.js';

export const SUPPLY_REPOSITORY = Symbol('SUPPLY_REPOSITORY');

export interface SupplyRepository {
  findById(id: string): Promise<Supply | null>;
  findByIds(ids: string[]): Promise<Supply[]>;
  findByCode(organizationId: string, code: string): Promise<Supply | null>;
  findPage(
    filter: { organizationId?: string; categoryId?: string; isActive?: boolean },
    page: PageRequest,
  ): Promise<Page<Supply>>;
  save(supply: Supply, tx?: TransactionContext): Promise<Supply>;
}
