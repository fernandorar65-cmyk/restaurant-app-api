import type { DomainEvent } from '../../../common/domain/domain-event.js';

/**
 * A table is about to stop taking diners (deactivated or under maintenance).
 * Published before the change is saved: a context still using the table
 * (attention, with an active attention on it) vetoes it by throwing.
 */
export class DiningTableWithdrawn implements DomainEvent {
  static readonly NAME = 'organizations.dining-table-withdrawn';
  readonly name = DiningTableWithdrawn.NAME;
  readonly occurredAt = new Date();

  constructor(
    readonly diningTableId: string,
    readonly restaurantId: string,
  ) {}
}
