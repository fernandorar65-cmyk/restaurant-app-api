import type { EntityMetadata, EntityTarget, ObjectLiteral } from 'typeorm';
import { decodeRow, rowKey } from './table-codec.js';
import { TableIntegrity } from './table-integrity.js';
import type { RowReader } from './table-query.js';
import { TableRepository } from './table-repository.js';
import type { TableSchema } from './table-schema.js';
import { storedProperties, SYSTEM_TABLES } from './table-store.js';
import type { TableStore } from './table-store.js';
import { TableTransaction } from './table-transaction.js';

type Work<R> = (manager: TableManager) => Promise<R>;

/**
 * Stand-in for TypeORM's EntityManager over Azure Table Storage: hands out
 * repositories and runs transactions (see TableTransaction). A manager
 * created by `transaction()` binds every repository it hands out to it.
 */
export class TableManager {
  readonly integrity: TableIntegrity;
  private readonly repositories = new Map<
    unknown,
    TableRepository<ObjectLiteral>
  >();

  constructor(
    readonly schema: TableSchema,
    readonly store: TableStore,
    readonly transactionState?: TableTransaction,
    integrity?: TableIntegrity,
  ) {
    this.integrity = integrity ?? new TableIntegrity(schema, store);
  }

  /** Physical tables this schema needs (one per entity + system tables). */
  get tables(): string[] {
    return [
      ...this.schema.all.map((metadata) => metadata.tableName),
      ...Object.values(SYSTEM_TABLES),
    ];
  }

  getRepository<T extends ObjectLiteral>(
    target: EntityTarget<T>,
  ): TableRepository<T> {
    const metadata = this.schema.metadata(target);
    let repository = this.repositories.get(metadata.target);
    if (!repository) {
      repository = new TableRepository<ObjectLiteral>(this, metadata);
      this.repositories.set(metadata.target, repository);
    }
    return repository as unknown as TableRepository<T>;
  }

  /** `transaction(work)` or `transaction(isolationLevel, work)`, as TypeORM. */
  async transaction<R>(first: Work<R> | string, second?: Work<R>): Promise<R> {
    const work = (typeof first === 'function' ? first : second)!;
    if (this.transactionState) {
      return work(this);
    }
    const state = new TableTransaction(this.store);
    try {
      const result = await work(
        new TableManager(this.schema, this.store, state, this.integrity),
      );
      await state.commit();
      return result;
    } catch (error) {
      await state.rollback();
      throw error;
    }
  }

  /** Runs a multi-step write atomically: within the open transaction or its own. */
  async atomic<R>(work: (tx: TableTransaction) => Promise<R>): Promise<R> {
    if (this.transactionState) {
      return work(this.transactionState);
    }
    return this.transaction((manager) => work(manager.transactionState!));
  }

  /** Row reads for one query, cached so relations load each row once. */
  reader(): RowReader {
    const cache = new Map<string, ObjectLiteral | null>();
    const remember = (metadata: EntityMetadata, row: ObjectLiteral) => {
      const key = `${metadata.tableName}/${rowKey(metadata.primaryColumns.map((c) => c.getEntityValue(row) as unknown))}`;
      if (!cache.has(key)) {
        cache.set(key, row);
      }
      return cache.get(key)!;
    };
    return {
      byKey: async (metadata, key) => {
        const cacheKey = `${metadata.tableName}/${rowKey(key)}`;
        if (!cache.has(cacheKey)) {
          const stored = await this.store.get(metadata.tableName, rowKey(key));
          cache.set(
            cacheKey,
            stored ? decodeRow(metadata, storedProperties(stored)) : null,
          );
        }
        return cache.get(cacheKey) ?? null;
      },
      scan: async (metadata, filter) =>
        (await this.store.list(metadata.tableName, filter)).map((stored) =>
          remember(metadata, decodeRow(metadata, storedProperties(stored))),
        ),
    };
  }
}
