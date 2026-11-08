import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { DiningTable } from '../entities/dining-table.entity.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export const DINING_TABLE_REPOSITORY = Symbol('DINING_TABLE_REPOSITORY');

export interface DiningTableRepository {
  findById(id: string): Promise<DiningTable | null>;
  findByCode(restaurantId: string, code: string): Promise<DiningTable | null>;
  findByQrTokenHash(tokenHash: string): Promise<DiningTable | null>;
  findPage(
    filter: {
    restaurantId?: string;
    floorId?: string;
  },
    page: PageRequest,
  ): Promise<Page<DiningTable>>;
  /** Every table of the restaurant, whatever its status, by code. */
  findByRestaurant(restaurantId: string): Promise<DiningTable[]>;
  save(diningTable: DiningTable, tx?: TransactionContext): Promise<DiningTable>;
  /** Tables of a floor, whatever their status. */
  findByFloor(floorId: string): Promise<DiningTable[]>;
  delete(id: string): Promise<boolean>;
}
