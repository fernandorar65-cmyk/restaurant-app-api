import { ValidationDomainError } from '../../../common/domain/domain-error.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';
import { EVENT_BUS } from '../../../common/application/ports/event-bus.port.js';
import type { EventBus } from '../../../common/application/ports/event-bus.port.js';
import type { PaymentMethod } from '../../../common/domain/payment-method.enum.js';
import { Money } from '../../../common/domain/value-objects/money.js';
import { SupplyPurchased } from '../../domain/events/supply-purchased.event.js';
import { MovementTypeCode } from '../../domain/enums/movement-type-code.enum.js';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { InventoryMovement } from '../../domain/entities/inventory-movement.entity.js';
import type { RestaurantSupplySettings } from '../../domain/entities/restaurant-supply.entity.js';
import { RestaurantSupply } from '../../domain/entities/restaurant-supply.entity.js';
import type { MovementContext } from '../../domain/entities/restaurant-supply.entity.js';
import { Supply } from '../../domain/entities/supply.entity.js';
import type { ManualMovementType } from '../../domain/enums/movement-type-code.enum.js';
import {
  DuplicateRestaurantSupplyError,
  InactiveSupplyError,
  MovementAlreadyReversedError,
  MovementNotFoundError,
  RestaurantReferenceNotFoundError,
  RestaurantSupplyNotFoundError,
  SupplyFromAnotherOrganizationError,
} from '../../domain/exceptions/inventory.errors.js';
import { INVENTORY_MOVEMENT_REPOSITORY } from '../../domain/repositories/inventory-movement.repository.js';
import type {
  InventoryMovementRepository,
  RestaurantMovementFilter,
} from '../../domain/repositories/inventory-movement.repository.js';
import { RESTAURANT_SUPPLY_REPOSITORY } from '../../domain/repositories/restaurant-supply.repository.js';
import type {
  RestaurantSupplyFilter,
  RestaurantSupplyRepository,
} from '../../domain/repositories/restaurant-supply.repository.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import { SuppliesService } from '../supplies/supplies.service.js';
import type { CreateSupplyInput } from '../supplies/supplies.service.js';

/** A restaurant supply together with its master definition (code, name, unit). */
export interface RestaurantSupplyView {
  restaurantSupply: RestaurantSupply;
  supply: Supply;
}

export interface MovementResult {
  view: RestaurantSupplyView;
  /** Null for a count that matched the recorded balance. */
  movement: InventoryMovement | null;
  /** False when the idempotency key had already been used. */
  created: boolean;
}

export interface MovementAuthor {
  notes?: string | null;
  idempotencyKey?: string | null;
  createdByUserId?: string | null;
}

/**
 * Stock of each restaurant. Every change goes through a movement saved in
 * the same transaction as the new balance, with the restaurant supply row
 * locked, so concurrent movements never lose updates.
 */
@Injectable()
export class RestaurantSuppliesService {
  constructor(
    @Inject(RESTAURANT_SUPPLY_REPOSITORY)
    private readonly restaurantSupplyRepository: RestaurantSupplyRepository,
    @Inject(INVENTORY_MOVEMENT_REPOSITORY)
    private readonly movementRepository: InventoryMovementRepository,
    @Inject(TENANT_LOOKUP) private readonly organizationLookup: TenantLookup,
    @Inject(TRANSACTION_RUNNER) private readonly transactionRunner: TransactionRunner,
    private readonly suppliesService: SuppliesService,
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
  ) {}

  /**
   * A restaurant starts using a supply of its organization (stock 0): an
   * existing master supply (`supplyId`) or a new one (`supply`), which is
   * then created in the same transaction.
   */
  async enable(input: {
    restaurantId: string;
    supplyId?: string;
    supply?: Omit<CreateSupplyInput, 'organizationId'>;
    minimumQuantity?: number;
    supplier?: string | null;
  }): Promise<RestaurantSupplyView> {
    const { supplyId, supply: newSupply, ...settings } = input;
    if (Boolean(supplyId) === Boolean(newSupply)) {
      throw new ValidationDomainError('Indica supplyId (insumo existente) o supply (nuevo), uno de los dos');
    }
    const organizationId = (await this.organizationLookup.findRestaurant(input.restaurantId))?.organizationId ?? null;
    if (!organizationId) {
      throw new RestaurantReferenceNotFoundError(input.restaurantId);
    }
    const supply = newSupply
      ? await this.suppliesService.prepare({ ...newSupply, organizationId })
      : await this.suppliesService.findOne(supplyId!);
    if (!supply.isActive) {
      throw new InactiveSupplyError(supply.id);
    }
    if (organizationId !== supply.organizationId) {
      throw new SupplyFromAnotherOrganizationError();
    }
    if (!newSupply && (await this.restaurantSupplyRepository.find(input.restaurantId, supply.id))) {
      throw new DuplicateRestaurantSupplyError();
    }
    return this.transactionRunner.run(async (tx) => {
      const saved = newSupply ? await this.suppliesService.save(supply, tx) : supply;
      const restaurantSupply = await this.restaurantSupplyRepository.save(
        RestaurantSupply.enable({ id: randomUUID(), ...settings, supplyId: saved.id }),
        tx,
      );
      return { restaurantSupply, supply: saved };
    });
  }

  async findPage(
    filter: RestaurantSupplyFilter,
    page: PageRequest,
  ): Promise<Page<RestaurantSupplyView>> {
    const result = await this.restaurantSupplyRepository.findPage(filter, page);
    const supplies = await this.suppliesService.findByIds([
      ...new Set(result.items.map((item) => item.supplyId)),
    ]);
    const byId = new Map(supplies.map((supply) => [supply.id, supply]));
    return {
      ...result,
      items: result.items.map((restaurantSupply) => ({
        restaurantSupply,
        supply: byId.get(restaurantSupply.supplyId) as Supply,
      })),
    };
  }

  async findOne(id: string): Promise<RestaurantSupplyView> {
    const restaurantSupply = await this.restaurantSupplyRepository.findById(id);
    if (!restaurantSupply) {
      throw new RestaurantSupplyNotFoundError(id);
    }
    return { restaurantSupply, supply: await this.suppliesService.findOne(restaurantSupply.supplyId) };
  }

  /** Minimum and active flag only; the stock changes through movements. */
  async configure(
    id: string,
    input: RestaurantSupplySettings,
  ): Promise<RestaurantSupplyView> {
    const { restaurantSupply, supply } = await this.findOne(id);
    restaurantSupply.configure(input);
    return {
      restaurantSupply: await this.restaurantSupplyRepository.save(restaurantSupply),
      supply,
    };
  }

  /** Logical delete: the restaurant keeps the stock history. */
  async deactivate(id: string): Promise<void> {
    await this.configure(id, { isActive: false });
  }

  /**
   * A purchase may also update the restaurant's usual `supplier` and, with
   * `registerExpense`, record its cost (quantity × unit cost) as an expense
   * in finance, in the same transaction and linked to the movement.
   */
  async registerMovement(
    id: string,
    input: MovementAuthor & {
      type: ManualMovementType;
      quantity: number;
      unitCost?: number | null;
      supplier?: string | null;
      registerExpense?: { categoryId: string; paymentMethod?: PaymentMethod | null };
    },
  ): Promise<MovementResult> {
    const { registerExpense } = input;
    if (registerExpense && (input.type !== MovementTypeCode.PURCHASE || !input.unitCost)) {
      throw new ValidationDomainError(
        'Solo una compra con costo unitario puede registrarse como gasto',
      );
    }
    const { supply } = await this.findOne(id);
    return this.runMovement(
      id,
      input,
      (restaurantSupply, context) => {
        if (input.supplier !== undefined && input.type === MovementTypeCode.PURCHASE) {
          restaurantSupply.configure({ supplier: input.supplier });
        }
        return restaurantSupply.register(input.type, input.quantity, {
          ...context,
          unitCost: input.unitCost,
        });
      },
      registerExpense &&
        ((restaurantSupply, movement, tx) =>
          this.eventBus.publish(
            new SupplyPurchased(
              restaurantSupply.restaurantId,
              movement.id,
              Money.of(input.unitCost!).times(input.quantity).amount,
              `Compra de ${supply.name}`,
              input.createdByUserId ?? null,
              {
                categoryId: registerExpense.categoryId,
                paymentMethod: registerExpense.paymentMethod ?? null,
              },
            ),
            tx,
          )),
    );
  }

  /** Physical count: the backend computes and records the difference. */
  count(id: string, input: MovementAuthor & { countedQuantity: number }): Promise<MovementResult> {
    return this.runMovement(id, input, (restaurantSupply, context) =>
      restaurantSupply.count(input.countedQuantity, context),
    );
  }

  /** Corrects a wrong movement with an opposite one; the original stays untouched. */
  async reverse(movementId: string, input: MovementAuthor): Promise<MovementResult> {
    const original = await this.movementRepository.findById(movementId);
    if (!original) {
      throw new MovementNotFoundError(movementId);
    }
    return this.runMovement(
      original.restaurantSupplyId,
      input,
      async (restaurantSupply, context, tx) => {
        if (await this.movementRepository.findReversalOf(original.id, tx)) {
          throw new MovementAlreadyReversedError();
        }
        return restaurantSupply.reverse(original, context);
      },
    );
  }

  async findMovement(id: string): Promise<InventoryMovement> {
    const movement = await this.movementRepository.findById(id);
    if (!movement) {
      throw new MovementNotFoundError(id);
    }
    return movement;
  }

  /** Movements of every supply of the restaurant (the stock screen's history). */
  async listRestaurantMovements(
    filter: Omit<RestaurantMovementFilter, 'timeZone'>,
    page: PageRequest,
  ): Promise<Page<InventoryMovement>> {
    const restaurant = await this.organizationLookup.findRestaurant(filter.restaurantId);
    if (!restaurant) {
      throw new RestaurantReferenceNotFoundError(filter.restaurantId);
    }
    return this.movementRepository.findByRestaurant(
      { ...filter, timeZone: restaurant.timeZone },
      page,
    );
  }

  async listMovements(id: string, page: PageRequest): Promise<Page<InventoryMovement>> {
    await this.findOne(id);
    return this.movementRepository.findByRestaurantSupply(id, page);
  }

  /**
   * Locks the balance, honours the idempotency key, applies the movement
   * and saves balance and movement together.
   */
  private async runMovement(
    id: string,
    author: MovementAuthor,
    build: (
      restaurantSupply: RestaurantSupply,
      context: MovementContext,
      tx: TransactionContext,
    ) => InventoryMovement | null | Promise<InventoryMovement | null>,
    /** Runs after a new movement is saved, in the same transaction. */
    onApplied?: (
      restaurantSupply: RestaurantSupply,
      movement: InventoryMovement,
      tx: TransactionContext,
    ) => Promise<void>,
  ): Promise<MovementResult> {
    const idempotencyKey = author.idempotencyKey?.trim() || null;
    const { movement, created } = await this.transactionRunner.run(async (tx) => {
      const restaurantSupply = await this.restaurantSupplyRepository.findByIdForUpdate(id, tx);
      if (!restaurantSupply) {
        throw new RestaurantSupplyNotFoundError(id);
      }
      if (idempotencyKey) {
        const previous = await this.movementRepository.findByIdempotencyKey(
          id,
          idempotencyKey,
          tx,
        );
        if (previous) {
          return { movement: previous, created: false };
        }
      }
      if (!restaurantSupply.isActive) {
        throw new InactiveSupplyError(id);
      }
      const applied = await build(
        restaurantSupply,
        {
          id: randomUUID(),
          notes: author.notes,
          idempotencyKey,
          createdByUserId: author.createdByUserId,
        },
        tx,
      );
      if (applied) {
        await this.restaurantSupplyRepository.save(restaurantSupply, tx);
        await this.movementRepository.insert(applied, tx);
        await onApplied?.(restaurantSupply, applied, tx);
      }
      return { movement: applied, created: applied !== null };
    });
    return { view: await this.findOne(id), movement, created };
  }
}
