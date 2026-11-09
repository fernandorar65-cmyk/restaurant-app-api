import 'dotenv/config';
import { DataSource } from 'typeorm';
import { entities } from './entities.js';
import { migrations } from './migrations.js';

// Used by the TypeORM CLI over the compiled build (npm run migration:run).
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_DATABASE ?? 'restaurant_api',
  // Azure Database for PostgreSQL only accepts TLS.
  ssl: process.env.DB_SSL === 'true',
  entities,
  migrations,
});
