import { randomUUID } from 'node:crypto';
import { EntityNotFoundError } from 'typeorm';
import type {
  DeepPartial,
  EntityMetadata,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  ObjectLiteral,
} from 'typeorm';
import { decodeRow, encodeRow, primaryKeyOf, rowKey } from './table-codec.js';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata.js';
import { constraintError, SQLSTATE, unsupported } from './table-errors.js';
import type { TableManager } from './table-manager.js';
import {
  loadRelations,
  matchesWhere,
  primaryKeyLookup,
  pushdownFilter,
  relationTree,
  sortRows,
} from './table-query.js';
import type { RowReader } from './table-query.js';
import { isStatus, storedProperties } from './table-store.js';
import type { TableTransaction } from './table-transaction.js';

type Criteria<T> = string | number | string[] | FindOptionsWhere<T>;

type StoredRow = NonNullable<Awaited<ReturnType<TableManager['store']['get']>>>;

interface DeletePlan {
  deletes: Map<
    string,
    { metadata: EntityMetadata; key: string; stored: StoredRow }
  >;
  clears: {
    metadata: EntityMetadata;
    key: string;
    columns: ColumnMetadata[];
  }[];
  restricts: {
    owner: EntityMetadata;
    key: string;
    constraint: string;
    table: string;
  }[];
}

const NOW_DEFAULTS = /^(now\(\)|current_timestamp)$/i;

/**
 * The part of TypeORM's Repository API this app uses, over Azure Table
 * Storage: find/findOne/findAndCount with where operators, relations,
 * order and paging; save/insert/update/delete with generated columns,
 * defaults, versions and the relational rules (unique, foreign keys).
 */
export class TableRepository<T extends ObjectLiteral> {
  constructor(
    readonly manager: TableManager,
    readonly metadata: EntityMetadata,
  ) {}

  get target() {
    return this.metadata.target;
  }

  private get table(): string {
    return this.metadata.tableName;
  }

  // ---------------------------------------------------------------- reads

  async find(options: FindManyOptions<T> = {}): Promise<T[]> {
    const reader = this.manager.reader();
    const where = options.where as unknown;
    const key = primaryKeyLookup(this.metadata, where);
    const candidates = key
      ? [await reader.byKey(this.metadata, key)].filter(
          (row): row is ObjectLiteral => row !== null,
        )
      : await reader.scan(this.metadata, pushdownFilter(this.metadata, where));
    const matching: ObjectLiteral[] = [];
    for (const row of candidates) {
      if (await matchesWhere(reader, this.metadata, row, where)) {
        matching.push(row);
      }
    }
    const order = options.order as Record<string, unknown> | undefined;
    const sorted = sortRows(this.metadata, matching, order);
    const skip = options.skip ?? 0;
    const take = options.take;
    const page = sorted.slice(
      skip,
      take === undefined ? undefined : skip + take,
    );
    await loadRelations(
      reader,
      this.metadata,
      page,
      relationTree(options.relations),
      order,
    );
    return page as T[];
  }

  async findOne(options: FindOneOptions<T>): Promise<T | null> {
    return (await this.find({ ...options, take: 1 }))[0] ?? null;
  }

  async findOneOrFail(options: FindOneOptions<T>): Promise<T> {
    const found = await this.findOne(options);
    if (!found) {
      throw new EntityNotFoundError(this.metadata.target, options.where);
    }
    return found;
  }

  findOneByOrFail(
    where: FindOptionsWhere<T> | FindOptionsWhere<T>[],
  ): Promise<T> {
    return this.findOneOrFail({ where });
  }

  findOneBy(
    where: FindOptionsWhere<T> | FindOptionsWhere<T>[],
  ): Promise<T | null> {
    return this.findOne({ where });
  }

  findBy(where: FindOptionsWhere<T> | FindOptionsWhere<T>[]): Promise<T[]> {
    return this.find({ where });
  }

  async findAndCount(options: FindManyOptions<T> = {}): Promise<[T[], number]> {
    const all = await this.find({
      ...options,
      skip: undefined,
      take: undefined,
      relations: undefined,
    });
    const skip = options.skip ?? 0;
    const page = all.slice(
      skip,
      options.take === undefined ? undefined : skip + options.take,
    );
    await loadRelations(
      this.manager.reader(),
      this.metadata,
      page,
      relationTree(options.relations),
      options.order as Record<string, unknown> | undefined,
    );
    return [page, all.length];
  }

  async count(options: FindManyOptions<T> = {}): Promise<number> {
    return (await this.find({ ...options, relations: undefined })).length;
  }

  async exists(options: FindManyOptions<T> = {}): Promise<boolean> {
    return (
      (await this.find({ ...options, take: 1, relations: undefined })).length >
      0
    );
  }

  exist(options: FindManyOptions<T> = {}): Promise<boolean> {
    return this.exists(options);
  }

  existsBy(
    where: FindOptionsWhere<T> | FindOptionsWhere<T>[],
  ): Promise<boolean> {
    return this.exists({ where });
  }

  create(plain: DeepPartial<T> = {} as DeepPartial<T>): T {
    return Object.assign(this.metadata.create() as T, plain);
  }

  merge(target: T, ...sources: DeepPartial<T>[]): T {
    return Object.assign(target, ...sources);
  }

  // ---------------------------------------------------------------- writes

  async save<E extends DeepPartial<T> | DeepPartial<T>[]>(
    entity: E,
  ): Promise<E> {
    if (Array.isArray(entity)) {
      for (const item of entity) {
        await this.save(item as DeepPartial<T>);
      }
      return entity;
    }
    const row = entity as unknown as T;
    await this.manager.atomic(async (tx) => {
      this.generatePrimaryKey(row);
      const key = this.keyOf(row);
      const stored = key ? await this.manager.store.get(this.table, key) : null;
      if (stored) {
        await this.updateRow(tx, stored, row);
      } else {
        await this.insertRow(tx, row);
      }
    });
    return entity;
  }

  async insert(entity: DeepPartial<T> | DeepPartial<T>[]): Promise<{
    identifiers: ObjectLiteral[];
    generatedMaps: ObjectLiteral[];
    raw: ObjectLiteral[];
  }> {
    const rows = (Array.isArray(entity) ? entity : [entity]) as unknown as T[];
    await this.manager.atomic(async (tx) => {
      for (const row of rows) {
        this.generatePrimaryKey(row);
        await this.insertRow(tx, row);
      }
    });
    const identifiers = rows.map((row) =>
      Object.fromEntries(
        this.metadata.primaryColumns.map((column) => [
          column.propertyName,
          column.getEntityValue(row) as unknown,
        ]),
      ),
    );
    return { identifiers, generatedMaps: identifiers, raw: identifiers };
  }

  async update(
    criteria: Criteria<T>,
    partial: DeepPartial<T>,
  ): Promise<{
    affected: number;
    raw: ObjectLiteral[];
    generatedMaps: ObjectLiteral[];
  }> {
    const rows = await this.rowsFor(criteria);
    let affected = 0;
    await this.manager.atomic(async (tx) => {
      for (const row of rows) {
        const stored = await this.manager.store.get(
          this.table,
          this.keyOf(row)!,
        );
        // Re-check the WHERE on the row we are about to replace (its etag
        // guards the write): as in Postgres, a row someone changed in the
        // meantime (e.g. its version) no longer matches and isn't updated.
        if (
          !stored ||
          !(await this.stillMatches(
            criteria,
            decodeRow<T>(this.metadata, storedProperties(stored)),
          ))
        ) {
          continue;
        }
        const changes = Object.fromEntries(
          Object.entries(partial as Record<string, unknown>).map(
            ([key, value]) => [
              key,
              typeof value === 'function'
                ? evaluateRaw(value as () => string)
                : value,
            ],
          ),
        );
        const versionColumn = this.metadata.versionColumn;
        const updated = Object.assign(
          decodeRow<T>(this.metadata, storedProperties(stored)),
          changes,
        );
        if (versionColumn && !(versionColumn.propertyName in changes)) {
          // TypeORM's UPDATE bumps the version column too.
          versionColumn.setEntityValue(
            updated,
            Number(versionColumn.getEntityValue(updated) ?? 0) + 1,
          );
        }
        await this.updateRow(tx, stored, updated, { bumpVersion: false });
        affected++;
      }
    });
    return { affected, raw: [], generatedMaps: [] };
  }

  private async stillMatches(criteria: Criteria<T>, row: T): Promise<boolean> {
    if (typeof criteria !== 'object' || Array.isArray(criteria)) {
      return true;
    }
    return matchesWhere(this.manager.reader(), this.metadata, row, criteria);
  }

  async delete(
    criteria: Criteria<T>,
  ): Promise<{ affected: number; raw: ObjectLiteral[] }> {
    const rows = await this.rowsFor(criteria);
    let affected = 0;
    await this.manager.atomic(async (tx) => {
      for (const row of rows) {
        if (await this.deleteRow(tx, row)) {
          affected++;
        }
      }
    });
    return { affected, raw: [] };
  }

  /** SELECT ... FOR UPDATE of one row, held until the transaction ends. */
  async lockRow(id: unknown): Promise<void> {
    if (this.manager.transactionState) {
      await this.manager.transactionState.lock(this.table, rowKey([id]));
    }
  }

  /**
   * Only `INSERT ... ON CONFLICT DO NOTHING` is supported:
   * createQueryBuilder().insert().values(rows).orIgnore()[.returning()].execute().
   * Any other query builder use needs an Azure Table implementation.
   */
  createQueryBuilder(): TableInsertBuilder<T> {
    return new TableInsertBuilder(this);
  }

  /** Inserts each row; with ignoreConflicts a duplicate is skipped, not an error. */
  async insertMany(rows: T[], ignoreConflicts: boolean): Promise<T[]> {
    const inserted: T[] = [];
    await this.manager.atomic(async (tx) => {
      for (const row of rows) {
        this.generatePrimaryKey(row);
        const mark = tx.mark();
        try {
          await this.insertRow(tx, row);
          inserted.push(row);
        } catch (error) {
          const code = (error as { driverError?: { code?: string } })
            .driverError?.code;
          if (!ignoreConflicts || code !== SQLSTATE.uniqueViolation) {
            throw error;
          }
          await tx.rollbackTo(mark);
        }
      }
    });
    return inserted;
  }

  query(): never {
    throw unsupported('SQL directo (query)', this.table);
  }

  // ---------------------------------------------------------------- internals

  private keyOf(row: ObjectLiteral): string | null {
    const values = primaryKeyOf(this.metadata, row);
    return values.some((value) => value === null || value === undefined)
      ? null
      : rowKey(values);
  }

  private generatePrimaryKey(row: ObjectLiteral): void {
    for (const column of this.metadata.primaryColumns) {
      if (
        column.isGenerated &&
        column.generationStrategy === 'uuid' &&
        (column.getEntityValue(row) === undefined ||
          column.getEntityValue(row) === null)
      ) {
        column.setEntityValue(row, randomUUID());
      }
    }
  }

  private async insertRow(
    tx: TableTransaction,
    row: ObjectLiteral,
  ): Promise<void> {
    const now = new Date();
    for (const column of this.metadata.columns) {
      const value = column.getEntityValue(row) as unknown;
      if (column.isCreateDate || column.isUpdateDate) {
        if (value === undefined || value === null) {
          column.setEntityValue(row, now);
        }
      } else if (column.isVersion) {
        column.setEntityValue(row, 1);
      } else if (value === undefined) {
        const fallback = defaultValue(column.default, now);
        column.setEntityValue(row, fallback === undefined ? null : fallback);
      }
    }
    const key = this.keyOf(row);
    if (!key) {
      throw new Error(`${this.table}: primary key missing`);
    }
    await this.manager.integrity.checkForeignKeys(this.metadata, null, row);
    await this.manager.integrity.syncUniqueGuards(tx, this.metadata, null, row);
    try {
      await tx.create(this.table, key, encodeRow(this.metadata, row));
    } catch (error) {
      if (isStatus(error, 409)) {
        throw constraintError(
          SQLSTATE.uniqueViolation,
          this.table,
          `PK_${this.table}`,
          `duplicate key value violates unique constraint "PK_${this.table}"`,
        );
      }
      throw error;
    }
  }

  private async updateRow(
    tx: TableTransaction,
    stored: StoredRow,
    changes: ObjectLiteral,
    options: { bumpVersion?: boolean } = {},
  ): Promise<void> {
    const beforeProperties = storedProperties(stored);
    const before = decodeRow<T>(this.metadata, beforeProperties);
    const after = decodeRow<T>(this.metadata, beforeProperties);
    for (const column of this.metadata.columns) {
      const value = column.getEntityValue(changes) as unknown;
      if (value !== undefined) {
        column.setEntityValue(after, value);
      }
    }
    if (this.metadata.updateDateColumn) {
      this.metadata.updateDateColumn.setEntityValue(after, new Date());
    }
    const versionColumn = this.metadata.versionColumn;
    if (versionColumn && options.bumpVersion !== false) {
      versionColumn.setEntityValue(
        after,
        Number(versionColumn.getEntityValue(before) ?? 0) + 1,
      );
    }
    await this.manager.integrity.checkForeignKeys(this.metadata, before, after);
    await this.manager.integrity.syncUniqueGuards(
      tx,
      this.metadata,
      before,
      after,
    );
    await tx.replace(
      this.table,
      this.keyOf(after)!,
      encodeRow(this.metadata, after),
      beforeProperties,
      stored.etag,
    );
    // Like TypeORM, the saved object ends up with every column's value.
    for (const column of this.metadata.columns) {
      column.setEntityValue(changes, column.getEntityValue(after));
    }
  }

  /**
   * DELETE with the referential actions of every foreign key pointing here.
   * Like Postgres, the whole cascade is planned first and a referencing
   * row only blocks the delete (NO ACTION / RESTRICT) if it survives it:
   * deleting an organization also deletes a category and its subcategory.
   */
  private async deleteRow(
    tx: TableTransaction,
    row: ObjectLiteral,
  ): Promise<boolean> {
    const key = this.keyOf(row)!;
    const stored = await this.manager.store.get(this.table, key);
    if (!stored) {
      return false;
    }
    const plan: DeletePlan = { deletes: new Map(), clears: [], restricts: [] };
    await this.planDelete(this.metadata, key, stored, plan);
    const doomed = (metadata: EntityMetadata, rowKeyValue: string) =>
      plan.deletes.has(`${metadata.tableName}/${rowKeyValue}`);
    for (const restrict of plan.restricts) {
      if (!doomed(restrict.owner, restrict.key)) {
        throw constraintError(
          SQLSTATE.foreignKeyViolation,
          restrict.owner.tableName,
          restrict.constraint,
          `update or delete on table "${restrict.table}" violates foreign key constraint "${restrict.constraint}" on table "${restrict.owner.tableName}"`,
        );
      }
    }
    for (const clear of plan.clears) {
      if (doomed(clear.metadata, clear.key)) {
        continue;
      }
      const childStored = await this.manager.store.get(
        clear.metadata.tableName,
        clear.key,
      );
      if (childStored) {
        await this.manager
          .getRepository(clear.metadata.target)
          .updateRow(
            tx,
            childStored,
            Object.fromEntries(
              clear.columns.map((column) => [column.propertyName, null]),
            ),
          );
      }
    }
    for (const target of plan.deletes.values()) {
      const properties = storedProperties(target.stored);
      await this.manager.integrity.syncUniqueGuards(
        tx,
        target.metadata,
        decodeRow(target.metadata, properties),
        null,
      );
      await tx.delete(
        target.metadata.tableName,
        target.key,
        properties,
        target.stored.etag,
      );
    }
    return true;
  }

  /** Collects the row, its cascade closure, SET NULLs and blocking references. */
  private async planDelete(
    metadata: EntityMetadata,
    key: string,
    stored: StoredRow,
    plan: DeletePlan,
  ): Promise<void> {
    const id = `${metadata.tableName}/${key}`;
    if (plan.deletes.has(id)) {
      return;
    }
    plan.deletes.set(id, { metadata, key, stored });
    const current = decodeRow(metadata, storedProperties(stored));
    for (const dependent of await this.manager.integrity.dependents(
      metadata,
      current,
    )) {
      for (const properties of dependent.rows) {
        const childKey = rowKey(
          primaryKeyOf(dependent.owner, decodeRow(dependent.owner, properties)),
        );
        if (dependent.action === 'CASCADE') {
          const child = await this.manager.store.get(
            dependent.owner.tableName,
            childKey,
          );
          if (child) {
            await this.planDelete(dependent.owner, childKey, child, plan);
          }
        } else if (dependent.action === 'SET NULL') {
          plan.clears.push({
            metadata: dependent.owner,
            key: childKey,
            columns: dependent.columns,
          });
        } else {
          plan.restricts.push({
            owner: dependent.owner,
            key: childKey,
            constraint: dependent.constraint,
            table: metadata.tableName,
          });
        }
      }
    }
  }

  private async rowsFor(criteria: Criteria<T>): Promise<T[]> {
    if (typeof criteria === 'string' || typeof criteria === 'number') {
      return this.find({ where: this.byPrimary(criteria) });
    }
    if (Array.isArray(criteria)) {
      const rows: T[] = [];
      for (const id of criteria) {
        rows.push(...(await this.find({ where: this.byPrimary(id) })));
      }
      return rows;
    }
    return this.find({ where: criteria });
  }

  private byPrimary(id: string | number): FindOptionsWhere<T> {
    const [primary] = this.metadata.primaryColumns;
    return { [primary.propertyName]: id } as FindOptionsWhere<T>;
  }
}

/** The INSERT-only query builder (see TableRepository.createQueryBuilder). */
export class TableInsertBuilder<T extends ObjectLiteral> {
  private rows: T[] = [];
  private ignoreConflicts = false;
  private started = false;

  constructor(private readonly repository: TableRepository<T>) {}

  insert(): this {
    this.started = true;
    return this;
  }

  values(values: DeepPartial<T> | DeepPartial<T>[]): this {
    this.rows = (Array.isArray(values) ? values : [values]).map((value) =>
      this.repository.create(value),
    );
    return this;
  }

  orIgnore(): this {
    this.ignoreConflicts = true;
    return this;
  }

  returning(): this {
    return this;
  }

  async execute(): Promise<{
    raw: ObjectLiteral[];
    identifiers: ObjectLiteral[];
  }> {
    if (!this.started) {
      throw unsupported(
        'Un query builder que no es INSERT',
        this.repository.metadata.tableName,
      );
    }
    const inserted = await this.repository.insertMany(
      this.rows,
      this.ignoreConflicts,
    );
    const identifiers = inserted.map((row) =>
      Object.fromEntries(
        this.repository.metadata.primaryColumns.map((column) => [
          column.propertyName,
          column.getEntityValue(row) as unknown,
        ]),
      ),
    );
    return { raw: identifiers, identifiers };
  }

  // Anything else (select, where, joins, locks...) is a SELECT/UPDATE.
  select(): never {
    throw unsupported(
      'createQueryBuilder().select',
      this.repository.metadata.tableName,
    );
  }

  update(): never {
    throw unsupported(
      'createQueryBuilder().update',
      this.repository.metadata.tableName,
    );
  }

  delete(): never {
    throw unsupported(
      'createQueryBuilder().delete',
      this.repository.metadata.tableName,
    );
  }
}

/** Column default as a value: literals, now(), '{}' arrays and JSON. */
function defaultValue(value: unknown, now: Date): unknown {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'function') {
    return value;
  }
  const sql = String((value as () => unknown)()).trim();
  if (NOW_DEFAULTS.test(sql)) {
    return now;
  }
  if (sql === "'{}'") {
    return [];
  }
  if (sql === "'{}'::jsonb") {
    return {};
  }
  return undefined;
}

/** `() => 'CURRENT_TIMESTAMP'` style raw values of UPDATE ... SET. */
function evaluateRaw(value: () => string): unknown {
  const sql = String(value()).trim();
  if (NOW_DEFAULTS.test(sql)) {
    return new Date();
  }
  throw new Error(`Raw SQL value "${sql}" is not supported on azure-table`);
}

export type { RowReader };
