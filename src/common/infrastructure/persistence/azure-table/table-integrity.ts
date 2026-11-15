import type { EntityMetadata, ObjectLiteral } from 'typeorm';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata.js';
import {
  comparable,
  hashKey,
  primaryKeyOf,
  rowKey,
  toDatabaseValue,
} from './table-codec.js';
import { constraintError, SQLSTATE, unsupported } from './table-errors.js';
import type { TableSchema, UniqueRule } from './table-schema.js';
import { isStatus, SYSTEM_TABLES, storedProperties } from './table-store.js';
import type { TableStore } from './table-store.js';
import type { TableTransaction } from './table-transaction.js';

/**
 * Enforces the relational rules the Postgres schema enforces: unique
 * constraints (also partial ones) and foreign keys, including what happens
 * to referencing rows when a row is deleted.
 */
export class TableIntegrity {
  constructor(
    private readonly schema: TableSchema,
    private readonly store: TableStore,
  ) {}

  // ---------------------------------------------------------------- unique

  /**
   * Takes (and releases) the guard rows of every unique constraint the row
   * holds. A guard is created atomically, so two concurrent inserts of the
   * same value can't both win, as with a real unique index.
   */
  async syncUniqueGuards(
    tx: TableTransaction,
    metadata: EntityMetadata,
    before: ObjectLiteral | null,
    after: ObjectLiteral | null,
  ): Promise<void> {
    const owner = rowKey(primaryKeyOf(metadata, (after ?? before)!));
    for (const rule of this.schema.uniques(metadata)) {
      const oldKey = before ? this.guardKey(metadata, rule, before) : null;
      const newKey = after ? this.guardKey(metadata, rule, after) : null;
      if (oldKey === newKey) {
        continue;
      }
      if (newKey) {
        await this.takeGuard(tx, metadata, rule, newKey, owner);
      }
      if (oldKey) {
        const guard = await this.store.get(SYSTEM_TABLES.uniques, oldKey);
        if (guard && storedProperties(guard).owner === owner) {
          await tx.delete(
            SYSTEM_TABLES.uniques,
            oldKey,
            storedProperties(guard),
          );
        }
      }
    }
  }

  private async takeGuard(
    tx: TableTransaction,
    metadata: EntityMetadata,
    rule: UniqueRule,
    key: string,
    owner: string,
  ): Promise<void> {
    const guard = {
      table: metadata.tableName,
      constraint_name: rule.name,
      owner,
    };
    try {
      await tx.create(SYSTEM_TABLES.uniques, key, guard);
      return;
    } catch (error) {
      if (!isStatus(error, 409)) {
        throw error;
      }
    }
    // A guard whose row no longer exists (crash between steps) is stale.
    const existing = await this.store.get(SYSTEM_TABLES.uniques, key);
    const current = existing ? storedProperties(existing) : null;
    const holder = current ? String(current.owner) : '';
    if (
      current &&
      holder !== owner &&
      (await this.store.get(metadata.tableName, holder))
    ) {
      throw constraintError(
        SQLSTATE.uniqueViolation,
        metadata.tableName,
        rule.name,
        `duplicate key value violates unique constraint "${rule.name}"`,
      );
    }
    if (current) {
      await tx.replace(
        SYSTEM_TABLES.uniques,
        key,
        guard,
        current,
        existing!.etag,
      );
    } else {
      await tx.create(SYSTEM_TABLES.uniques, key, guard);
    }
  }

  /** Null when the row doesn't hold the constraint (a NULL or partial miss). */
  private guardKey(
    metadata: EntityMetadata,
    rule: UniqueRule,
    row: ObjectLiteral,
  ): string | null {
    const values = rule.columns.map((column) => normalized(column, row));
    if (values.some((value) => value === null)) {
      return null;
    }
    if (rule.where && !this.satisfies(metadata, row, rule.where)) {
      return null;
    }
    return `${metadata.tableName}.${rule.name}.${hashKey(values)}`;
  }

  /** Evaluates the SQL condition of a partial unique index on a row. */
  private satisfies(
    metadata: EntityMetadata,
    row: ObjectLiteral,
    where: string,
  ): boolean {
    return where
      .split(/\s+AND\s+/i)
      .map((term) => term.trim().replace(/^\(+|\)+$/g, ''))
      .every((term) => {
        const isNull = /^"?(\w+)"?\s+IS\s+(NOT\s+)?NULL$/i.exec(term);
        if (isNull) {
          const value = valueOf(metadata, row, isNull[1]);
          return isNull[2] ? value !== null : value === null;
        }
        const equals = /^"?(\w+)"?\s*=\s*'(.*)'$/.exec(term);
        if (equals) {
          return String(valueOf(metadata, row, equals[1])) === equals[2];
        }
        const negated = /^NOT\s+"?(\w+)"?$/i.exec(term);
        if (negated) {
          return valueOf(metadata, row, negated[1]) !== true;
        }
        const flag = /^"?(\w+)"?$/.exec(term);
        if (flag) {
          return valueOf(metadata, row, flag[1]) === true;
        }
        throw unsupported(`La condición "${term}"`, metadata.tableName);
      });
  }

  // ---------------------------------------------------------------- foreign keys

  /** Every non-null foreign key that changed must point to an existing row. */
  async checkForeignKeys(
    metadata: EntityMetadata,
    before: ObjectLiteral | null,
    after: ObjectLiteral,
  ): Promise<void> {
    for (const foreignKey of metadata.foreignKeys) {
      const values = foreignKey.columns.map(
        (column) => column.getEntityValue(after) as unknown,
      );
      if (values.some((value) => value === null || value === undefined)) {
        continue;
      }
      if (
        before &&
        foreignKey.columns.every(
          (column, i) =>
            comparable(column, column.getEntityValue(before)) ===
            comparable(column, values[i]),
        )
      ) {
        continue;
      }
      const target = foreignKey.referencedEntityMetadata;
      if (!(await this.exists(target, foreignKey.referencedColumns, values))) {
        throw constraintError(
          SQLSTATE.foreignKeyViolation,
          metadata.tableName,
          foreignKey.name,
          `insert or update on table "${metadata.tableName}" violates foreign key constraint "${foreignKey.name}": Key (${foreignKey.columnNames.join(', ')})=(${values.map(String).join(', ')}) is not present in table "${target.tableName}"`,
        );
      }
    }
  }

  private async exists(
    metadata: EntityMetadata,
    columns: ColumnMetadata[],
    values: unknown[],
  ): Promise<boolean> {
    const isPrimary =
      columns.length === metadata.primaryColumns.length &&
      columns.every((column) => column.isPrimary);
    if (isPrimary) {
      const ordered = metadata.primaryColumns.map(
        (primary) => values[columns.indexOf(primary)],
      );
      return (
        (await this.store.get(metadata.tableName, rowKey(ordered))) !== null
      );
    }
    return (await this.referencingRows(metadata, columns, values)).length > 0;
  }

  /**
   * Rows of other tables pointing to `row`, with what their foreign key says
   * to do on delete: CASCADE, SET NULL or (default) refuse.
   */
  async dependents(
    metadata: EntityMetadata,
    row: ObjectLiteral,
  ): Promise<
    {
      owner: EntityMetadata;
      action: 'CASCADE' | 'SET NULL' | 'RESTRICT';
      constraint: string;
      columns: ColumnMetadata[];
      rows: Record<string, unknown>[];
    }[]
  > {
    const result = [];
    for (const { owner, foreignKey } of this.schema.referencing(metadata)) {
      const values = foreignKey.referencedColumns.map(
        (column) => column.getEntityValue(row) as unknown,
      );
      if (values.some((value) => value === null || value === undefined)) {
        continue;
      }
      const rows = await this.referencingRows(
        owner,
        foreignKey.columns,
        values,
      );
      if (rows.length === 0) {
        continue;
      }
      const action = foreignKey.onDelete?.toUpperCase();
      result.push({
        owner,
        action:
          action === 'CASCADE' || action === 'SET NULL'
            ? (action as 'CASCADE' | 'SET NULL')
            : ('RESTRICT' as const),
        constraint: foreignKey.name,
        columns: foreignKey.columns,
        rows,
      });
    }
    return result;
  }

  private async referencingRows(
    metadata: EntityMetadata,
    columns: ColumnMetadata[],
    values: unknown[],
  ): Promise<Record<string, unknown>[]> {
    const filter = columns
      .map(
        (column, i) =>
          `${column.databaseName} eq '${String(values[i]).replace(/'/g, "''")}'`,
      )
      .join(' and ');
    return (await this.store.list(metadata.tableName, filter)).map(
      storedProperties,
    );
  }
}

function normalized(column: ColumnMetadata, row: ObjectLiteral): unknown {
  const value = column.getEntityValue(row) as unknown;
  if (value === null || value === undefined) {
    return null;
  }
  return comparable(
    column,
    column.transformer ? toDatabaseValue(column, value) : value,
  );
}

function valueOf(
  metadata: EntityMetadata,
  row: ObjectLiteral,
  databaseName: string,
): unknown {
  const column = metadata.findColumnWithDatabaseName(databaseName);
  if (!column) {
    throw unsupported(`La columna ${databaseName}`, metadata.tableName);
  }
  return (column.getEntityValue(row) as unknown) ?? null;
}
