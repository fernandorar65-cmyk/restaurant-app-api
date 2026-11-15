import { createHash } from 'node:crypto';
import type { EntityMetadata, ObjectLiteral, ValueTransformer } from 'typeorm';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata.js';

const DATE_TIME_TYPES = new Set([
  'timestamptz',
  'timestamp',
  'timestamp with time zone',
  'timestamp without time zone',
]);

function columnType(column: ColumnMetadata): string {
  return typeof column.type === 'function'
    ? column.type.name.toLowerCase()
    : String(column.type).toLowerCase();
}

export function isCaseInsensitive(column: ColumnMetadata): boolean {
  return columnType(column) === 'citext';
}

function transformers(column: ColumnMetadata): ValueTransformer[] {
  if (!column.transformer) {
    return [];
  }
  return Array.isArray(column.transformer)
    ? column.transformer
    : [column.transformer];
}

/** Entity value → what TypeORM would send to the database. */
export function toDatabaseValue(
  column: ColumnMetadata,
  value: unknown,
): unknown {
  let result = value;
  for (const transformer of transformers(column)) {
    result = transformer.to(result);
  }
  return result;
}

/** Database value → entity value (column transformers applied). */
function fromDatabaseValue(column: ColumnMetadata, value: unknown): unknown {
  let result = value;
  for (const transformer of [...transformers(column)].reverse()) {
    result = transformer.from(result);
  }
  return result;
}

/**
 * Database value (as pg would return it) → Azure property. pg returns
 * NUMERIC and BIGINT as strings and DATE as 'YYYY-MM-DD'; arrays and JSON
 * are stored as JSON text.
 */
function toStored(column: ColumnMetadata, value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  const type = columnType(column);
  if (column.isArray || type === 'jsonb' || type === 'json') {
    return JSON.stringify(value);
  }
  if (DATE_TIME_TYPES.has(type)) {
    return value instanceof Date ? value : new Date(value as string);
  }
  if (type === 'date') {
    return value instanceof Date
      ? value.toISOString().slice(0, 10)
      : (value as string).slice(0, 10);
  }
  if (type === 'numeric' || type === 'decimal') {
    return Number(value);
  }
  if (type === 'bigint') {
    return String(value as bigint | number | string);
  }
  return value;
}

function fromStored(column: ColumnMetadata, value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  const type = columnType(column);
  if (column.isArray || type === 'jsonb' || type === 'json') {
    return JSON.parse(value as string) as unknown;
  }
  if (DATE_TIME_TYPES.has(type)) {
    return value instanceof Date ? value : new Date(value as string);
  }
  if (type === 'numeric' || type === 'decimal') {
    // What pg returns, so decimalTransformer and friends work unchanged.
    return String(value as number);
  }
  return value;
}

/** Entity (ORM object) → Azure properties, keyed by database column name. */
export function encodeRow(
  metadata: EntityMetadata,
  row: ObjectLiteral,
): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  for (const column of metadata.columns) {
    const value = column.getEntityValue(row) as unknown;
    if (value !== undefined) {
      properties[column.databaseName] = toStored(
        column,
        toDatabaseValue(column, value),
      );
    }
  }
  return properties;
}

/** Azure properties → entity instance of the ORM class. */
export function decodeRow<T extends ObjectLiteral>(
  metadata: EntityMetadata,
  properties: Record<string, unknown>,
): T {
  const row = metadata.create() as T;
  for (const column of metadata.columns) {
    const stored = fromStored(column, properties[column.databaseName]);
    column.setEntityValue(row, fromDatabaseValue(column, stored));
  }
  return row;
}

/** Value of a column normalized for comparing (citext → lowercase). */
export function comparable(column: ColumnMetadata, value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === 'string' && isCaseInsensitive(column)) {
    return value.toLowerCase();
  }
  return value;
}

/** Row key from primary key values (composite keys joined with ','). */
export function rowKey(values: unknown[]): string {
  return values
    .map((value) =>
      encodeURIComponent(
        value instanceof Date ? value.toISOString() : String(value),
      ),
    )
    .join(',');
}

export function primaryKeyOf(
  metadata: EntityMetadata,
  row: ObjectLiteral,
): unknown[] {
  return metadata.primaryColumns.map(
    (column) => column.getEntityValue(row) as unknown,
  );
}

export function hashKey(values: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}
