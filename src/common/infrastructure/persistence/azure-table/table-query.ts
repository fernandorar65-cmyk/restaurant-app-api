import { FindOperator } from 'typeorm';
import type { EntityMetadata, ObjectLiteral } from 'typeorm';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata.js';
import type { RelationMetadata } from 'typeorm/metadata/RelationMetadata.js';
import {
  comparable,
  isCaseInsensitive,
  rowKey,
  toDatabaseValue,
} from './table-codec.js';
import { unsupported } from './table-errors.js';

/** Reads rows for the query engine (with a per-operation cache). */
export interface RowReader {
  byKey(
    metadata: EntityMetadata,
    key: unknown[],
  ): Promise<ObjectLiteral | null>;
  scan(metadata: EntityMetadata, filter?: string): Promise<ObjectLiteral[]>;
}

type Where = Record<string, unknown>;
export type RelationTree = { [relation: string]: RelationTree };
type OrderValue =
  'ASC' | 'DESC' | 'asc' | 'desc' | 1 | -1 | { direction?: string };

// ------------------------------------------------------------------ where

/** TypeORM `where`: an object (AND) or an array of objects (OR). */
export async function matchesWhere(
  reader: RowReader,
  metadata: EntityMetadata,
  row: ObjectLiteral,
  where: unknown,
): Promise<boolean> {
  if (where === undefined || where === null) {
    return true;
  }
  if (Array.isArray(where)) {
    for (const alternative of where) {
      if (await matchesWhere(reader, metadata, row, alternative)) {
        return true;
      }
    }
    return where.length === 0;
  }
  for (const [key, expected] of Object.entries(where as Where)) {
    if (expected === undefined) {
      continue;
    }
    const relation = metadata.findRelationWithPropertyPath(key);
    if (relation && !(expected instanceof FindOperator)) {
      if (!(await matchesRelation(reader, row, relation, expected))) {
        return false;
      }
      continue;
    }
    const column = metadata.findColumnWithPropertyName(key);
    if (!column) {
      throw new Error(`Unknown column ${metadata.tableName}.${key}`);
    }
    if (!matchesValue(column, column.getEntityValue(row), expected, metadata)) {
      return false;
    }
  }
  return true;
}

async function matchesRelation(
  reader: RowReader,
  row: ObjectLiteral,
  relation: RelationMetadata,
  expected: unknown,
): Promise<boolean> {
  const related = await loadRelated(reader, relation, [row]);
  const values = related.get(row) ?? [];
  if (expected === null) {
    return values.length === 0;
  }
  for (const value of values) {
    if (
      await matchesWhere(
        reader,
        relation.inverseEntityMetadata,
        value,
        expected,
      )
    ) {
      return true;
    }
  }
  return false;
}

function matchesValue(
  column: ColumnMetadata,
  actual: unknown,
  expected: unknown,
  metadata: EntityMetadata,
): boolean {
  if (!(expected instanceof FindOperator)) {
    if (expected === null) {
      return actual === null || actual === undefined;
    }
    return equals(column, actual, expected);
  }
  const operator = expected as FindOperator<unknown>;
  const value = operator.value as unknown;
  const a = comparable(column, actual);
  switch (operator.type) {
    case 'isNull':
      return actual === null || actual === undefined;
    case 'not':
      return !matchesValue(column, actual, value, metadata);
    case 'equal':
      return equals(column, actual, value);
    case 'in':
    case 'any':
      return (value as unknown[]).some((item) => equals(column, actual, item));
    case 'moreThan':
      return a !== null && compare(a, comparable(column, value)) > 0;
    case 'moreThanOrEqual':
      return a !== null && compare(a, comparable(column, value)) >= 0;
    case 'lessThan':
      return a !== null && compare(a, comparable(column, value)) < 0;
    case 'lessThanOrEqual':
      return a !== null && compare(a, comparable(column, value)) <= 0;
    case 'between': {
      const [from, to] = value as [unknown, unknown];
      return (
        a !== null &&
        compare(a, comparable(column, from)) >= 0 &&
        compare(a, comparable(column, to)) <= 0
      );
    }
    case 'like':
    case 'ilike':
      return (
        typeof actual === 'string' &&
        likePattern(String(value), operator.type === 'ilike').test(actual)
      );
    case 'and':
      return (value as unknown[]).every((part) =>
        matchesValue(column, actual, part, metadata),
      );
    case 'or':
      return (value as unknown[]).some((part) =>
        matchesValue(column, actual, part, metadata),
      );
    default:
      throw unsupported(`El operador ${operator.type}`, metadata.tableName);
  }
}

function equals(
  column: ColumnMetadata,
  actual: unknown,
  expected: unknown,
): boolean {
  const a = comparable(column, normalize(column, actual));
  const b = comparable(column, normalize(column, expected));
  if (a === null || b === null) {
    return false;
  }
  if (typeof a === 'number' || typeof b === 'number') {
    return Number(a) === Number(b);
  }
  return a === b;
}

/** Applies the column transformer so both sides compare as stored. */
function normalize(column: ColumnMetadata, value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  return column.transformer ? toDatabaseValue(column, value) : value;
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'number' || typeof b === 'number') {
    return Number(a) - Number(b);
  }
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

function likePattern(pattern: string, insensitive: boolean): RegExp {
  const source = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/%/g, '.*')
    .replace(/_/g, '.');
  return new RegExp(`^${source}$`, insensitive ? 'is' : 's');
}

/**
 * The part of `where` Azure can filter server side: plain equalities on
 * text and boolean columns (ANDed). Everything else is checked in memory.
 */
export function pushdownFilter(
  metadata: EntityMetadata,
  where: unknown,
): string | undefined {
  if (!where || Array.isArray(where) || typeof where !== 'object') {
    return undefined;
  }
  const parts: string[] = [];
  for (const [key, value] of Object.entries(where as Where)) {
    const column = metadata.findColumnWithPropertyName(key);
    if (!column || column.transformer || isCaseInsensitive(column)) {
      continue;
    }
    if (typeof value === 'string') {
      parts.push(`${column.databaseName} eq '${value.replace(/'/g, "''")}'`);
    } else if (typeof value === 'boolean') {
      parts.push(`${column.databaseName} eq ${String(value)}`);
    }
  }
  return parts.length > 0 ? parts.join(' and ') : undefined;
}

/** Primary key values when `where` pins every primary column by equality. */
export function primaryKeyLookup(
  metadata: EntityMetadata,
  where: unknown,
): unknown[] | undefined {
  if (!where || Array.isArray(where) || typeof where !== 'object') {
    return undefined;
  }
  const values = metadata.primaryColumns.map(
    (column) => (where as Where)[column.propertyName],
  );
  return values.every(
    (value) =>
      value !== undefined &&
      value !== null &&
      !(value instanceof FindOperator) &&
      typeof value !== 'object',
  )
    ? values
    : undefined;
}

// ------------------------------------------------------------------ order

/** Postgres semantics: NULLs last ascending, first descending. */
export function sortRows<T extends ObjectLiteral>(
  metadata: EntityMetadata,
  rows: T[],
  order: Record<string, unknown> | undefined,
): T[] {
  const keys = Object.entries(order ?? {})
    .map(([property, value]) => ({
      column: metadata.findColumnWithPropertyName(property),
      descending: isDescending(value as OrderValue),
    }))
    .filter((key): key is { column: ColumnMetadata; descending: boolean } =>
      Boolean(key.column),
    );
  if (keys.length === 0) {
    return rows;
  }
  return [...rows].sort((left, right) => {
    for (const { column, descending } of keys) {
      const a = comparable(column, column.getEntityValue(left));
      const b = comparable(column, column.getEntityValue(right));
      if (a === b) {
        continue;
      }
      if (a === null) {
        return descending ? -1 : 1;
      }
      if (b === null) {
        return descending ? 1 : -1;
      }
      const result =
        typeof a === 'string' && typeof b === 'string'
          ? a.localeCompare(b, 'en')
          : compare(a, b);
      if (result !== 0) {
        return descending ? -result : result;
      }
    }
    return 0;
  });
}

function isDescending(value: OrderValue): boolean {
  if (typeof value === 'object' && value !== null) {
    return String(value.direction ?? 'ASC').toUpperCase() === 'DESC';
  }
  return value === -1 || String(value).toUpperCase() === 'DESC';
}

// ------------------------------------------------------------------ relations

/** `{ a: true, b: { c: true } }` or `['a', 'b.c']` → tree. */
export function relationTree(relations: unknown): RelationTree {
  const tree: RelationTree = {};
  if (!relations) {
    return tree;
  }
  if (Array.isArray(relations)) {
    for (const path of relations as string[]) {
      let node = tree;
      for (const part of path.split('.')) {
        node[part] ??= {};
        node = node[part];
      }
    }
    return tree;
  }
  for (const [key, value] of Object.entries(
    relations as Record<string, unknown>,
  )) {
    if (value) {
      tree[key] = typeof value === 'object' ? relationTree(value) : {};
    }
  }
  return tree;
}

/** Loads `tree` onto `rows` (and nested levels), like TypeORM's joins. */
export async function loadRelations(
  reader: RowReader,
  metadata: EntityMetadata,
  rows: ObjectLiteral[],
  tree: RelationTree,
  order?: Record<string, unknown>,
): Promise<void> {
  if (rows.length === 0) {
    return;
  }
  // Eager relations load on every find, as TypeORM does.
  const withEager: RelationTree = { ...tree };
  for (const relation of metadata.eagerRelations) {
    withEager[relation.propertyName] ??= {};
  }
  for (const [property, children] of Object.entries(withEager)) {
    const relation = metadata.findRelationWithPropertyPath(property);
    if (!relation) {
      throw new Error(`Unknown relation ${metadata.tableName}.${property}`);
    }
    const related = await loadRelated(reader, relation, rows);
    const nestedOrder = order?.[property];
    const all: ObjectLiteral[] = [];
    for (const row of rows) {
      let values = related.get(row) ?? [];
      if (relation.isOneToMany) {
        values = sortRows(
          relation.inverseEntityMetadata,
          values,
          typeof nestedOrder === 'object'
            ? (nestedOrder as Record<string, unknown>)
            : undefined,
        );
        row[relation.propertyName] = values;
      } else {
        row[relation.propertyName] = values[0] ?? null;
      }
      all.push(...values);
    }
    await loadRelations(
      reader,
      relation.inverseEntityMetadata,
      all,
      children,
      typeof nestedOrder === 'object'
        ? (nestedOrder as Record<string, unknown>)
        : undefined,
    );
  }
}

/** Related rows of each row through one relation. */
async function loadRelated(
  reader: RowReader,
  relation: RelationMetadata,
  rows: ObjectLiteral[],
): Promise<Map<ObjectLiteral, ObjectLiteral[]>> {
  const target = relation.inverseEntityMetadata;
  const result = new Map<ObjectLiteral, ObjectLiteral[]>();
  if (relation.isManyToOne || relation.isOneToOneOwner) {
    const joinColumn = relation.joinColumns[0];
    const referenced = joinColumn.referencedColumn;
    const byPrimary =
      target.primaryColumns.length === 1 &&
      target.primaryColumns[0] === referenced;
    for (const row of rows) {
      const value = foreignValue(joinColumn, row);
      if (value === null || value === undefined) {
        result.set(row, []);
        continue;
      }
      const found = byPrimary
        ? await reader.byKey(target, [value])
        : ((
            await reader.scan(
              target,
              `${referenced!.databaseName} eq '${String(value as string).replace(/'/g, "''")}'`,
            )
          )[0] ?? null);
      result.set(row, found ? [found] : []);
    }
    return result;
  }
  if (relation.isOneToMany || relation.isOneToOneNotOwner) {
    const childColumn = relation.inverseRelation!.joinColumns[0];
    const parentColumn = childColumn.referencedColumn!;
    const parentValues = [
      ...new Set(
        rows
          .map((row) => parentColumn.getEntityValue(row) as unknown)
          .filter((value) => value !== null && value !== undefined)
          .map(String),
      ),
    ];
    const children: ObjectLiteral[] = [];
    for (let i = 0; i < parentValues.length; i += 15) {
      const filter = parentValues
        .slice(i, i + 15)
        .map(
          (value) =>
            `${childColumn.databaseName} eq '${value.replace(/'/g, "''")}'`,
        )
        .join(' or ');
      children.push(...(await reader.scan(target, filter)));
    }
    for (const row of rows) {
      const parent = String(parentColumn.getEntityValue(row));
      result.set(
        row,
        children.filter(
          (child) => String(foreignValue(childColumn, child)) === parent,
        ),
      );
    }
    return result;
  }
  throw unsupported(`La relación ${relation.relationType}`, target.tableName);
}

/** FK value of a join column, from the explicit column (not the relation). */
function foreignValue(joinColumn: ColumnMetadata, row: ObjectLiteral): unknown {
  return (
    (row as Record<string, unknown>)[joinColumn.propertyName] ??
    joinColumn.getEntityValue(row)
  );
}

export const keyOf = (values: unknown[]): string => rowKey(values);
