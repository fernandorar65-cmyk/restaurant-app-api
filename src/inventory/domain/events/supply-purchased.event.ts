import type { DomainEvent } from '../../../common/domain/domain-event.js';
import type { PaymentMethod } from '../../../common/domain/payment-method.enum.js';

/**
 * A purchase was recorded and the user asked to register what it cost as an
 * expense. Published inside the movement's transaction, so the expense
 * (finance) is saved or rolled back together with the stock.
 */
export class SupplyPurchased implements DomainEvent {
  static readonly NAME = 'inventory.supply-purchased';
  readonly name = SupplyPurchased.NAME;
  readonly occurredAt = new Date();

  constructor(
    readonly restaurantId: string,
    readonly movementId: string,
    /** quantity × unit cost. */
    readonly amount: number,
    readonly description: string,
    readonly createdByUserId: string | null,
    readonly expense: {
      categoryId: string;
      paymentMethod: PaymentMethod | null;
    },
  ) {}
}
