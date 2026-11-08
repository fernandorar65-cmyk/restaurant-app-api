import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { EVENT_BUS } from '../../../common/application/ports/event-bus.port.js';
import type { EventBus } from '../../../common/application/ports/event-bus.port.js';
import { SupplyPurchased } from '../../../inventory/public-api.js';
import { ExpensesService } from '../../application/expenses/expenses.service.js';

/** A stock purchase registered "as an expense" becomes one, in its transaction. */
@Injectable()
export class SupplyPurchasedListener implements OnModuleInit {
  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    private readonly expenses: ExpensesService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe(SupplyPurchased, async (event, tx) => {
      if (!tx) {
        throw new Error(
          'SupplyPurchased must be published inside its transaction',
        );
      }
      await this.expenses.registerForPurchase(
        {
          restaurantId: event.restaurantId,
          categoryId: event.expense.categoryId,
          inventoryMovementId: event.movementId,
          description: event.description,
          amount: event.amount,
          paymentMethod: event.expense.paymentMethod,
          registeredByUserId: event.createdByUserId,
        },
        tx,
      );
    });
  }
}
