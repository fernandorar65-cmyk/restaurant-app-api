import type { Page, PageRequest } from '../../../common/domain/pagination.js';
import { DailyClosure } from '../entities/daily-closure.entity.js';

export const DAILY_CLOSURE_REPOSITORY = Symbol('DAILY_CLOSURE_REPOSITORY');

export interface DailyClosureRepository {
  findById(id: string): Promise<DailyClosure | null>;
  /** The current (not superseded) closure of the date. */
  findByDate(restaurantId: string, businessDate: string): Promise<DailyClosure | null>;
  /** Current closures only, unless includeSuperseded. Newest date first. */
  findPage(
    filter: { restaurantId?: string; from?: string; to?: string; includeSuperseded?: boolean },
    page: PageRequest,
  ): Promise<Page<DailyClosure>>;
  /** Persists the closure together with its per-method totals. */
  insert(closure: DailyClosure): Promise<DailyClosure>;
  /** Marks `current` as superseded and inserts its replacement, atomically. */
  replace(current: DailyClosure, replacement: DailyClosure): Promise<DailyClosure>;
}
