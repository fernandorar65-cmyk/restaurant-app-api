import { Inject, Injectable } from '@nestjs/common';
import type {
  Page,
  PageRequest,
} from '../../../common/domain/pagination.js';
import { AttentionParticipant } from '../../domain/entities/attention-participant.entity.js';
import { Attention } from '../../domain/entities/attention.entity.js';
import { Fulfillment } from '../../domain/entities/fulfillment.entity.js';
import { Order } from '../../domain/entities/order.entity.js';
import { OrderItem } from '../../domain/entities/order-item.entity.js';
import { AttentionStatus } from '../../domain/enums/attention-status.enum.js';
import { ATTENTION_PARTICIPANT_REPOSITORY } from '../../domain/repositories/attention-participant.repository.js';
import type { AttentionParticipantRepository } from '../../domain/repositories/attention-participant.repository.js';
import { ATTENTION_REPOSITORY } from '../../domain/repositories/attention.repository.js';
import type { AttentionRepository } from '../../domain/repositories/attention.repository.js';
import { FULFILLMENT_REPOSITORY } from '../../domain/repositories/fulfillment.repository.js';
import type { FulfillmentRepository } from '../../domain/repositories/fulfillment.repository.js';
import { ORDER_ITEM_REPOSITORY } from '../../domain/repositories/order-item.repository.js';
import type { OrderItemRepository } from '../../domain/repositories/order-item.repository.js';
import { ORDER_REPOSITORY } from '../../domain/repositories/order.repository.js';
import type { OrderRepository } from '../../domain/repositories/order.repository.js';
import { ORDER_ITEM_STATUS_HISTORY_REPOSITORY } from '../../domain/repositories/order-item-status-history.repository.js';
import type { OrderItemStatusHistoryRepository } from '../../domain/repositories/order-item-status-history.repository.js';
import { computeBill } from '../../domain/services/bill.js';
import { buildTimeline } from '../../domain/services/timeline.js';
import type { TimelineEvent } from '../../domain/services/timeline.js';
import type { Bill } from '../../domain/services/bill.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import { PAYMENT_LEDGER } from '../ports/payment-ledger.port.js';
import type {
  BillPayment,
  PaymentLedgerPort,
} from '../ports/payment-ledger.port.js';
import { requireAttention } from './require-attention.js';

export interface AttentionDetail {
  attention: Attention;
  participants: AttentionParticipant[];
  orders: Order[];
  items: OrderItem[];
  fulfillment: Fulfillment | null;
}

export interface AttentionBill extends Bill {
  attention: Attention;
}

/** The bill with the payments made and what each product already has paid. */
export interface AttentionAccount extends AttentionBill {
  payments: BillPayment[];
  /** Confirmed payments per product (products without payments are absent). */
  paidByItem: Map<string, number>;
}

/** One entry of a diner's visit history. */
export interface AttentionVisit extends AttentionBill {
  /** null if the restaurant no longer exists. */
  restaurant: { id: string; name: string; slug: string } | null;
}

/** Read side of attentions: listings, detail and what is owed. */
@Injectable()
export class AttentionQueriesService {
  constructor(
    @Inject(ATTENTION_REPOSITORY)
    private readonly attentionRepository: AttentionRepository,
    @Inject(ATTENTION_PARTICIPANT_REPOSITORY)
    private readonly participantRepository: AttentionParticipantRepository,
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: OrderRepository,
    @Inject(ORDER_ITEM_REPOSITORY)
    private readonly itemRepository: OrderItemRepository,
    @Inject(FULFILLMENT_REPOSITORY)
    private readonly fulfillmentRepository: FulfillmentRepository,
    @Inject(PAYMENT_LEDGER) private readonly paymentLedger: PaymentLedgerPort,
    @Inject(TENANT_LOOKUP) private readonly restaurantLookup: TenantLookup,
    @Inject(ORDER_ITEM_STATUS_HISTORY_REPOSITORY)
    private readonly historyRepository: OrderItemStatusHistoryRepository,
  ) {}

  /**
   * Attentions of a restaurant with their items, most recent first (order
   * board, kitchen, history). `from` / `to` are business dates of opening
   * in the restaurant's time zone.
   */
  async findPageWithItems(
    filter: {
      restaurantId: string;
      status?: AttentionStatus;
      active?: boolean;
      from?: string;
      to?: string;
    },
    page: PageRequest,
  ): Promise<Page<{ attention: Attention; items: OrderItem[] }>> {
    const restaurant = await this.restaurantLookup.findRestaurant(
      filter.restaurantId,
    );
    const attentions = await this.attentionRepository.findPage(
      { ...filter, timeZone: restaurant?.timeZone },
      page,
    );
    const items = await this.itemRepository.findByAttentions(
      attentions.items.map((attention) => attention.id),
    );
    return {
      ...attentions,
      items: attentions.items.map((attention) => ({
        attention,
        items: items.get(attention.id) ?? [],
      })),
    };
  }

  /** The user's visits (attentions they took part in) with what each one cost. */
  async findVisitsOfUser(
    userId: string,
    page: PageRequest,
  ): Promise<Page<AttentionVisit>> {
    const attentions = await this.attentionRepository.findPageByUser(
      userId,
      page,
    );
    const restaurantIds = [
      ...new Set(attentions.items.map((attention) => attention.restaurantId)),
    ];
    const restaurants = new Map(
      await Promise.all(
        restaurantIds.map(
          async (id) => [id, await this.restaurantLookup.findRestaurant(id)] as const,
        ),
      ),
    );
    const items = await Promise.all(
      attentions.items.map(async (attention) => {
        const restaurant = restaurants.get(attention.restaurantId);
        return {
          ...(await this.billFor(attention)),
          restaurant: restaurant
            ? { id: restaurant.id, name: restaurant.name, slug: restaurant.slug }
            : null,
        };
      }),
    );
    return { ...attentions, items };
  }

  findActiveByTable(diningTableId: string): Promise<Attention | null> {
    return this.attentionRepository.findActiveByDiningTable(diningTableId);
  }

  findOne(id: string): Promise<Attention> {
    return requireAttention(this.attentionRepository, id);
  }

  async getDetail(id: string): Promise<AttentionDetail> {
    const attention = await this.findOne(id);
    const [participants, orders, items, fulfillment] = await Promise.all([
      this.participantRepository.findByAttention(id),
      this.orderRepository.findByAttention(id),
      this.itemRepository.findByAttention(id),
      this.fulfillmentRepository.findByAttention(id),
    ]);
    return { attention, participants, orders, items, fulfillment };
  }

  /** Everything that happened to the attention and its items, oldest first. */
  async getTimeline(id: string): Promise<TimelineEvent[]> {
    const attention = await this.findOne(id);
    const [orders, items] = await Promise.all([
      this.orderRepository.findByAttention(id),
      this.itemRepository.findByAttention(id),
    ]);
    const history = await this.historyRepository.findByItems(
      items.map((item) => item.id),
    );
    return buildTimeline({ attention, orders, items, history });
  }

  /** Rejected and cancelled items are never charged. */
  async getBill(id: string): Promise<AttentionBill> {
    return this.billFor(await this.findOne(id));
  }

  /** The bill plus its payments and what is paid of each product (bill screens). */
  async getAccount(id: string): Promise<AttentionAccount> {
    const [bill, payments, paidByItem] = await Promise.all([
      this.getBill(id),
      this.paymentLedger.paymentsOf(id),
      this.paymentLedger.paidByItem(id),
    ]);
    return {
      ...bill,
      payments,
      paidByItem: new Map(paidByItem.map((row) => [row.orderItemId, row.paid])),
    };
  }

  /**
   * What the attention owes right now. Inside a transaction that locked the
   * attention, an order placed concurrently is either included or rejected.
   */
  async billFor(attention: Attention): Promise<AttentionBill> {
    const [items, fulfillment, paid] = await Promise.all([
      this.itemRepository.findByAttention(attention.id),
      this.fulfillmentRepository.findByAttention(attention.id),
      this.paymentLedger.paidAmount(attention.id),
    ]);
    return { attention, ...computeBill({ items, fulfillment, paid }) };
  }
}
