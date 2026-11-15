import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { PaymentMethod } from '../../../../common/domain/payment-method.enum.js';
import {
  groupBy,
  sumAmounts,
} from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { ExpenseStatus } from '../../../domain/enums/expense-status.enum.js';
import type {
  DailyExpenseTotals,
  DatedExpenseTotals,
} from '../../../domain/repositories/expense.repository.js';
import { ExpenseOrmEntity } from '../typeorm/entities/expense.orm-entity.js';
import { TypeOrmExpenseRepository } from '../typeorm/repositories/typeorm-expense.repository.js';

/** TypeOrmExpenseRepository on Azure Table: the SUM/COUNT reports in memory. */
@Injectable()
export class TableExpenseRepository extends TypeOrmExpenseRepository {
  constructor(
    @InjectRepository(ExpenseOrmEntity)
    repository: Repository<ExpenseOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  private get expenses() {
    return this.manager.getRepository(ExpenseOrmEntity);
  }

  override async dailyTotals(
    restaurantId: string,
    businessDate: string,
  ): Promise<DailyExpenseTotals> {
    const rows = await this.expenses.find({
      where: {
        restaurantId,
        expenseDate: businessDate,
        status: ExpenseStatus.REGISTERED,
      },
    });
    return totalsOf(rows);
  }

  override async totalsByDate(
    restaurantId: string,
    from: string,
    to: string,
  ): Promise<DatedExpenseTotals[]> {
    const rows = await this.expenses.find({
      where: {
        restaurantId,
        expenseDate: Between(from, to),
        status: ExpenseStatus.REGISTERED,
      },
    });
    // GROUP BY expense_date ORDER BY expense_date.
    return [...groupBy(rows, (row) => row.expenseDate).entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([businessDate, group]) => ({ businessDate, ...totalsOf(group) }));
  }

  override async countByCategory(
    categoryIds: string[],
  ): Promise<Map<string, number>> {
    if (categoryIds.length === 0) {
      return new Map();
    }
    const rows = await this.expenses.find({
      where: { categoryId: In(categoryIds), status: ExpenseStatus.REGISTERED },
    });
    return new Map(
      [...groupBy(rows, (row) => row.categoryId).entries()].map(
        ([categoryId, group]) => [categoryId, group.length],
      ),
    );
  }
}

/** SUM(amount) and SUM(amount) FILTER (WHERE payment_method = 'CASH'), 0 when empty. */
function totalsOf(rows: ExpenseOrmEntity[]): DailyExpenseTotals {
  return {
    total: sumAmounts(rows.map((row) => row.amount)),
    cash: sumAmounts(
      rows
        .filter((row) => row.paymentMethod === PaymentMethod.CASH)
        .map((row) => row.amount),
    ),
  };
}
