import { existsSync } from 'node:fs';

/**
 * Which database backs the app: `postgres` (default) or `azure-table`
 * (beta: Azure Table Storage simulating the relational model).
 *
 * Read when modules are defined, before ConfigModule loads .env, so the
 * .env file is loaded here too (variables already set take precedence).
 */
if (existsSync('.env')) {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Unreadable .env: the environment alone decides.
  }
}

export type DatabaseProvider = 'postgres' | 'azure-table';

export function databaseProvider(): DatabaseProvider {
  return process.env.DB_PROVIDER === 'azure-table' ? 'azure-table' : 'postgres';
}

export const isAzureTable = (): boolean => databaseProvider() === 'azure-table';

/** Picks the implementation of a port for the configured database. */
export function byProvider<P, A>(postgres: P, azureTable: A): P | A {
  return isAzureTable() ? azureTable : postgres;
}
