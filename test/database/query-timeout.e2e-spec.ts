import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from '../../src/common/infrastructure/persistence/database/typeorm.config.js';
import {
  createTestDatabase,
  type TestDatabase, onAzureTable } from '../support/test-database.js';

// A query over a hung or dead connection must fail at DB_QUERY_TIMEOUT_MS
// and must not poison the pool for the next requests (Azure Functions drops
// idle connections while instances are frozen).
describe.skipIf(onAzureTable)('Database query timeout', () => {
  let database: TestDatabase;
  let dataSource: DataSource;

  beforeAll(async () => {
    database = await createTestDatabase('restaurant_api_query_timeout', {
      migrations: [],
    });
    const env: Record<string, string | undefined> = {
      ...process.env,
      DB_DATABASE: database.name,
      DB_QUERY_TIMEOUT_MS: '500',
      DB_POOL_MAX: '1',
    };
    const options = buildTypeOrmOptions({
      get: (key: string, fallback?: unknown) => env[key] ?? fallback,
    } as never);
    dataSource = await new DataSource({
      ...options,
      entities: [],
    } as never).initialize();
  });

  afterAll(async () => {
    await dataSource?.destroy();
    await database?.drop();
  });

  it('fails a hung query at the limit and keeps serving the next ones', async () => {
    const started = Date.now();
    await expect(dataSource.query('SELECT pg_sleep(3)')).rejects.toThrow(
      'Query read timeout',
    );
    expect(Date.now() - started).toBeLessThan(1500);

    // Single-connection pool: the next query only works on a new connection.
    const next = Date.now();
    await expect(dataSource.query('SELECT 1 AS ok')).resolves.toEqual([
      { ok: 1 },
    ]);
    expect(Date.now() - next).toBeLessThan(400);
  });
});
