import { Injectable } from '@nestjs/common';
import { PaymentLedgerService } from '../../../payments/public-api.js';
import type {
  BillPayment,
  PaymentLedgerPort,
} from '../../application/ports/payment-ledger.port.js';

/** In-process adapter over the payments context's public ledger service. */
@Injectable()
export class InternalPaymentLedgerAdapter implements PaymentLedgerPort {
  constructor(private readonly ledger: PaymentLedgerService) {}

  paidAmount(attentionId: string): Promise<number> {
    return this.ledger.paidAmount(attentionId);
  }

  itemsWithPayments(orderItemIds: string[]): Promise<string[]> {
    return this.ledger.itemsWithPayments(orderItemIds);
  }

  paymentsOf(attentionId: string): Promise<BillPayment[]> {
    return this.ledger.paymentsOf(attentionId);
  }

  paidByItem(
    attentionId: string,
  ): Promise<{ orderItemId: string; paid: number }[]> {
    return this.ledger.paidByItem(attentionId);
  }
}
