import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type { Page, PageRequest } from '../../../../common/domain/pagination.js';
import {
  groupBy,
  localDate,
  paginate,
  sumAmounts,
  withinDates,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { OrderItem } from '../../../domain/entities/order-item.entity.js';
import { OrderStatus } from '../../../domain/enums/order-status.enum.js';
import type {
  ItemReportFilter,
  ProductSales,
  StageDuration,
} from '../../../domain/repositories/order-item.repository.js';
import { AttentionOrmEntity } from '../typeorm/entities/attention.orm-entity.js';
import { OrderItemStatusHistoryOrmEntity } from '../typeorm/entities/order-item-status-history.orm-entity.js';
import { OrderItemOrmEntity } from '../typeorm/entities/order-item.orm-entity.js';
import { OrderOrmEntity } from '../typeorm/entities/order.orm-entity.js';
import { OrderItemMapper } from '../typeorm/mappers/attention.mappers.js';
import { TypeOrmOrderItemRepository } from '../typeorm/repositories/typeorm-order-item.repository.js';

/**
 * TypeOrmOrderItemRepository on Azure Table: the joins and reports that use
 * SQL are rebuilt by reading table by table; the rest is inherited.
 */
@Injectable()
export class TableOrderItemRepository extends TypeOrmOrderItemRepository {
  constructor(
    @InjectRepository(OrderItemOrmEntity)
    repository: Repository<OrderItemOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  private get items() {
    return this.manager.getRepository(OrderItemOrmEntity);
  }

  override async findByAttention(attentionId: string): Promise<OrderItem[]> {
    return (await this.findByAttentions([attentionId])).get(attentionId) ?? [];
  }

  override async findByAttentions(
    attentionIds: string[],
  ): Promise<Map<string, OrderItem[]>> {
    const byAttention = new Map<string, OrderItem[]>(
      attentionIds.map((id) => [id, []]),
    );
    if (attentionIds.length === 0) {
      return byAttention;
    }
    const orders = await this.manager
      .getRepository(OrderOrmEntity)
      .find({ where: { attentionId: In(attentionIds) } });
    if (orders.length === 0) {
      return byAttention;
    }
    const attentionOf = new Map(orders.map((order) => [order.id, order.attentionId]));
    const rows = await this.items.find({
      where: { orderId: In([...attentionOf.keys()]) },
      relations: { status: true },
      order: { createdAt: 'ASC' },
    });
    for (const row of rows) {
      byAttention
        .get(attentionOf.get(row.orderId)!)
        ?.push(OrderItemMapper.toDomain(row));
    }
    return byAttention;
  }

  override async findForBoard(
    filter: {
      restaurantId: string;
      statuses?: OrderStatus[];
      includeClosedAttentions?: boolean;
    },
    page: PageRequest,
  ): Promise<Page<OrderItem>> {
    const attentions = await this.manager.getRepository(AttentionOrmEntity).find({
      where: filter.includeClosedAttentions
        ? { restaurantId: filter.restaurantId }
        : {
            restaurantId: filter.restaurantId,
            closedAt: IsNull(),
            cancelledAt: IsNull(),
          },
    });
    const orders = await this.ordersOf(attentions.map((attention) => attention.id));
    const rows = (
      await this.items.find({
        where: { orderId: In(orders.map((order) => order.id)) },
        relations: { status: true },
        order: { createdAt: 'ASC' },
      })
    ).filter(
      (row) =>
        !filter.statuses?.length ||
        filter.statuses.includes(row.status!.canonicalState),
    );
    const result = paginate(rows, page);
    return { ...result, items: result.items.map((row) => OrderItemMapper.toDomain(row)) };
  }

  override async productSales(
    filter: ItemReportFilter,
    limit: number,
  ): Promise<ProductSales[]> {
    const rows = (await this.itemsInPeriod(filter, { excludeCancelledAttentions: true }))
      .filter(
        ({ item }) =>
          item.status!.canonicalState !== OrderStatus.REJECTED &&
          item.status!.canonicalState !== OrderStatus.CANCELLED,
      )
      .map(({ item }) => item);
    return [...groupBy(rows, (item) => item.productId).entries()]
      .map(([productId, items]) => ({
        productId,
        // Latest name snapshot, like array_agg(... ORDER BY created_at DESC)[1].
        productName: [...items].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        )[0].productNameSnapshot,
        quantity: items.reduce((total, item) => total + item.quantity, 0),
        subtotal: sumAmounts(items.map((item) => item.subtotal)),
      }))
      .sort((a, b) => b.quantity - a.quantity || b.subtotal - a.subtotal)
      .slice(0, limit);
  }

  override async stageDurations(filter: ItemReportFilter): Promise<StageDuration[]> {
    const stages: [OrderStatus, OrderStatus][] = [
      [OrderStatus.SUBMITTED, OrderStatus.IN_PREPARATION],
      [OrderStatus.IN_PREPARATION, OrderStatus.READY],
      [OrderStatus.READY, OrderStatus.SERVED],
      [OrderStatus.SUBMITTED, OrderStatus.SERVED],
    ];
    const items = await this.itemsInPeriod(filter, { excludeCancelledAttentions: false });
    const history = items.length
      ? await this.manager.getRepository(OrderItemStatusHistoryOrmEntity).find({
          where: { orderItemId: In(items.map(({ item }) => item.id)) },
          relations: { newStatus: true },
        })
      : [];
    // First moment each item reached each canonical state.
    const reached = new Map<string, Map<OrderStatus, number>>();
    for (const entry of history) {
      const state = entry.newStatus!.canonicalState;
      const byState = reached.get(entry.orderItemId) ?? new Map<OrderStatus, number>();
      const at = entry.changedAt.getTime();
      if (!byState.has(state) || at < byState.get(state)!) {
        byState.set(state, at);
      }
      reached.set(entry.orderItemId, byState);
    }
    return stages.map(([startStatus, endStatus]) => {
      const minutes = [...reached.values()]
        .filter((byState) => byState.has(startStatus) && byState.has(endStatus))
        .map((byState) => (byState.get(endStatus)! - byState.get(startStatus)!) / 60_000);
      const average = minutes.length
        ? minutes.reduce((total, value) => total + value, 0) / minutes.length
        : 0;
      return {
        startStatus,
        endStatus,
        averageMinutes: Math.round(average * 10) / 10,
        itemCount: minutes.length,
      };
    });
  }

  /** Items (with status) of the restaurant's orders submitted in the period. */
  private async itemsInPeriod(
    filter: ItemReportFilter,
    options: { excludeCancelledAttentions: boolean },
  ): Promise<{ item: OrderItemOrmEntity; order: OrderOrmEntity }[]> {
    const attentions = await this.manager.getRepository(AttentionOrmEntity).find({
      where: options.excludeCancelledAttentions
        ? { restaurantId: filter.restaurantId, cancelledAt: IsNull() }
        : { restaurantId: filter.restaurantId },
    });
    const orders = (await this.ordersOf(attentions.map((attention) => attention.id))).filter(
      (order) =>
        withinDates(localDate(order.submittedAt, filter.timeZone), filter.from, filter.to),
    );
    if (orders.length === 0) {
      return [];
    }
    const orderById = new Map(orders.map((order) => [order.id, order]));
    const items = await this.items.find({
      where: { orderId: In([...orderById.keys()]) },
      relations: { status: true },
    });
    return items.map((item) => ({ item, order: orderById.get(item.orderId)! }));
  }

  private async ordersOf(attentionIds: string[]): Promise<OrderOrmEntity[]> {
    if (attentionIds.length === 0) {
      return [];
    }
    return this.manager
      .getRepository(OrderOrmEntity)
      .find({ where: { attentionId: In(attentionIds) } });
  }
}
