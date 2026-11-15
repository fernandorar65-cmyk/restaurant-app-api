#!/usr/bin/env node
/**
 * Empties the local database and rebuilds it from the migrations.
 * Everything in the public schema is dropped (tables, data, extensions).
 * The base catalogs (permissions, statuses...) are seeded on the next app
 * start, e.g. by `npm run seed:basic` or `npm run start:dev`.
 *
 *   npm run db:reset
 *
 * Refuses anything that isn't a local, non-production database.
 */
import dataSource from '../dist/common/infrastructure/persistence/database/data-source.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
const host = process.env.DB_HOST ?? 'localhost';
const database = process.env.DB_DATABASE ?? 'restaurant_api';

if (process.env.NODE_ENV === 'production' || !LOCAL_HOSTS.includes(host)) {
  console.error(
    `db:reset solo vacía bases locales fuera de producción (DB_HOST=${host}, NODE_ENV=${process.env.NODE_ENV ?? ''}).`,
  );
  process.exit(1);
}

await dataSource.initialize();
try {
  console.log(`Vaciando ${database} en ${host}:${process.env.DB_PORT ?? 5432}...`);
  await dataSource.query('DROP SCHEMA public CASCADE');
  await dataSource.query('CREATE SCHEMA public');
  await dataSource.query('GRANT ALL ON SCHEMA public TO public');
  const applied = await dataSource.runMigrations({ transaction: 'each' });
  console.log(`Migraciones aplicadas (${applied.length}):`);
  for (const migration of applied) {
    console.log(`  - ${migration.name}`);
  }
  console.log('Base vacía y al día. Siguiente paso: npm run seed:basic');
} finally {
  await dataSource.destroy();
}
