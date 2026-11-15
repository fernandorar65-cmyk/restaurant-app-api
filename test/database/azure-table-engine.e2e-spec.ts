import { randomBytes, randomUUID } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import { entities } from '../../src/common/infrastructure/persistence/database/entities.js';
import { TableManager } from '../../src/common/infrastructure/persistence/azure-table/table-manager.js';
import { TableSchema } from '../../src/common/infrastructure/persistence/azure-table/table-schema.js';
import { TableStore } from '../../src/common/infrastructure/persistence/azure-table/table-store.js';
import { CategoryOrmEntity } from '../../src/catalog/infrastructure/persistence/typeorm/entities/category.orm-entity.js';
import { MenuSectionOrmEntity } from '../../src/catalog/infrastructure/persistence/typeorm/entities/menu-section.orm-entity.js';
import { MenuOrmEntity } from '../../src/catalog/infrastructure/persistence/typeorm/entities/menu.orm-entity.js';
import { UserOrmEntity } from '../../src/iam/infrastructure/persistence/typeorm/entities/user.orm-entity.js';
import { OrganizationOrmEntity } from '../../src/organizations/infrastructure/persistence/typeorm/entities/organization.orm-entity.js';
import { RestaurantOrmEntity } from '../../src/organizations/infrastructure/persistence/typeorm/entities/restaurant.orm-entity.js';
import { onAzureTable } from '../support/test-database.js';

/** The pg error the engine imitates: SQLSTATE and constraint name. */
async function sqlError(promise: Promise<unknown>) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(QueryFailedError);
  return (error as QueryFailedError).driverError as {
    code: string;
    constraint?: string;
  };
}

// The relational rules the Postgres schema enforces, enforced by the Azure
// Table engine (DB_PROVIDER=azure-table, against Azurite locally).
describe.runIf(onAzureTable)('Azure Table engine: relational rules', () => {
  let store: TableStore;
  let manager: TableManager;

  const organizations = () => manager.getRepository(OrganizationOrmEntity);
  const categories = () => manager.getRepository(CategoryOrmEntity);

  const organization = async (name = 'Org') =>
    organizations().save(organizations().create({ name }));

  beforeAll(async () => {
    store = new TableStore(
      process.env.AZURE_TABLES_CONNECTION_STRING ??
        'UseDevelopmentStorage=true',
      `e${randomBytes(5).toString('hex')}`,
    );
    manager = new TableManager(await TableSchema.build(entities), store);
    await store.ensureTables(manager.tables);
  });

  afterAll(async () => {
    await store?.dropTables();
  });

  it('fills generated columns and defaults, and reads back typed values', async () => {
    const saved = await organization('Sabores');
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved.createdAt).toBeInstanceOf(Date);
    const found = await organizations().findOneOrFail({
      where: { id: saved.id },
    });
    expect(found).toMatchObject({
      name: 'Sabores',
      currencyCode: 'PEN',
      timezone: 'America/Lima',
    });
    expect(found.createdAt.getTime()).toBe(saved.createdAt.getTime());
  });

  it('rejects a foreign key to a row that does not exist (23503)', async () => {
    const error = await sqlError(
      categories().save(
        categories().create({ organizationId: randomUUID(), name: 'Bebidas' }),
      ),
    );
    expect(error.code).toBe('23503');
  });

  it('enforces unique constraints (23505) with each column case rules', async () => {
    const users = manager.getRepository(UserOrmEntity);
    await users.save(
      users.create({
        email: 'Ana@acmr.pe',
        passwordHash: 'x',
        firstName: 'Ana',
      }),
    );
    const error = await sqlError(
      users.save(
        users.create({
          email: 'Ana@acmr.pe',
          passwordHash: 'x',
          firstName: 'Otra',
        }),
      ),
    );
    expect(error).toMatchObject({
      code: '23505',
      constraint: 'uq_users_email',
    });
    // users.email is varchar (the app lowercases it): case matters, as in Postgres.
    await users.save(
      users.create({
        email: 'ANA@acmr.pe',
        passwordHash: 'x',
        firstName: 'Ana',
      }),
    );
    // citext columns (category names) ignore case, also in lookups.
    const org = await organization();
    await categories().save(
      categories().create({ organizationId: org.id, name: 'Entradas' }),
    );
    expect(
      await categories().findOne({
        where: { organizationId: org.id, name: 'ENTRADAS' },
      }),
    ).not.toBeNull();
  });

  it('applies partial unique indexes only to the rows they cover', async () => {
    const org = await organization();
    const root = await categories().save(
      categories().create({ organizationId: org.id, name: 'Fondos' }),
    );
    const duplicate = await sqlError(
      categories().save(
        categories().create({ organizationId: org.id, name: 'fondos' }),
      ),
    );
    expect(duplicate.constraint).toBe('uq_categories_root_name');
    // Same name under a parent is another index: allowed.
    await categories().save(
      categories().create({
        organizationId: org.id,
        parentCategoryId: root.id,
        name: 'Fondos',
      }),
    );
    // Renaming frees the old value for someone else.
    await categories().update(root.id, { name: 'Platos de fondo' });
    await categories().save(
      categories().create({ organizationId: org.id, name: 'Fondos' }),
    );
  });

  it('refuses to delete a row still referenced (RESTRICT) and cascades where the FK says so', async () => {
    const org = await organization();
    const parent = await categories().save(
      categories().create({ organizationId: org.id, name: 'Padre' }),
    );
    await categories().save(
      categories().create({
        organizationId: org.id,
        parentCategoryId: parent.id,
        name: 'Hija',
      }),
    );
    expect((await sqlError(categories().delete(parent.id))).code).toBe('23503');

    // organizations → categories is ON DELETE CASCADE.
    await organizations().delete(org.id);
    expect(
      await categories().count({ where: { organizationId: org.id } }),
    ).toBe(0);
  });

  it('sets the foreign key to NULL when the FK says ON DELETE SET NULL', async () => {
    const org = await organization();
    const restaurants = manager.getRepository(RestaurantOrmEntity);
    const restaurant = await restaurants.save(
      restaurants.create({
        organizationId: org.id,
        code: 'R1',
        slug: `r-${randomUUID()}`,
        name: 'Sede',
      }),
    );
    const menu = await manager
      .getRepository(MenuOrmEntity)
      .save(
        manager
          .getRepository(MenuOrmEntity)
          .create({ restaurantId: restaurant.id, name: 'Carta' }),
      );
    const category = await categories().save(
      categories().create({ organizationId: org.id, name: 'Postres' }),
    );
    const sections = manager.getRepository(MenuSectionOrmEntity);
    const section = await sections.save(
      sections.create({
        menuId: menu.id,
        name: 'Postres',
        categoryId: category.id,
      }),
    );
    await categories().delete(category.id);
    expect(
      (await sections.findOneOrFail({ where: { id: section.id } })).categoryId,
    ).toBeNull();
  });

  it('undoes every write of a failed transaction, unique guards included', async () => {
    const name = `Tx ${randomUUID()}`;
    await expect(
      manager.transaction(async (tx) => {
        const org = await tx
          .getRepository(OrganizationOrmEntity)
          .save(
            tx
              .getRepository(OrganizationOrmEntity)
              .create({ name, taxIdentifier: name }),
          );
        await tx
          .getRepository(CategoryOrmEntity)
          .save(
            tx
              .getRepository(CategoryOrmEntity)
              .create({ organizationId: org.id, name: 'Ok' }),
          );
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await organizations().count({ where: { name } })).toBe(0);
    // The tax identifier guard was released: the value can be used again.
    await organizations().save(
      organizations().create({ name, taxIdentifier: name }),
    );
  });

  it('serializes transactions that lock the same row', async () => {
    const org = await organization();
    const order: string[] = [];
    const first = manager.transaction(async (tx) => {
      await tx.getRepository(OrganizationOrmEntity).lockRow(org.id);
      order.push('first locked');
      await new Promise((resolve) => setTimeout(resolve, 300));
      order.push('first done');
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = manager.transaction(async (tx) => {
      await tx.getRepository(OrganizationOrmEntity).lockRow(org.id);
      order.push('second locked');
    });
    await Promise.all([first, second]);
    expect(order).toEqual(['first locked', 'first done', 'second locked']);
  });

  it('skips duplicates with INSERT ... ON CONFLICT DO NOTHING', async () => {
    const email = `dup-${randomUUID()}@acmr.pe`;
    const users = manager.getRepository(UserOrmEntity);
    const result = await users
      .createQueryBuilder()
      .insert()
      .values([
        { email, passwordHash: 'x', firstName: 'Uno' },
        { email, passwordHash: 'x', firstName: 'Dos' },
      ])
      .orIgnore()
      .execute();
    expect(result.raw).toHaveLength(1);
    expect(await users.count({ where: { email } })).toBe(1);
  });
});
