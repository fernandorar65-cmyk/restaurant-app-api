import { PaymentMethod } from '../../../common/domain/payment-method.enum.js';
import { Money } from '../../../common/domain/value-objects/money.js';
import { ValidationDomainError } from '../../../common/domain/domain-error.js';
import { requireText } from '../../../common/domain/value-objects/required-text.js';

export interface PaymentMethodTotal {
  method: PaymentMethod;
  /** Net collected with this method (payments minus refunds). */
  amount: number;
}

export interface DailyFigures {
  openedAttentions: number;
  closedAttentions: number;
  cancelledAttentions: number;
  grossSales: number;
  refundedAmount: number;
  expenseAmount: number;
  /** Expenses paid in cash (they leave the drawer). */
  cashExpenseAmount: number;
  paymentTotals: PaymentMethodTotal[];
}

export interface DailyClosureProps {
  id: string;
  restaurantId: string;
  businessDate: string;
  openedAttentions: number;
  closedAttentions: number;
  cancelledAttentions: number;
  grossSales: number;
  refundedAmount: number;
  netSales: number;
  expenseAmount: number;
  expectedCash: number;
  actualCash: number | null;
  differenceAmount: number | null;
  notes: string | null;
  closedByUserId: string;
  closedAt: Date;
  paymentTotals: PaymentMethodTotal[];
  /** Set once a later closure of the same date replaced this one. */
  supersededAt: Date | null;
  supersededByClosureId: string | null;
  /** Why this closure replaced the previous one of its date (null for the first). */
  replacementReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Snapshot of a restaurant's business day at the moment it was closed. It is
 * immutable: later payments or expenses do not change a closure.
 */
export class DailyClosure {
  private constructor(private readonly props: DailyClosureProps) {}

  /**
   * Expected cash = cash collected - expenses paid in cash. It is never
   * negative (the drawer can't hold less than nothing); a shortfall shows up
   * in the difference against the counted cash.
   */
  static compute(figures: DailyFigures): {
    netSales: number;
    expectedCash: number;
  } {
    const cashCollected =
      figures.paymentTotals.find((total) => total.method === PaymentMethod.CASH)
        ?.amount ?? 0;
    return {
      netSales: Money.of(figures.grossSales).minus(
        Money.of(figures.refundedAmount),
      ).amount,
      expectedCash: Money.of(cashCollected)
        .minus(Money.of(figures.cashExpenseAmount))
        .atLeastZero().amount,
    };
  }

  static close(params: {
    id: string;
    restaurantId: string;
    businessDate: string;
    figures: DailyFigures;
    actualCash?: number | null;
    notes?: string | null;
    closedByUserId: string;
    replacementReason?: string | null;
  }): DailyClosure {
    const { netSales, expectedCash } = DailyClosure.compute(params.figures);
    const actualCash = params.actualCash ?? null;
    const now = new Date();
    return new DailyClosure({
      id: params.id,
      restaurantId: params.restaurantId,
      businessDate: params.businessDate,
      openedAttentions: params.figures.openedAttentions,
      closedAttentions: params.figures.closedAttentions,
      cancelledAttentions: params.figures.cancelledAttentions,
      grossSales: params.figures.grossSales,
      refundedAmount: params.figures.refundedAmount,
      netSales,
      expenseAmount: params.figures.expenseAmount,
      expectedCash,
      actualCash,
      differenceAmount:
        actualCash === null
          ? null
          : Money.of(actualCash).minus(Money.of(expectedCash)).amount,
      notes: params.notes ?? null,
      closedByUserId: params.closedByUserId,
      closedAt: now,
      paymentTotals: params.figures.paymentTotals,
      supersededAt: null,
      supersededByClosureId: null,
      replacementReason: params.replacementReason ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * Closes the date again with fresh figures (e.g. a late payment or a
   * corrected cash count). The current closure is kept as superseded, never
   * deleted, and the reason is mandatory.
   */
  static replace(
    current: DailyClosure,
    params: {
      id: string;
      figures: DailyFigures;
      actualCash?: number | null;
      notes?: string | null;
      closedByUserId: string;
      reason: string;
    },
  ): DailyClosure {
    if (current.supersededAt) {
      throw new ValidationDomainError('Ese cierre ya fue reemplazado');
    }
    const replacement = DailyClosure.close({
      ...params,
      restaurantId: current.restaurantId,
      businessDate: current.businessDate,
      replacementReason: requireText(params.reason, 'El motivo del reemplazo', {
        max: 500,
      }),
    });
    current.props.supersededAt = new Date();
    current.props.supersededByClosureId = replacement.id;
    current.props.updatedAt = new Date();
    return replacement;
  }

  static fromPersistence(props: DailyClosureProps): DailyClosure {
    return new DailyClosure(props);
  }

  get id(): string {
    return this.props.id;
  }
  get restaurantId(): string {
    return this.props.restaurantId;
  }
  get businessDate(): string {
    return this.props.businessDate;
  }
  get openedAttentions(): number {
    return this.props.openedAttentions;
  }
  get closedAttentions(): number {
    return this.props.closedAttentions;
  }
  get cancelledAttentions(): number {
    return this.props.cancelledAttentions;
  }
  get grossSales(): number {
    return this.props.grossSales;
  }
  get refundedAmount(): number {
    return this.props.refundedAmount;
  }
  get netSales(): number {
    return this.props.netSales;
  }
  get expenseAmount(): number {
    return this.props.expenseAmount;
  }
  get expectedCash(): number {
    return this.props.expectedCash;
  }
  get actualCash(): number | null {
    return this.props.actualCash;
  }
  get differenceAmount(): number | null {
    return this.props.differenceAmount;
  }
  get notes(): string | null {
    return this.props.notes;
  }
  get closedByUserId(): string {
    return this.props.closedByUserId;
  }
  get closedAt(): Date {
    return this.props.closedAt;
  }
  get supersededAt(): Date | null {
    return this.props.supersededAt;
  }
  get supersededByClosureId(): string | null {
    return this.props.supersededByClosureId;
  }
  get replacementReason(): string | null {
    return this.props.replacementReason;
  }
  get paymentTotals(): PaymentMethodTotal[] {
    return [...this.props.paymentTotals];
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
