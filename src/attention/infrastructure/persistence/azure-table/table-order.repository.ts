import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { TableRepository } from '../../../../common/infrastructure/persistence/azure-table/table-repository.js';
import { transactionalRepository } from '../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { Order } from '../../../domain/entities/order.entity.js';
import {
  DuplicateOrderRequestError,
  StaleOrderItemVersionError,
} from '../../../domain/exceptions/attention.errors.js';
import { OrderItemStatusHistoryOrmEntity } from '../typeorm/entities/order-item-status-history.orm-entity.js';
import { OrderItemOrmEntity } from '../typeorm/entities/order-item.orm-entity.js';
import { OrderOrmEntity } from '../typeorm/entities/order.orm-entity.js';
import {
  OrderItemMapper,
  OrderItemStatusHistoryMapper,
  OrderMapper,
} from '../typeorm/mappers/attention.mappers.js';
import { TypeOrmOrderRepository } from '../typeorm/repositories/typeorm-order.repository.js';

/**
 * TypeOrmOrderRepository on Azure Table: the row lock and the versioned
 * item update (query builder in Postgres) use the TableRepository API; the
 * rest is inherited.
 */
@Injectable()
export class TableOrderRepository extends TypeOrmOrderRepository {
  constructor(
    @InjectRepository(OrderOrmEntity)
    orders: Repository<OrderOrmEntity>,
    @InjectRepository(OrderItemOrmEntity)
    items: Repository<OrderItemOrmEntity>,
    @InjectRepository(OrderItemStatusHistoryOrmEntity)
    history: Repository<OrderItemStatusHistoryOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(orders, items, history);
  }

  /** Repository of the entity bound to the transaction, if any. */
  private repositoryOf<T extends { id: string }>(
    entity: new () => T,
    tx?: TransactionContext,
  ): Repository<T> {
    return transactionalRepository(
      this.manager.getRepository(entity) as unknown as Repository<T>,
      tx,
    );
  }

  /** SELECT id ... FOR UPDATE, then the whole aggregate. */
  override async findByIdForUpdate(
    id: string,
    tx: TransactionContext,
  ): Promise<Order | null> {
    const orders = this.repositoryOf(OrderOrmEntity, tx);
    if (orders instanceof TableRepository) {
      await orders.lockRow(id);
    }
    return this.findById(id, tx);
  }

  override async save(order: Order, tx?: TransactionContext): Promise<Order> {
    const changes = order.pullChanges();
    const orders = this.repositoryOf(OrderOrmEntity, tx);
    const existing = await orders.findOne({ where: { id: order.id } });
    try {
      await orders.save(
        OrderMapper.toPersistence(order, existing ?? undefined),
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { constraint?: string }).constraint ===
          'uq_orders_attention_request'
      ) {
        throw new DuplicateOrderRequestError(order.requestId);
      }
      throw error;
    }
    const items = this.repositoryOf(OrderItemOrmEntity, tx);
    if (changes.newItems.length > 0) {
      await items.save(
        changes.newItems.map((item) => OrderItemMapper.toPersistence(item)),
      );
    }
    for (const item of changes.changedItems) {
      // UPDATE ... WHERE id = :id AND version = :version (bumps version and updated_at).
      const result = await items.update(
        { id: item.id, version: item.version },
        { orderStatusId: item.statusId, rejectionReason: item.rejectionReason },
      );
      if ((result.affected ?? 0) === 0) {
        throw new StaleOrderItemVersionError(item.id);
      }
    }
    if (changes.history.length > 0) {
      await this.repositoryOf(OrderItemStatusHistoryOrmEntity, tx).save(
        changes.history.map((entry) =>
          OrderItemStatusHistoryMapper.toPersistence(entry),
        ),
      );
    }
    return (await this.findById(order.id, tx)) as Order;
  }
}
