import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { constraintError, SQLSTATE } from './table-errors.js';
import { isStatus, SYSTEM_TABLES, storedProperties } from './table-store.js';
import type { TableStore } from './table-store.js';

interface JournalEntry {
  table: string;
  key: string;
  /** Row before the change; null when the change created it. */
  before: Record<string, unknown> | null;
}

const LOCK_TTL_MS = 30_000;
const LOCK_WAIT_MS = 15_000;

/**
 * Unit of work over Azure Table Storage, which has no transactions across
 * tables. Writes go through immediately (later reads see them) and are
 * journaled; if the work fails they are undone in reverse order. Row locks
 * are rows of a locks table, so they also hold across Function instances.
 *
 * Unlike Postgres there is no isolation: concurrent readers can see a
 * transaction's writes before it ends, and a crash in the middle leaves
 * them applied. Fine for the beta, not for production money.
 */
export class TableTransaction {
  readonly id = randomUUID();
  private readonly journal: JournalEntry[] = [];
  private readonly locks = new Set<string>();

  constructor(private readonly store: TableStore) {}

  async create(
    table: string,
    key: string,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.store.create(table, key, properties);
    this.journal.push({ table, key, before: null });
  }

  async replace(
    table: string,
    key: string,
    properties: Record<string, unknown>,
    before: Record<string, unknown>,
    etag?: string,
  ): Promise<void> {
    try {
      await this.store.replace(table, key, properties, etag);
    } catch (error) {
      if (isStatus(error, 412)) {
        throw constraintError(
          SQLSTATE.serializationFailure,
          table,
          undefined,
          `La fila ${table}/${key} cambió mientras se modificaba; reintenta`,
        );
      }
      throw error;
    }
    this.journal.push({ table, key, before });
  }

  async delete(
    table: string,
    key: string,
    before: Record<string, unknown>,
    etag?: string,
  ): Promise<boolean> {
    const deleted = await this.store.delete(table, key, etag);
    if (deleted) {
      this.journal.push({ table, key, before });
    }
    return deleted;
  }

  /** SELECT ... FOR UPDATE: waits while another transaction holds the row. */
  async lock(table: string, key: string): Promise<void> {
    const lockKey = `${table}.${key}`;
    if (this.locks.has(lockKey)) {
      return;
    }
    const deadline = Date.now() + LOCK_WAIT_MS;
    for (let attempt = 0; ; attempt++) {
      try {
        await this.store.create(SYSTEM_TABLES.locks, lockKey, {
          owner: this.id,
          expires_at: new Date(Date.now() + LOCK_TTL_MS),
        });
        this.locks.add(lockKey);
        return;
      } catch (error) {
        if (!isStatus(error, 409)) {
          throw error;
        }
      }
      const held = await this.store.get(SYSTEM_TABLES.locks, lockKey);
      const expires = held ? storedProperties(held).expires_at : undefined;
      if (held && expires instanceof Date && expires.getTime() < Date.now()) {
        // Left behind by a crashed instance.
        await this.store.delete(SYSTEM_TABLES.locks, lockKey, held.etag);
        continue;
      }
      if (Date.now() > deadline) {
        throw constraintError(
          SQLSTATE.lockNotAvailable,
          table,
          undefined,
          `No se pudo bloquear ${table}/${key}: otra operación lo tiene tomado`,
        );
      }
      await sleep(Math.min(25 * 2 ** attempt, 250));
    }
  }

  /** Savepoint: rollbackTo(mark) undoes only what came after it. */
  mark(): number {
    return this.journal.length;
  }

  async rollbackTo(mark: number): Promise<void> {
    const undone = this.journal.splice(mark).reverse();
    for (const entry of undone) {
      if (entry.before === null) {
        await this.store.delete(entry.table, entry.key);
      } else {
        await this.store.upsert(entry.table, entry.key, entry.before);
      }
    }
  }

  async commit(): Promise<void> {
    this.journal.length = 0;
    await this.releaseLocks();
  }

  async rollback(): Promise<void> {
    try {
      for (const entry of this.journal.reverse()) {
        if (entry.before === null) {
          await this.store.delete(entry.table, entry.key);
        } else {
          await this.store.upsert(entry.table, entry.key, entry.before);
        }
      }
    } finally {
      this.journal.length = 0;
      await this.releaseLocks();
    }
  }

  private async releaseLocks(): Promise<void> {
    const keys = [...this.locks];
    this.locks.clear();
    await Promise.all(
      keys.map((key) => this.store.delete(SYSTEM_TABLES.locks, key)),
    );
  }
}
