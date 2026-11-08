import { randomUUID } from 'node:crypto';
import { UsersService } from '../../src/iam/application/users/users.service.js';
import {
  as,
  createTestApp,
  registerOwner,
  type Owner,
  type TestApp,
} from '../support/test-app.js';

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
}).format(new Date());

// Front gaps, batch 4 (items 31-38): purchases, expenses, closures, roles and users.
describe('Front gaps 4: purchases, expenses, closures, roles and users', () => {
  let testApp: TestApp;
  let owner: Owner;

  const http = () => testApp.http();

  const expenseCategory = async (name: string) =>
    (
      await http()
        .post('/expense-categories')
        .set(as(owner.token))
        .send({ organizationId: owner.organizationId, name })
        .expect(201)
    ).body.data.id as string;

  beforeAll(async () => {
    testApp = await createTestApp('restaurant_api_front_gaps_4');
    owner = await registerOwner(testApp, 'olivia');
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it('31. records a purchase with its supplier and its expense in one go', async () => {
    const inventoryCategory = await http()
      .post('/inventory-categories')
      .set(as(owner.token))
      .send({ organizationId: owner.organizationId, name: 'Abarrotes' })
      .expect(201);
    const stock = await http()
      .post('/restaurant-supplies')
      .set(as(owner.token))
      .send({
        restaurantId: owner.restaurantId,
        supply: {
          categoryId: inventoryCategory.body.data.id,
          code: 'ARROZ',
          name: 'Arroz',
          unitCode: 'KG',
        },
      })
      .expect(201);
    const categoryId = await expenseCategory('Insumos');

    const purchase = await http()
      .post(`/restaurant-supplies/${stock.body.data.id}/movements`)
      .set(as(owner.token))
      .send({
        type: 'PURCHASE',
        quantity: 10,
        unitCost: 4.5,
        supplier: 'Mercado Mayorista',
        registerExpense: { categoryId, paymentMethod: 'CASH' },
      })
      .expect(201);
    expect(purchase.body.data.restaurantSupply).toMatchObject({
      currentQuantity: 10,
      supplier: 'Mercado Mayorista',
    });
    const expenses = await http()
      .get('/expenses')
      .query({ restaurantId: owner.restaurantId, categoryId })
      .set(as(owner.token))
      .expect(200);
    expect(expenses.body.data.items).toEqual([
      expect.objectContaining({
        amount: 45,
        description: 'Compra de Arroz',
        expenseDate: today,
        paymentMethod: 'CASH',
        inventoryMovementId: purchase.body.data.movement.id,
        createdByUserId: owner.userId,
      }),
    ]);

    // Only a purchase with unit cost can become an expense.
    await http()
      .post(`/restaurant-supplies/${stock.body.data.id}/movements`)
      .set(as(owner.token))
      .send({ type: 'WASTE', quantity: 1, registerExpense: { categoryId } })
      .expect(400);
  });

  it('32/33. voids an expense with DELETE and counts the live ones per category', async () => {
    const categoryId = await expenseCategory('Servicios');
    const ids: string[] = [];
    for (const amount of [100, 50]) {
      const expense = await http()
        .post('/expenses')
        .set(as(owner.token))
        .send({
          restaurantId: owner.restaurantId,
          categoryId,
          description: 'Luz',
          amount,
          expenseDate: today,
        })
        .expect(201);
      ids.push(expense.body.data.id);
    }
    const voided = await http()
      .delete(`/expenses/${ids[0]}`)
      .set(as(owner.token))
      .expect(200);
    expect(voided.body.data.status).toBe('VOIDED');

    const categories = await http()
      .get('/expense-categories')
      .query({ organizationId: owner.organizationId })
      .set(as(owner.token))
      .expect(200);
    const servicios = categories.body.data.items.find(
      (category: { id: string }) => category.id === categoryId,
    );
    expect(servicios.expenseCount).toBe(1);
  });

  it('34. replaces the closure of a date keeping the previous one as history', async () => {
    const close = (body: Record<string, unknown>) =>
      http()
        .put('/daily-closures')
        .set(as(owner.token))
        .send({
          restaurantId: owner.restaurantId,
          businessDate: today,
          ...body,
        });

    const first = await close({ actualCash: 100 }).expect(201);
    const missingReason = await close({ actualCash: 120 }).expect(400);
    expect(missingReason.body.errorCode).toBe('VALIDATION');
    const second = await close({
      actualCash: 120,
      reason: 'Recuento de caja',
    }).expect(200);
    expect(second.body.data).toMatchObject({
      actualCash: 120,
      replacementReason: 'Recuento de caja',
      supersededAt: null,
    });

    const current = await http()
      .get('/daily-closures')
      .query({ restaurantId: owner.restaurantId })
      .set(as(owner.token))
      .expect(200);
    expect(
      current.body.data.items.map((closure: { id: string }) => closure.id),
    ).toEqual([second.body.data.id]);
    const history = await http()
      .get('/daily-closures')
      .query({ restaurantId: owner.restaurantId, includeSuperseded: true })
      .set(as(owner.token))
      .expect(200);
    expect(history.body.data.meta.total).toBe(2);
    const old = await http()
      .get(`/daily-closures/${first.body.data.id}`)
      .set(as(owner.token))
      .expect(200);
    expect(old.body.data).toMatchObject({
      actualCash: 100,
      supersededByClosureId: second.body.data.id,
    });
    // POST still refuses a date that is already closed.
    await http()
      .post('/daily-closures')
      .set(as(owner.token))
      .send({ restaurantId: owner.restaurantId, businessDate: today })
      .expect(409);
  });

  describe('roles and users', () => {
    let roleId: string;
    let membershipId: string;
    let userId: string;

    it('35/36. creates a role with its permissions and lists them with its members', async () => {
      const created = await http()
        .post('/roles')
        .set(as(owner.token))
        .send({
          organizationId: owner.organizationId,
          code: 'HOST',
          name: 'Anfitrión',
          permissions: ['attentions.manage', 'restaurants.read'],
        })
        .expect(201);
      roleId = created.body.data.id;
      expect(created.body.data).toMatchObject({
        permissions: ['attentions.manage', 'restaurants.read'],
        memberCount: 0,
      });

      const user = await testApp.app.get(UsersService).create({
        email: `host-${randomUUID()}@acmr.pe`,
        password: 'S3cret-password',
        firstName: 'Hugo',
      });
      userId = user.id;
      const membership = await http()
        .post('/memberships')
        .set(as(owner.token))
        .send({
          organizationId: owner.organizationId,
          userId,
          roleId,
          restaurantIds: [owner.restaurantId],
        })
        .expect(201);
      membershipId = membership.body.data.id;

      const roles = await http()
        .get('/roles')
        .query({ organizationId: owner.organizationId })
        .set(as(owner.token))
        .expect(200);
      const byCode = Object.fromEntries(
        roles.body.data.items.map((role: { code: string }) => [
          role.code,
          role,
        ]),
      );
      expect(byCode.HOST.memberCount).toBe(1);
      expect(byCode.OWNER.permissions).toContain('finance.manage');

      const edited = await http()
        .patch(`/roles/${roleId}`)
        .set(as(owner.token))
        .send({ permissions: ['kitchen.manage'] })
        .expect(200);
      expect(edited.body.data.permissions).toEqual(['kitchen.manage']);
      const unknown = await http()
        .patch(`/roles/${roleId}`)
        .set(as(owner.token))
        .send({ permissions: ['kitchen.cook'] })
        .expect(400);
      expect(unknown.body.errorCode).toBe('UNKNOWN_PERMISSIONS');
      await http()
        .patch(`/roles/${byCode.OWNER.id}`)
        .set(as(owner.token))
        .send({ permissions: [] })
        .expect(422);
      const inUse = await http()
        .delete(`/roles/${roleId}`)
        .set(as(owner.token))
        .expect(422);
      expect(inUse.body.errorCode).toBe('ROLE_IN_USE');
    });

    it('37/38. lists the users of the organization and changes their access in one call', async () => {
      const employee = await http()
        .post('/employees')
        .set(as(owner.token))
        .send({ organizationId: owner.organizationId, employeeCode: 'E-HUGO' })
        .expect(201);
      const all = await http()
        .post('/restaurants')
        .set(as(owner.token))
        .send({ organizationId: owner.organizationId, name: 'Sede Este' })
        .expect(201);

      const updated = await http()
        .patch(`/memberships/${membershipId}`)
        .set(as(owner.token))
        .send({
          restaurantIds: [owner.restaurantId, all.body.data.id],
          employeeId: employee.body.data.id,
        })
        .expect(200);
      expect(updated.body.data).toMatchObject({
        user: { id: userId, firstName: 'Hugo' },
        role: { id: roleId, code: 'HOST' },
        employeeId: employee.body.data.id,
      });
      expect(updated.body.data.restaurantIds).toHaveLength(2);

      const users = await http()
        .get('/memberships')
        .query({ organizationId: owner.organizationId })
        .set(as(owner.token))
        .expect(200);
      expect(users.body.data.items).toHaveLength(2);
      const linked = await http()
        .get(`/employees/${employee.body.data.id}`)
        .set(as(owner.token))
        .expect(200);
      expect(linked.body.data.userId).toBe(userId);

      // An employee already linked to someone else can't be taken.
      const ownerMembership = users.body.data.items.find(
        (item: { userId: string }) => item.userId === owner.userId,
      );
      const taken = await http()
        .patch(`/memberships/${ownerMembership.id}`)
        .set(as(owner.token))
        .send({ employeeId: employee.body.data.id })
        .expect(409);
      expect(taken.body.errorCode).toBe('EMPLOYEE_LINKED_TO_ANOTHER_USER');

      await http()
        .patch(`/memberships/${membershipId}`)
        .set(as(owner.token))
        .send({ employeeId: null, status: 'SUSPENDED' })
        .expect(200);
      const unlinked = await http()
        .get(`/employees/${employee.body.data.id}`)
        .set(as(owner.token))
        .expect(200);
      expect(unlinked.body.data.userId).toBeNull();
    });
  });
});
