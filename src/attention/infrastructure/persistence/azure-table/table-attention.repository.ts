import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type { FindOptionsWhere } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import {
  groupBy,
  localDate,
  paginate,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { Attention } from '../../../domain/entities/attention.entity.js';
import type {
  AttentionFilter,
  DailyAttentionCounts,
  DatedAttentionCounts,
} from '../../../domain/repositories/attention.repository.js';
import { AttentionParticipantOrmEntity } from '../typeorm/entities/attention-participant.orm-entity.js';
import { AttentionOrmEntity } from '../typeorm/entities/attention.orm-entity.js';
import { TypeOrmAttentionRepository } from '../typeorm/repositories/typeorm-attention.repository.js';

type AttentionEvent = 'opened' | 'closed' | 'cancelled';

/**
 * TypeOrmAttentionRepository on Azure Table: the listings and counts that use
 * SQL are rebuilt by reading the rows and filtering/aggregating in memory;
 * the rest is inherited.
 */
@Injectable()
export class TableAttentionRepository extends TypeOrmAttentionRepository {
  constructor(
    @InjectRepository(AttentionOrmEntity)
    repository: Repository<AttentionOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  private get attentions() {
    return this.manager.getRepository(AttentionOrmEntity);
  }

  override async findPage(
    filter: AttentionFilter,
    page: PageRequest,
  ): Promise<Page<Attention>> {
    const where: FindOptionsWhere<AttentionOrmEntity> = {};
    if (filter.restaurantId) {
      where.restaurantId = filter.restaurantId;
    }
    if (filter.status) {
      where.status = { canonicalState: filter.status };
    }
    if (filter.active) {
      where.closedAt = IsNull();
      where.cancelledAt = IsNull();
    }
    const timeZone = filter.timeZone ?? 'UTC';
    const rows = (
      await this.attentions.find({
        where,
        relations: this.relations,
        order: { openedAt: 'DESC' },
      })
    ).filter((row) => {
      const openedOn = localDate(row.openedAt, timeZone);
      return (
        (!filter.from || openedOn >= filter.from) &&
        (!filter.to || openedOn <= filter.to)
      );
    });
    return this.toPage(rows, page);
  }

  override async findPageByUser(
    userId: string,
    page: PageRequest,
  ): Promise<Page<Attention>> {
    const participations = await this.manager
      .getRepository(AttentionParticipantOrmEntity)
      .find({ where: { userId } });
    const attentionIds = [
      ...new Set(participations.map((participant) => participant.attentionId)),
    ];
    const where: FindOptionsWhere<AttentionOrmEntity>[] = [
      { customerUserId: userId },
    ];
    if (attentionIds.length > 0) {
      where.push({ id: In(attentionIds) });
    }
    const rows = await this.attentions.find({
      where,
      relations: this.relations,
      order: { openedAt: 'DESC' },
    });
    return this.toPage(rows, page);
  }

  override async countDaily(
    restaurantId: string,
    businessDate: string,
    timeZone: string,
  ): Promise<DailyAttentionCounts> {
    const counts: DailyAttentionCounts = { opened: 0, closed: 0, cancelled: 0 };
    for (const event of await this.events(restaurantId, timeZone)) {
      if (event.day === businessDate) {
        counts[event.kind]++;
      }
    }
    return counts;
  }

  override async countByDate(
    restaurantId: string,
    from: string,
    to: string,
    timeZone: string,
  ): Promise<DatedAttentionCounts[]> {
    const events = (await this.events(restaurantId, timeZone)).filter(
      (event) => event.day >= from && event.day <= to,
    );
    return [...groupBy(events, (event) => event.day).entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([businessDate, dayEvents]) => {
        const counts: DatedAttentionCounts = {
          businessDate,
          opened: 0,
          closed: 0,
          cancelled: 0,
        };
        for (const event of dayEvents) {
          counts[event.kind]++;
        }
        return counts;
      });
  }

  /**
   * One entry per (attention, event) that happened, with its business date:
   * the CROSS JOIN LATERAL (VALUES ...) of the SQL; null timestamps drop out.
   */
  private async events(
    restaurantId: string,
    timeZone: string,
  ): Promise<{ kind: AttentionEvent; day: string }[]> {
    const rows = await this.attentions.find({ where: { restaurantId } });
    const events: { kind: AttentionEvent; day: string }[] = [];
    for (const row of rows) {
      const stamps: [AttentionEvent, Date | null][] = [
        ['opened', row.openedAt],
        ['closed', row.closedAt],
        ['cancelled', row.cancelledAt],
      ];
      for (const [kind, at] of stamps) {
        if (at) {
          events.push({ kind, day: localDate(at, timeZone) });
        }
      }
    }
    return events;
  }

  private toPage(
    rows: AttentionOrmEntity[],
    page: PageRequest,
  ): Page<Attention> {
    const result = paginate(rows, page);
    return { ...result, items: result.items.map((row) => this.toDomain(row)) };
  }
}
