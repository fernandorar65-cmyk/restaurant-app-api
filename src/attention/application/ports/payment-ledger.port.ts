export const PAYMENT_LEDGER = Symbol('PAYMENT_LEDGER');

/**
 * What attention needs to know about payments: the amount effectively paid
 * for an attention (confirmed payments minus confirmed refunds) and which
 * products are already covered by a payment.
 */
/** A payment as the bill shows it. */
export interface BillPayment {
  id: string;
  paymentMethod: string;
  amount: number;
  status: string;
  paidAt: Date | null;
  createdAt: Date;
}

export interface PaymentLedgerPort {
  paidAmount(attentionId: string): Promise<number>;
  /** Items covered by confirmed or in-flight payments. */
  itemsWithPayments(orderItemIds: string[]): Promise<string[]>;
  /** Every payment of the attention, any status, oldest first. */
  paymentsOf(attentionId: string): Promise<BillPayment[]>;
  /** What confirmed payments cover of each product. */
  paidByItem(
    attentionId: string,
  ): Promise<{ orderItemId: string; paid: number }[]>;
}
