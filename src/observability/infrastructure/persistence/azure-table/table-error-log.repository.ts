import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { And, LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import type { FindOperator } from 'typeorm';
import type {
  Page,
  PageRequest,
} from '../../../../common/domain/pagination.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { withoutUndefined } from '../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { ErrorLog } from '../../../domain/entities/error-log.entity.js';
import type { ErrorLogFilter } from '../../../domain/repositories/error-log.repository.js';
import { ErrorLogOrmEntity } from '../typeorm/entities/error-log.orm-entity.js';
import { ErrorLogMapper } from '../typeorm/mappers/error-log.mapper.js';
import { TypeOrmErrorLogRepository } from '../typeorm/repositories/typeorm-error-log.repository.js';

const DAY_MS = 86_400_000;

/** TypeOrmErrorLogRepository on Azure Table: the filtered listing without SQL. */
@Injectable()
export class TableErrorLogRepository extends TypeOrmErrorLogRepository {
  constructor(
    @InjectRepository(ErrorLogOrmEntity)
    repository: Repository<ErrorLogOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  override async findPage(
    filter: ErrorLogFilter,
    page: PageRequest,
  ): Promise<Page<ErrorLog>> {
    const [rows, total] = await this.manager
      .getRepository(ErrorLogOrmEntity)
      .findAndCount({
        where: withoutUndefined({
          level: filter.level,
          requestId: filter.requestId,
          errorCode: filter.errorCode,
          userId: filter.userId,
          createdAt: createdBetween(filter.from, filter.to),
        }),
        order: { createdAt: 'DESC' },
        skip: (page.page - 1) * page.limit,
        take: page.limit,
      });
    return {
      items: rows.map((row) => ErrorLogMapper.toDomain(row)),
      total,
      page: page.page,
      limit: page.limit,
    };
  }
}

/**
 * Whole UTC days: created_at >= from::date AT TIME ZONE 'UTC' and
 * created_at < (to::date + 1) AT TIME ZONE 'UTC'.
 */
function createdBetween(
  from?: string,
  to?: string,
): FindOperator<Date> | undefined {
  const start = from
    ? MoreThanOrEqual(new Date(`${from}T00:00:00.000Z`))
    : undefined;
  const end = to
    ? LessThan(new Date(new Date(`${to}T00:00:00.000Z`).getTime() + DAY_MS))
    : undefined;
  if (start && end) {
    return And(start, end);
  }
  return start ?? end;
}
