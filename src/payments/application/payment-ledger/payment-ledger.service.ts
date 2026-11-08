import { Inject, Injectable } from '@nestjs/common';
import { PAYMENT_LEDGER_REPOSITORY } from '../../domain/repositories/payment-ledger.repository.js';
import type {
  DatedMethodTotals,
  MethodTotals,
  PaymentSummary,
  PaymentLedgerRepository,
} from '../../domain/repositories/payment-ledger.repository.js';

/**
 * Public read API of the payments context: other contexts (attention,
 * finance) ask here instead of reading payment tables themselves.
 */
@Injectable()
export class PaymentLedgerService {
  constructor(
    @Inject(PAYMENT_LEDGER_REPOSITORY)
    private readonly ledgerRepository: PaymentLedgerRepository,
  ) {}

  paidAmount(attentionId: string): Promise<number> {
    return this.ledgerRepository.paidAmount(attentionId);
  }

  itemsWithPayments(orderItemIds: string[]): Promise<string[]> {
    return this.ledgerRepository.itemsWithPayments(orderItemIds);
  }

  dailyTotals(
    restaurantId: string,
    businessDate: string,
    timeZone: string,
  ): Promise<MethodTotals[]> {
    return this.ledgerRepository.dailyTotals(restaurantId, businessDate, timeZone);
  }

  totalsByDate(
    restaurantId: string,
    from: string,
    to: string,
    timeZone: string,
  ): Promise<DatedMethodTotals[]> {
    return this.ledgerRepository.totalsByDate(restaurantId, from, to, timeZone);
  }

  paymentsOf(attentionId: string): Promise<PaymentSummary[]> {
    return this.ledgerRepository.paymentsOf(attentionId);
  }

  paidByItem(attentionId: string): Promise<{ orderItemId: string; paid: number }[]> {
    return this.ledgerRepository.paidByItem(attentionId);
  }
}
