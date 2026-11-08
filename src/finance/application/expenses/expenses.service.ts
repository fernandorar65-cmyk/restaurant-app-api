import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import type { PaymentMethod } from '../../../common/domain/payment-method.enum.js';
import { BusinessDate } from '../../../common/domain/value-objects/business-date.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';
import { Expense } from '../../domain/entities/expense.entity.js';
import type { ExpenseDetails } from '../../domain/entities/expense.entity.js';
import {
  CategoryFromAnotherOrganizationError,
  ExpenseNotFoundError,
  InactiveExpenseCategoryError,
  RestaurantReferenceNotFoundError,
} from '../../domain/exceptions/finance.errors.js';
import { EXPENSE_REPOSITORY } from '../../domain/repositories/expense.repository.js';
import type {
  ExpenseFilter,
  ExpenseRepository,
} from '../../domain/repositories/expense.repository.js';
import { ExpenseCategoriesService } from '../expense-categories/expense-categories.service.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type {
  TenantLookup,
  TenantRestaurant,
} from '../../../common/application/ports/tenant-lookup.port.js';

export interface RegisterExpenseInput extends ExpenseDetails {
  restaurantId: string;
  categoryId: string;
  description: string;
  amount: number;
  expenseDate: string;
}

@Injectable()
export class ExpensesService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenseRepository: ExpenseRepository,
    @Inject(TENANT_LOOKUP)
    private readonly organizationLookup: TenantLookup,
    private readonly categoriesService: ExpenseCategoriesService,
  ) {}

  async register(
    input: RegisterExpenseInput,
    registeredByUserId: string | null,
  ): Promise<Expense> {
    await this.assertCategoryFits(input.categoryId, input.restaurantId);
    return this.expenseRepository.save(
      Expense.register({ ...input, id: randomUUID(), registeredByUserId }),
    );
  }

  /**
   * The cost of a stock purchase (inventory), dated today in the restaurant's
   * time zone and linked to its movement. Runs in the purchase's transaction.
   */
  async registerForPurchase(
    input: {
      restaurantId: string;
      categoryId: string;
      inventoryMovementId: string;
      description: string;
      amount: number;
      paymentMethod: PaymentMethod | null;
      registeredByUserId: string | null;
    },
    tx: TransactionContext,
  ): Promise<Expense> {
    const restaurant = await this.assertCategoryFits(
      input.categoryId,
      input.restaurantId,
    );
    return this.expenseRepository.save(
      Expense.register({
        ...input,
        id: randomUUID(),
        expenseDate: BusinessDate.today(restaurant.timeZone).value,
      }),
      tx,
    );
  }

  findPage(filter: ExpenseFilter, page: PageRequest): Promise<Page<Expense>> {
    return this.expenseRepository.findPage(filter, page);
  }

  async findOne(id: string): Promise<Expense> {
    const expense = await this.expenseRepository.findById(id);
    if (!expense) {
      throw new ExpenseNotFoundError(id);
    }
    return expense;
  }

  async update(id: string, input: ExpenseDetails): Promise<Expense> {
    const expense = await this.findOne(id);
    if (input.categoryId) {
      await this.assertCategoryFits(input.categoryId, expense.restaurantId);
    }
    expense.update(input);
    return this.expenseRepository.save(expense);
  }

  /** Voided expenses stay on record but no longer count in any total. */
  async void(id: string): Promise<Expense> {
    const expense = await this.findOne(id);
    expense.void();
    return this.expenseRepository.save(expense);
  }

  private async assertCategoryFits(
    categoryId: string,
    restaurantId: string,
  ): Promise<TenantRestaurant> {
    const restaurant = await this.organizationLookup.findRestaurant(restaurantId);
    if (!restaurant) {
      throw new RestaurantReferenceNotFoundError(restaurantId);
    }
    const category = await this.categoriesService.findOne(categoryId);
    if (category.organizationId !== restaurant.organizationId) {
      throw new CategoryFromAnotherOrganizationError();
    }
    if (!category.isActive) {
      throw new InactiveExpenseCategoryError();
    }
    return restaurant;
  }
}
