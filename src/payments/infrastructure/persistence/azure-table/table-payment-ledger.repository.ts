import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PaymentMethod } from '../../../../common/domain/payment-method.enum.js';
import { Money } from '../../../../common/domain/value-objects/money.js';
import {
  groupBy,
  localDate,
  sumAmounts,
  withinDates,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import type {
  DatedMethodTotals,
  MethodTotals,
} from '../../../domain/repositories/payment-ledger.repository.js';
import { PaymentAllocationOrmEntity } from '../typeorm/entities/payment-allocation.orm-entity.js';
import { PaymentOrmEntity } from '../typeorm/entities/payment.orm-entity.js';
import { RefundOrmEntity } from '../typeorm/entities/refund.orm-entity.js';
import { TypeOrmPaymentLedgerRepository } from '../typeorm/repositories/typeorm-payment-ledger.repository.js';

/**
 * TypeOrmPaymentLedgerRepository on Azure Table: the SUM / GROUP BY reads
 * are rebuilt in memory with the same status flags; the rest is inherited.
 */
@Injectable()
export class TablePaymentLedgerRepository extends TypeOrmPaymentLedgerRepository {
  constructor(
    @InjectRepository(PaymentOrmEntity)
    payments: Repository<PaymentOrmEntity>,
    @InjectRepository(RefundOrmEntity)
    refunds: Repository<RefundOrmEntity>,
    @InjectRepository(PaymentAllocationOrmEntity)
    allocations: Repository<PaymentAllocationOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(payments, refunds, allocations);
  }

  override async paidAmount(attentionId: string): Promise<number> {
    const paid = await this.countedPayments({ attentionId });
    // Refunds join any payment of the attention, whatever its status.
    const refunded = await this.countedRefunds({ attentionId });
    return Money.of(sumAmounts(paid.map((payment) => payment.amount))).minus(
      Money.of(sumAmounts(refunded.map(({ refund }) => refund.amount))),
    ).amount;
  }

  override async itemsWithPayments(orderItemIds: string[]): Promise<string[]> {
    if (orderItemIds.length === 0) {
      return [];
    }
    const allocations = await this.manager
      .getRepository(PaymentAllocationOrmEntity)
      .find({
        where: { orderItemId: In(orderItemIds) },
        relations: { payment: { status: true } },
      });
    // SELECT DISTINCT order_item_id ... WHERE counts_toward_balance OR NOT is_terminal
    return [
      ...new Set(
        allocations
          .filter(({ payment }) => {
            const status = payment!.status;
            return status.countsTowardBalance || !status.isTerminal;
          })
          .map((allocation) => allocation.orderItemId!),
      ),
    ];
  }

  override async dailyTotals(
    restaurantId: string,
    businessDate: string,
    timeZone: string,
  ): Promise<MethodTotals[]> {
    const totals = await this.totalsByDate(
      restaurantId,
      businessDate,
      businessDate,
      timeZone,
    );
    return Object.values(PaymentMethod)
      .map((method) => {
        const row = totals.find((total) => total.method === method);
        return { method, gross: row?.gross ?? 0, refunded: row?.refunded ?? 0 };
      })
      .filter((row) => row.gross > 0 || row.refunded > 0);
  }

  override async totalsByDate(
    restaurantId: string,
    from: string,
    to: string,
    timeZone: string,
  ): Promise<DatedMethodTotals[]> {
    // (paid_at AT TIME ZONE tz)::date BETWEEN from AND to; NULL never matches.
    const gross = (await this.countedPayments({ restaurantId }))
      .filter((payment) => payment.paidAt !== null)
      .map((payment) => ({
        businessDate: localDate(payment.paidAt!, timeZone),
        method: payment.paymentMethod,
        amount: payment.amount,
      }))
      .filter((row) => withinDates(row.businessDate, from, to));
    const refunded = (await this.countedRefunds({ restaurantId }))
      .filter(({ refund }) => refund.completedAt !== null)
      .map(({ refund, payment }) => ({
        businessDate: localDate(refund.completedAt!, timeZone),
        method: payment.paymentMethod,
        amount: refund.amount,
      }))
      .filter((row) => withinDates(row.businessDate, from, to));

    const keyOf = (row: { businessDate: string; method: PaymentMethod }) =>
      `${row.businessDate}|${row.method}`;
    const grossBy = groupBy(gross, keyOf);
    const refundedBy = groupBy(refunded, keyOf);
    const keys = new Set([...grossBy.keys(), ...refundedBy.keys()]);
    return [...keys]
      .map((key) => {
        const sample = (grossBy.get(key) ?? refundedBy.get(key))![0];
        return {
          businessDate: sample.businessDate,
          method: sample.method,
          gross: sumAmounts((grossBy.get(key) ?? []).map((row) => row.amount)),
          refunded: sumAmounts(
            (refundedBy.get(key) ?? []).map((row) => row.amount),
          ),
        };
      })
      .sort(
        (a, b) =>
          a.businessDate.localeCompare(b.businessDate) ||
          a.method.localeCompare(b.method),
      );
  }

  override async paidByItem(
    attentionId: string,
  ): Promise<{ orderItemId: string; paid: number }[]> {
    const payments = await this.countedPayments({ attentionId });
    if (payments.length === 0) {
      return [];
    }
    const allocations = await this.manager
      .getRepository(PaymentAllocationOrmEntity)
      .find({
        where: { paymentId: In(payments.map((payment) => payment.id)) },
      });
    return [
      ...groupBy(
        allocations.filter((allocation) => allocation.orderItemId !== null),
        (allocation) => allocation.orderItemId!,
      ).entries(),
    ].map(([orderItemId, rows]) => ({
      orderItemId,
      paid: sumAmounts(rows.map((row) => row.allocatedAmount)),
    }));
  }

  /** Payments whose status counts toward the balance. */
  private async countedPayments(
    where: { attentionId: string } | { restaurantId: string },
  ): Promise<PaymentOrmEntity[]> {
    return this.manager.getRepository(PaymentOrmEntity).find({
      where: { ...where, status: { countsTowardBalance: true } },
      relations: { status: true },
    });
  }

  /** Refunds whose status counts as refunded, with their payment. */
  private async countedRefunds(
    paymentWhere: { attentionId: string } | { restaurantId: string },
  ): Promise<{ refund: RefundOrmEntity; payment: PaymentOrmEntity }[]> {
    const payments = await this.manager
      .getRepository(PaymentOrmEntity)
      .find({ where: paymentWhere });
    if (payments.length === 0) {
      return [];
    }
    const paymentById = new Map(
      payments.map((payment) => [payment.id, payment]),
    );
    const refunds = await this.manager.getRepository(RefundOrmEntity).find({
      where: {
        paymentId: In([...paymentById.keys()]),
        status: { countsAsRefunded: true },
      },
      relations: { status: true },
    });
    return refunds.map((refund) => ({
      refund,
      payment: paymentById.get(refund.paymentId)!,
    }));
  }
}
