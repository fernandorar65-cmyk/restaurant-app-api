import { RestError, TableClient, TableServiceClient } from '@azure/data-tables';
import type { TableEntity, TableEntityResult } from '@azure/data-tables';

export type StoredEntity = TableEntityResult<Record<string, unknown>>;

/** Every row lives in one partition: point reads by key, scans otherwise. */
export const PARTITION = 'r';

/** Tables of the store itself, next to one table per entity. */
export const SYSTEM_TABLES = {
  /** One guard row per value held under a unique constraint. */
  uniques: 'zzuniques',
  /** Row locks (SELECT ... FOR UPDATE) taken by transactions. */
  locks: 'zzlocks',
} as const;

const INSECURE_HOSTS = /UseDevelopmentStorage=true|127\.0\.0\.1|localhost/i;

/**
 * Thin wrapper over Azure Table Storage: physical table names (with the
 * optional prefix that isolates environments and tests), CRUD by key and
 * filtered scans.
 */
export class TableStore {
  private readonly service: TableServiceClient;
  private readonly clients = new Map<string, TableClient>();

  constructor(
    private readonly connectionString: string,
    readonly prefix: string,
  ) {
    this.service = TableServiceClient.fromConnectionString(connectionString, {
      allowInsecureConnection: INSECURE_HOSTS.test(connectionString),
    });
  }

  /** `order_items` → `<prefix>orderitems` (letters and digits only). */
  physicalName(table: string): string {
    const name = `${this.prefix}${table.replace(/[^A-Za-z0-9]/g, '')}`;
    if (!/^[A-Za-z][A-Za-z0-9]{2,62}$/.test(name)) {
      throw new Error(`Invalid Azure table name "${name}" for ${table}`);
    }
    return name;
  }

  private client(table: string): TableClient {
    let client = this.clients.get(table);
    if (!client) {
      client = TableClient.fromConnectionString(
        this.connectionString,
        this.physicalName(table),
        {
          allowInsecureConnection: INSECURE_HOSTS.test(this.connectionString),
        },
      );
      this.clients.set(table, client);
    }
    return client;
  }

  async ensureTables(tables: string[]): Promise<void> {
    const pending = [...tables];
    const worker = async () => {
      for (let table = pending.shift(); table; table = pending.shift()) {
        // Idempotent: the SDK ignores "table already exists".
        await this.service.createTable(this.physicalName(table));
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
  }

  /** Drops every table of this prefix (throwaway test environments). */
  async dropTables(): Promise<void> {
    const names: string[] = [];
    for await (const table of this.service.listTables()) {
      if (table.name?.startsWith(this.prefix)) {
        names.push(table.name);
      }
    }
    await Promise.all(names.map((name) => this.service.deleteTable(name)));
  }

  async get(table: string, rowKey: string): Promise<StoredEntity | null> {
    try {
      return await this.client(table).getEntity<Record<string, unknown>>(
        PARTITION,
        rowKey,
      );
    } catch (error) {
      if (isStatus(error, 404)) {
        return null;
      }
      throw error;
    }
  }

  async list(table: string, filter?: string): Promise<StoredEntity[]> {
    const rows: StoredEntity[] = [];
    const query = `PartitionKey eq '${PARTITION}'${filter ? ` and (${filter})` : ''}`;
    for await (const row of this.client(table).listEntities<
      Record<string, unknown>
    >({ queryOptions: { filter: query } })) {
      rows.push(row);
    }
    return rows;
  }

  /** Fails with a 409 RestError when the key already exists. */
  async create(
    table: string,
    rowKey: string,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.client(table).createEntity(entity(rowKey, properties));
  }

  /**
   * Replaces the whole row (absent properties are removed). With an etag it
   * fails with 412 if someone else changed the row since it was read.
   */
  async replace(
    table: string,
    rowKey: string,
    properties: Record<string, unknown>,
    etag?: string,
  ): Promise<void> {
    await this.client(table).updateEntity(
      entity(rowKey, properties),
      'Replace',
      etag ? { etag } : undefined,
    );
  }

  /** Creates or replaces, unconditionally (used to undo a transaction). */
  async upsert(
    table: string,
    rowKey: string,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.client(table).upsertEntity(
      entity(rowKey, properties),
      'Replace',
    );
  }

  async delete(table: string, rowKey: string, etag?: string): Promise<boolean> {
    try {
      await this.client(table).deleteEntity(
        PARTITION,
        rowKey,
        etag ? { etag } : undefined,
      );
      return true;
    } catch (error) {
      if (isStatus(error, 404)) {
        return false;
      }
      throw error;
    }
  }
}

function entity(
  rowKey: string,
  properties: Record<string, unknown>,
): TableEntity<Record<string, unknown>> {
  const clean = Object.fromEntries(
    Object.entries(properties).filter(
      ([, value]) => value !== null && value !== undefined,
    ),
  );
  return { ...clean, partitionKey: PARTITION, rowKey };
}

export function isStatus(error: unknown, status: number): boolean {
  return error instanceof RestError && error.statusCode === status;
}

/** Only the stored columns of a row (no OData/system properties). */
export function storedProperties(row: StoredEntity): Record<string, unknown> {
  const {
    partitionKey: _partitionKey,
    rowKey: _rowKey,
    etag: _etag,
    timestamp: _timestamp,
    'odata.metadata': _metadata,
    ...properties
  } = row as StoredEntity & Record<string, unknown>;
  return properties;
}
