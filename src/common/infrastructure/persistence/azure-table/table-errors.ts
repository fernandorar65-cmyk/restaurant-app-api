import { QueryFailedError } from 'typeorm';

/** Postgres SQLSTATE codes the app and the HTTP error filter understand. */
export const SQLSTATE = {
  uniqueViolation: '23505',
  foreignKeyViolation: '23503',
  serializationFailure: '40001',
  lockNotAvailable: '55P03',
} as const;

/**
 * The same error shape pg + TypeORM produce, so the code that recognizes a
 * constraint by name (driverError.constraint) and the HTTP filter (23505 →
 * 409 DUPLICATE_RECORD...) behave the same on Azure Table Storage.
 */
export function constraintError(
  code: string,
  table: string,
  constraint: string | undefined,
  detail: string,
): QueryFailedError {
  const driverError = Object.assign(new Error(detail), {
    code,
    table,
    constraint,
    detail,
  });
  return new QueryFailedError(`azure-table:${table}`, [], driverError);
}

export function unsupported(what: string, table: string): Error {
  return new Error(
    `${what} no está soportado con DB_PROVIDER=azure-table (tabla ${table}): el repositorio necesita una implementación para Azure Table`,
  );
}
