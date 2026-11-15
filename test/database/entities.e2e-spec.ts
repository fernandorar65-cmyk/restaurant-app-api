import { onAzureTable } from '../support/test-database.js';
import 'dotenv/config';
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { DataSourceOptions } from 'typeorm';
import { entities } from '../../src/common/infrastructure/persistence/database/entities.js';

// Builds the whole model on a throwaway database (requires the docker-compose
// Postgres to be running) and checks the expected tables plus the
// constraints that carry business rules. The table list follows the model
// review (ACMR observations): table_qr_codes folded into dining_tables, work
// areas and job positions added, allergens removed, organization-wide
// categories linked to products and menu sections, order_batches renamed
// to orders, payments with status catalogs, gateway mappings and events
// (refund tables modeled, refunds not enabled yet), and inventory split into
// master supplies, stock per restaurant and signed, immutable movements;
// finally, configurable status catalogs and service types per restaurant
// (attention) replaced the varchar statuses and restaurant_order_modes.
const EXPECTED_TABLES = [
  // iam
  'users',
  'customer_profiles',
  'roles',
  'permissions',
  'role_permissions',
  'organization_memberships',
  // organizations
  'organizations',
  'restaurants',
  'membership_restaurants',
  'employees',
  'restaurant_floors',
  'dining_tables',
  'work_areas',
  'job_positions',
  // catalog
  'categories',
  'product_categories',
  'products',
  'menus',
  'menu_sections',
  'menu_products',
  'product_ingredients',
  // attention
  'attention_statuses',
  'order_statuses',
  'service_types',
  'attentions',
  'attention_participants',
  'orders',
  'order_items',
  'order_item_status_history',
  'fulfillments',
  // payments
  'payment_statuses',
  'payments',
  'payment_allocations',
  'payment_provider_status_mappings',
  'payment_provider_events',
  'refund_statuses',
  'refunds',
  'refund_allocations',
  'refund_provider_status_mappings',
  // inventory
  'units_of_measure',
  'inventory_movement_types',
  'inventory_categories',
  'supplies',
  'restaurant_supplies',
  'inventory_movements',
  'product_recipes',
  // finance
  'expense_categories',
  'expenses',
  'daily_closures',
  'daily_closure_payment_totals',
];

// Not in the SQL model; required by login/refresh and password reset, plus
// the technical error log.
const AUTH_SUPPORT_TABLES = ['refresh_tokens', 'password_reset_tokens'];
const TECHNICAL_TABLES = ['error_logs'];

const connection = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
};

describe.skipIf(onAzureTable)('Database model (TypeORM entities)', () => {
  const databaseName = `restaurant_api_entities_${randomBytes(4).toString('hex')}`;
  let admin: DataSource;
  let dataSource: DataSource;

  beforeAll(async () => {
    admin = await new DataSource({
      ...connection,
      database: 'postgres',
    }).initialize();
    await admin.query(`CREATE DATABASE "${databaseName}"`);

    const options: DataSourceOptions = {
      ...connection,
      database: databaseName,
      entities,
      synchronize: true,
    };
    dataSource = await new DataSource(options).initialize();
  });

  afterAll(async () => {
    await dataSource?.destroy();
    await admin?.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
    await admin?.destroy();
  });

  it('creates the 53 tables: 50 of the model, 2 of auth support and 1 technical', async () => {
    const rows: { table_name: string }[] = await dataSource.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    const tables = rows.map((row) => row.table_name).sort();

    expect(EXPECTED_TABLES).toHaveLength(50);
    expect(tables).toEqual(
      [...EXPECTED_TABLES, ...AUTH_SUPPORT_TABLES, ...TECHNICAL_TABLES].sort(),
    );
  });

  it('creates the partial unique indexes', async () => {
    const rows: { indexname: string; indexdef: string }[] =
      await dataSource.query(
        `SELECT indexname, indexdef FROM pg_indexes
         WHERE indexname IN ('uq_attentions_active_table', 'uq_payments_provider_payment')`,
      );
    const byName = new Map(rows.map((row) => [row.indexname, row.indexdef]));

    expect(byName.get('uq_attentions_active_table')).toMatch(
      /UNIQUE INDEX .* WHERE .*closed_at IS NULL.*cancelled_at IS NULL/,
    );
    expect(byName.get('uq_payments_provider_payment')).toMatch(
      /UNIQUE INDEX .* WHERE .*provider_payment_id IS NOT NULL/,
    );
  });

  it('only allows one active attention per table', async () => {
    const [organization] = await dataSource.query(
      `INSERT INTO organizations (name) VALUES ('Org') RETURNING id`,
    );
    const [restaurant] = await dataSource.query(
      `INSERT INTO restaurants (organization_id, code, slug, name)
       VALUES ($1, 'R1', 'r1', 'Sede 1') RETURNING id`,
      [organization.id],
    );
    const [floor] = await dataSource.query(
      `INSERT INTO restaurant_floors (restaurant_id, name) VALUES ($1, 'Piso 1') RETURNING id`,
      [restaurant.id],
    );
    const [table] = await dataSource.query(
      `INSERT INTO dining_tables (restaurant_id, floor_id, code, name)
       VALUES ($1, $2, 'M1', 'Mesa 1') RETURNING id`,
      [restaurant.id, floor.id],
    );
    const [serviceType] = await dataSource.query(
      `INSERT INTO service_types (restaurant_id, code, name, fulfillment_mode, requires_table, sort_order)
       VALUES ($1, 'DINE_IN', 'En mesa', 'DINE_IN', true, 10) RETURNING id`,
      [restaurant.id],
    );
    const [open] = await dataSource.query(
      `INSERT INTO attention_statuses (restaurant_id, code, name, canonical_state, sort_order, is_initial)
       VALUES ($1, 'OPEN', 'Abierta', 'OPEN', 10, true) RETURNING id`,
      [restaurant.id],
    );
    const openAttention = (number: string, closedAt: Date | null = null) =>
      dataSource.query(
        `INSERT INTO attentions (restaurant_id, dining_table_id, attention_number, service_type_id, attention_status_id, closed_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [restaurant.id, table.id, number, serviceType.id, open.id, closedAt],
      );

    await openAttention('A-0', new Date(Date.now() + 60_000));
    await openAttention('A-1');
    await expect(openAttention('A-2')).rejects.toThrow(
      /uq_attentions_active_table/,
    );
    await expect(
      dataSource.query(
        `INSERT INTO attention_statuses (restaurant_id, code, name, canonical_state, sort_order, is_initial)
         VALUES ($1, 'ABIERTA', 'Otra inicial', 'OPEN', 5, true)`,
        [restaurant.id],
      ),
    ).rejects.toThrow(/uq_attention_statuses_initial/);
    await expect(
      dataSource.query(
        `INSERT INTO service_types (restaurant_id, code, name, fulfillment_mode, delivery_fee, sort_order)
         VALUES ($1, 'DELIVERY', 'Delivery', 'DELIVERY', -1, 30)`,
        [restaurant.id],
      ),
    ).rejects.toThrow(/chk_service_types_fee/);
  });

  it('keeps one consistent QR per table and unique names ignoring case', async () => {
    const [organization] = await dataSource.query(
      `INSERT INTO organizations (name) VALUES ('Org QR') RETURNING id`,
    );
    await expect(
      dataSource.query(
        `INSERT INTO work_areas (organization_id, name) VALUES ($1, 'Cocina'), ($1, 'cocina')`,
        [organization.id],
      ),
    ).rejects.toThrow(/uq_work_areas_organization_name/);
    const [restaurant] = await dataSource.query(
      `INSERT INTO restaurants (organization_id, code, slug, name)
       VALUES ($1, 'QR', 'qr', 'Sede QR') RETURNING id`,
      [organization.id],
    );
    const [floor] = await dataSource.query(
      `INSERT INTO restaurant_floors (restaurant_id, name) VALUES ($1, 'P1') RETURNING id`,
      [restaurant.id],
    );
    await expect(
      dataSource.query(
        `INSERT INTO dining_tables (restaurant_id, floor_id, code, name, qr_token_hash)
         VALUES ($1, $2, 'M1', 'Mesa 1', 'hash-without-version')`,
        [restaurant.id, floor.id],
      ),
    ).rejects.toThrow(/chk_tables_qr_consistency/);
  });

  it('keeps category names unique per level, ignoring case', async () => {
    const [organization] = await dataSource.query(
      `INSERT INTO organizations (name) VALUES ('Org Cat') RETURNING id`,
    );
    const [food] = await dataSource.query(
      `INSERT INTO categories (organization_id, name) VALUES ($1, 'Comidas') RETURNING id`,
      [organization.id],
    );
    await expect(
      dataSource.query(
        `INSERT INTO categories (organization_id, name) VALUES ($1, 'comidas')`,
        [organization.id],
      ),
    ).rejects.toThrow(/uq_categories_root_name/);

    const addChild = () =>
      dataSource.query(
        `INSERT INTO categories (organization_id, parent_category_id, name)
         VALUES ($1, $2, 'Carnes')`,
        [organization.id, food.id],
      );
    await addChild();
    await expect(addChild()).rejects.toThrow(/uq_categories_parent_name/);
    // The same name is fine under another parent (here: at the root).
    await dataSource.query(
      `INSERT INTO categories (organization_id, name) VALUES ($1, 'Carnes')`,
      [organization.id],
    );
  });

  it('links order_items to orders through order_id', async () => {
    const [foreignKey] = await dataSource.query(
      `SELECT kcu.column_name, ccu.table_name AS referenced_table, ccu.column_name AS referenced_column
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name
       JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
       WHERE tc.table_name = 'order_items' AND tc.constraint_type = 'FOREIGN KEY'
         AND ccu.table_name = 'orders'`,
    );
    expect(foreignKey).toEqual({
      column_name: 'order_id',
      referenced_table: 'orders',
      referenced_column: 'id',
    });
    const leftovers: unknown[] = await dataSource.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND (table_name LIKE '%batch%' OR column_name LIKE '%batch%')`,
    );
    expect(leftovers).toEqual([]);
  });

  it('keeps payment allocations consistent with their target', async () => {
    const [organization] = await dataSource.query(
      `INSERT INTO organizations (name) VALUES ('Org Pagos') RETURNING id`,
    );
    const [restaurant] = await dataSource.query(
      `INSERT INTO restaurants (organization_id, code, slug, name)
       VALUES ($1, 'PAY', 'pay', 'Sede Pagos') RETURNING id`,
      [organization.id],
    );
    const [status] = await dataSource.query(
      `INSERT INTO payment_statuses (code, name, is_terminal, counts_toward_balance, allows_refund)
       VALUES ('PAID', 'Pagado', false, true, true) RETURNING id`,
    );
    const [payment] = await dataSource.query(
      `INSERT INTO payments (organization_id, restaurant_id, attention_id, payment_status_id,
         payment_method, allocation_mode, amount, currency_code, request_id)
       VALUES ($1, $2, gen_random_uuid(), $3,
         'CASH', 'FULL', 10, 'PEN', gen_random_uuid()) RETURNING id`,
      [organization.id, restaurant.id, status.id],
    );
    // attention_id stays a logical reference; organization and restaurant don't.
    await expect(
      dataSource.query(
        `INSERT INTO payments (organization_id, restaurant_id, attention_id, payment_status_id,
           payment_method, allocation_mode, amount, currency_code, request_id)
         VALUES (gen_random_uuid(), $1, gen_random_uuid(), $2, 'CASH', 'FULL', 10, 'PEN', gen_random_uuid())`,
        [restaurant.id, status.id],
      ),
    ).rejects.toThrow(/foreign key/);
    const fulfillmentId = '00000000-0000-4000-8000-000000000001';
    const allocate = (
      concept: string,
      orderItemId: string | null,
      fulfillment: string | null,
      amount = 5,
    ) =>
      dataSource.query(
        `INSERT INTO payment_allocations (payment_id, concept, order_item_id, fulfillment_id, allocated_amount)
         VALUES ($1, $2, $3, $4, $5)`,
        [payment.id, concept, orderItemId, fulfillment, amount],
      );
    await expect(allocate('ORDER_ITEM', null, null)).rejects.toThrow(
      /chk_allocations_target/,
    );
    await expect(allocate('DELIVERY_FEE', null, null)).rejects.toThrow(
      /chk_allocations_target/,
    );
    await expect(
      allocate('ORDER_ITEM', fulfillmentId, fulfillmentId),
    ).rejects.toThrow(/chk_allocations_target/);
    await expect(
      allocate('DELIVERY_FEE', null, fulfillmentId, 0),
    ).rejects.toThrow(/chk_allocations_amount/);
    await allocate('DELIVERY_FEE', null, fulfillmentId);
    await expect(allocate('DELIVERY_FEE', null, fulfillmentId)).rejects.toThrow(
      /uq_allocations_payment_delivery_fee/,
    );
    await expect(
      dataSource.query(
        `INSERT INTO payment_statuses (code, name, is_terminal, counts_toward_balance, reserves_balance, allows_refund)
         VALUES ('BOTH', 'x', false, true, true, false)`,
      ),
    ).rejects.toThrow(/chk_payment_statuses_effect/);
    await expect(
      dataSource.query(
        `INSERT INTO payment_statuses (code, name, is_terminal, counts_toward_balance, allows_refund)
         VALUES ('paid', 'x', false, false, false)`,
      ),
    ).rejects.toThrow(/chk_payment_statuses_code/);
  });

  it('keeps inventory movements consistent with the balance', async () => {
    const [organization] = await dataSource.query(
      `INSERT INTO organizations (name) VALUES ('Org Inv') RETURNING id`,
    );
    const [restaurant] = await dataSource.query(
      `INSERT INTO restaurants (organization_id, code, slug, name)
       VALUES ($1, 'INV', 'inv', 'Sede Inv') RETURNING id`,
      [organization.id],
    );
    const [category] = await dataSource.query(
      `INSERT INTO inventory_categories (organization_id, name) VALUES ($1, 'Abarrotes') RETURNING id`,
      [organization.id],
    );
    const [unit] = await dataSource.query(
      `INSERT INTO units_of_measure (code, name, dimension, conversion_factor_to_base)
       VALUES ('KG', 'Kilogramo', 'MASS', 1) RETURNING id`,
    );
    const [type] = await dataSource.query(
      `INSERT INTO inventory_movement_types (code, name, effect)
       VALUES ('PURCHASE', 'Compra', 'INCREASE') RETURNING id`,
    );
    const [supply] = await dataSource.query(
      `INSERT INTO supplies (organization_id, category_id, code, name, base_unit_id)
       VALUES ($1, $2, 'ARROZ', 'Arroz', $3) RETURNING id`,
      [organization.id, category.id, unit.id],
    );
    const [stock] = await dataSource.query(
      `INSERT INTO restaurant_supplies (restaurant_id, supply_id) VALUES ($1, $2) RETURNING id`,
      [restaurant.id, supply.id],
    );
    const move = (
      previous: number,
      delta: number,
      resulting: number,
      key: string | null = null,
    ) =>
      dataSource.query(
        `INSERT INTO inventory_movements (restaurant_supply_id, movement_type_id, quantity_delta,
           previous_quantity, resulting_quantity, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [stock.id, type.id, delta, previous, resulting, key],
      );
    await expect(move(0, 10, 9)).rejects.toThrow(
      /chk_inventory_movements_balance/,
    );
    await expect(move(0, 0, 0)).rejects.toThrow(
      /chk_inventory_movements_delta/,
    );
    await move(0, 10, 10, 'k1');
    await expect(move(10, 1, 11, 'k1')).rejects.toThrow(
      /uq_inventory_movements_idempotency/,
    );
    await expect(
      dataSource.query(
        `INSERT INTO restaurant_supplies (restaurant_id, supply_id) VALUES ($1, $2)`,
        [restaurant.id, supply.id],
      ),
    ).rejects.toThrow(/uq_restaurant_supplies_restaurant_supply/);
  });

  it('enforces the check constraints on status values', async () => {
    await expect(
      dataSource.query(
        `INSERT INTO users (email, password_hash, first_name, status)
         VALUES ('x@test.com', 'hash', 'X', 'NOPE')`,
      ),
    ).rejects.toThrow(/chk_users_status/);
  });
});
