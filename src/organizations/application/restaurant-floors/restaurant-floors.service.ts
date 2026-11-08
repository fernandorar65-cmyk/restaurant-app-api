import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RestaurantFloor } from '../../domain/entities/restaurant-floor.entity.js';
import {
  DuplicateRestaurantFloorNameError,
  FloorHasTablesError,
  InvalidFloorMoveError,
  RestaurantFloorNotFoundError,
} from '../../domain/exceptions/restaurant-floor.errors.js';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import { DINING_TABLE_REPOSITORY } from '../../domain/repositories/dining-table.repository.js';
import type { DiningTableRepository } from '../../domain/repositories/dining-table.repository.js';
import { RESTAURANT_FLOOR_REPOSITORY } from '../../domain/repositories/restaurant-floor.repository.js';
import type { RestaurantFloorRepository } from '../../domain/repositories/restaurant-floor.repository.js';
import { RestaurantsService } from '../restaurants/restaurants.service.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export interface CreateRestaurantFloorInput {
  restaurantId: string;
  name: string;
  sortOrder?: number;
}

export interface UpdateRestaurantFloorInput {
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
}

@Injectable()
export class RestaurantFloorsService {
  constructor(
    @Inject(RESTAURANT_FLOOR_REPOSITORY)
    private readonly floorRepository: RestaurantFloorRepository,
    private readonly restaurantsService: RestaurantsService,
    @Inject(DINING_TABLE_REPOSITORY)
    private readonly tableRepository: DiningTableRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async create(input: CreateRestaurantFloorInput): Promise<RestaurantFloor> {
    await this.restaurantsService.findOne(input.restaurantId);
    const floor = RestaurantFloor.create({ id: randomUUID(), ...input });
    await this.assertNameIsFree(floor);
    return this.floorRepository.save(floor);
  }

  findPage(
    filter: { restaurantId?: string },
    page: PageRequest,
  ): Promise<Page<RestaurantFloor>> {
    return this.floorRepository.findPage(filter, page);
  }

  findByRestaurant(restaurantId: string): Promise<RestaurantFloor[]> {
    return this.floorRepository.findByRestaurant(restaurantId);
  }

  async findOne(id: string): Promise<RestaurantFloor> {
    const floor = await this.floorRepository.findById(id);
    if (!floor) {
      throw new RestaurantFloorNotFoundError(id);
    }
    return floor;
  }

  async update(
    id: string,
    input: UpdateRestaurantFloorInput,
  ): Promise<RestaurantFloor> {
    const floor = await this.findOne(id);
    floor.update(input);
    await this.assertNameIsFree(floor);
    return this.floorRepository.save(floor);
  }

  /**
   * Logical delete: operational history must be kept, so the record is
   * deactivated instead of removed.
   */
  /**
   * A floor with operational tables can't be retired on its own: its tables
   * would hang from an inactive floor. With `moveTablesTo` all its tables
   * move to that other active floor of the restaurant first, in the same
   * transaction.
   */
  async deactivate(id: string, moveTablesTo?: string): Promise<void> {
    const floor = await this.findOne(id);
    const tables = await this.tableRepository.findByFloor(id);
    if (!moveTablesTo) {
      const operational = tables.filter((table) => table.isOperational).length;
      if (operational > 0) {
        throw new FloorHasTablesError(operational);
      }
    } else {
      const target = await this.findOne(moveTablesTo);
      if (target.id === floor.id) {
        throw new InvalidFloorMoveError('el destino es el mismo piso');
      }
      if (target.restaurantId !== floor.restaurantId) {
        throw new InvalidFloorMoveError('el destino es de otra sede');
      }
      if (!target.isActive) {
        throw new InvalidFloorMoveError('el piso destino está inactivo');
      }
    }
    floor.update({ isActive: false });
    await this.transactionRunner.run(async (tx) => {
      for (const table of moveTablesTo ? tables : []) {
        table.update({ floorId: moveTablesTo });
        await this.tableRepository.save(table, tx);
      }
      await this.floorRepository.save(floor, tx);
    });
  }

  private async assertNameIsFree(floor: RestaurantFloor): Promise<void> {
    const existing = await this.floorRepository.findByName(
      floor.restaurantId,
      floor.name,
    );
    if (existing && existing.id !== floor.id) {
      throw new DuplicateRestaurantFloorNameError(floor.name);
    }
  }
}
