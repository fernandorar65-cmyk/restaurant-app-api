import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TypeOrmBaseRepository } from '../../../../../common/infrastructure/persistence/typeorm-base.repository.js';
import { Restaurant } from '../../../../domain/entities/restaurant.entity.js';
import type { RestaurantStatus } from '../../../../domain/enums/restaurant-status.enum.js';
import { RestaurantRepository } from '../../../../domain/repositories/restaurant.repository.js';
import { RestaurantOrmEntity } from '../entities/restaurant.orm-entity.js';
import { RestaurantMapper } from '../mappers/restaurant.mapper.js';
import type { Page, PageRequest } from '../../../../../common/domain/pagination.js';

@Injectable()
export class TypeOrmRestaurantRepository
  extends TypeOrmBaseRepository<Restaurant, RestaurantOrmEntity>
  implements RestaurantRepository
{
  constructor(
    @InjectRepository(RestaurantOrmEntity)
    repository: Repository<RestaurantOrmEntity>,
  ) {
    super(repository);
  }

  protected toDomain(orm: RestaurantOrmEntity): Restaurant {
    return RestaurantMapper.toDomain(orm);
  }

  protected toPersistence(
    domain: Restaurant,
    existing?: RestaurantOrmEntity,
  ): RestaurantOrmEntity {
    return RestaurantMapper.toPersistence(domain, existing);
  }

  async findPage(
    filter: { organizationId?: string; status?: RestaurantStatus; ids?: string[] },
    page: PageRequest,
  ): Promise<Page<Restaurant>> {
    if (filter.ids && filter.ids.length === 0) {
      return { items: [], total: 0, page: page.page, limit: page.limit };
    }
    return this.findPageBy({
      where: {
        organizationId: filter.organizationId,
        status: filter.status,
        id: filter.ids && In(filter.ids),
      },
      order: { name: 'ASC' },
    }, page);
  }

  async findBySlug(slug: string): Promise<Restaurant | null> {
    const found = await this.repository.findOne({ where: { slug } });
    return found ? this.toDomain(found) : null;
  }

  async findByCode(
    organizationId: string,
    code: string,
  ): Promise<Restaurant | null> {
    const found = await this.repository.findOne({
      where: { organizationId, code },
    });
    return found ? this.toDomain(found) : null;
  }
}
