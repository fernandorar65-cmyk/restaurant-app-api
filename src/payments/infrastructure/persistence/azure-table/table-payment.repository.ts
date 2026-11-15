import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import type { TransactionContext } from '../../../../common/domain/transaction-context.js';
import {
  groupBy,
  localDate,
  paginate,
  sumAmounts,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import type { TableRepository } from '../../../../common/infrastructure/persistence/azure-table/table-repository.js';
import { transactionalRepository } from '../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { TypeOrmTransactionContext } from '../../../../common/infrastructure/persistence/typeorm-transaction-runner.js';
import { Payment } from '../../../domain/entities/payment.entity.js';
import type {
  AllocationTotals,
  PaymentFilter,
} from '../../../domain/repositories/payment.repository.js';
import { PaymentAllocationOrmEntity } from '../typeorm/entities/payment-allocation.orm-entity.js';
import { PaymentStatusOrmEntity } from '../typeorm/entities/payment-status.orm-entity.js';
import { PaymentOrmEntity } from '../typeorm/entities/payment.orm-entity.js';
import { PaymentMapper } from '../typeorm/mappers/payment.mappers.js';
import { TypeOrmPaymentRepository } from '../typeorm/repositories/typeorm-payment.repository.js';

/**
 * The attention entity by name, like the entities' string relations: payments
 * only imports attention through its public API.
 */
const ATTENTION_ENTITY = 'AttentionOrmEntity';

/**
 * TypeOrmPaymentRepository on Azure Table: locks, the filtered listing and
 * the allocation totals that use SQL are rebuilt in memory; the rest is
 * inherited.
 */
@Injectable()
export class TablePaymentRepository extends TypeOrmPaymentRepository {
  constructor(
    @InjectRepository(PaymentOrmEntity)
    payments: Repository<PaymentOrmEntity>,
    @InjectRepository(PaymentAllocationOrmEntity)
    allocations: Repository<PaymentAllocationOrmEntity>,
    @InjectRepository(PaymentStatusOrmEntity)
    statuses: Repository<PaymentStatusOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(payments, allocations, statuses);
  }

  /** Tx-bound repository when there is a transaction, global otherwise. */
  private repository<T extends object>(
    target: new () => T,
    tx?: TransactionContext,
  ): TableRepository<T> {
    return transactionalRepository(
      this.manager.getRepository(target) as unknown as Repository<T>,
      tx,
    ) as unknown as TableRepository<T>;
  }

  override async findByIdForUpdate(
    id: string,
    tx: TransactionContext,
  ): Promise<Payment | null> {
    await this.repository(PaymentOrmEntity, tx).lockRow(id);
    return this.findById(id, tx);
  }

  override async findPage(
    filter: PaymentFilter,
    page: PageRequest,
  ): Promise<Page<Payment>> {
    const timeZone = filter.timeZone ?? 'UTC';
    const rows = (
      await this.manager.getRepository(PaymentOrmEntity).find({
        where: {
          ...(filter.attentionId ? { attentionId: filter.attentionId } : {}),
          ...(filter.restaurantId ? { restaurantId: filter.restaurantId } : {}),
        },
        relations: { status: true, allocations: true },
        order: { createdAt: 'DESC' },
      })
    ).filter((row) => {
      if (filter.status && row.status.code !== filter.status) {
        return false;
      }
      // (COALESCE(paid_at, created_at) AT TIME ZONE tz)::date
      const day = localDate(row.paidAt ?? row.createdAt, timeZone);
      return (
        (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to)
      );
    });
    const result = paginate(rows, page);
    return {
      ...result,
      items: result.items.map((row) => PaymentMapper.toDomain(row)),
    };
  }

  override async lockAttention(
    attentionId: string,
    tx: TransactionContext,
  ): Promise<void> {
    // Postgres takes an advisory lock; here the attention row is locked
    // (reentrant within the transaction, held until it ends).
    const manager = (tx as TypeOrmTransactionContext)
      .manager as unknown as TableManager;
    await manager.getRepository(ATTENTION_ENTITY).lockRow(attentionId);
  }

  override async allocationTotals(
    attentionId: string,
    tx?: TransactionContext,
  ): Promise<AllocationTotals[]> {
    const payments = await this.repository(PaymentOrmEntity, tx).find({
      where: { attentionId },
      relations: { status: true },
    });
    if (payments.length === 0) {
      return [];
    }
    const statusOf = new Map(
      payments.map((payment) => [payment.id, payment.status]),
    );
    const allocations = await this.repository(
      PaymentAllocationOrmEntity,
      tx,
    ).find({ where: { paymentId: In([...statusOf.keys()]) } });
    // GROUP BY concept, order_item_id (NULLs form one group, as in SQL) with
    // COALESCE(SUM(...) FILTER (WHERE flag), 0).
    return [
      ...groupBy(
        allocations,
        (allocation) => `${allocation.concept}|${allocation.orderItemId ?? ''}`,
      ).values(),
    ].map((group) => {
      const amountsWhere = (
        flag: 'countsTowardBalance' | 'reservesBalance',
      ): number =>
        sumAmounts(
          group
            .filter((allocation) => statusOf.get(allocation.paymentId)![flag])
            .map((allocation) => allocation.allocatedAmount),
        );
      return {
        concept: group[0].concept,
        orderItemId: group[0].orderItemId,
        counted: amountsWhere('countsTowardBalance'),
        reserved: amountsWhere('reservesBalance'),
      };
    });
  }
}
