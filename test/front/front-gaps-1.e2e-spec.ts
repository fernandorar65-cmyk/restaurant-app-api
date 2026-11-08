import { randomUUID } from 'node:crypto';
import { UsersService } from '../../src/iam/application/users/users.service.js';
import { UserStatus } from '../../src/iam/domain/enums/user-status.enum.js';
import {
  as,
  createProduct,
  createTableWithQr,
  createTestApp,
  registerCustomer,
  registerOwner,
  type Owner,
  type TestApp,
} from '../support/test-app.js';

// Front gaps, batch 1 (items 1-10): diner flow and staff session.
describe('Front gaps 1: QR, cart, bill, diner profile and staff session', () => {
  let testApp: TestApp;
  let owner: Owner;
  let slug: string;
  let productId: string;

  const http = () => testApp.http();

  const floorPlanTable = async (tableId: string) => {
    const plan = await http()
      .get('/floor-plan')
      .query({ restaurantId: owner.restaurantId })
      .set(as(owner.token))
      .expect(200);
    return plan.body.data.tables.find(
      (table: { id: string }) => table.id === tableId,
    );
  };

  beforeAll(async () => {
    testApp = await createTestApp('restaurant_api_front_gaps_1');
    owner = await registerOwner(testApp, 'gabriela');
    productId = await createProduct(testApp, owner, { price: 20 });
    const restaurant = await http()
      .get(`/restaurants/${owner.restaurantId}`)
      .set(as(owner.token))
      .expect(200);
    slug = restaurant.body.data.slug;
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it('1. resolves the QR with the table capacity and floor', async () => {
    const table = await createTableWithQr(testApp, owner);
    const response = await http()
      .get(`/api/v1/tables/qr/${table.qrToken}`)
      .expect(200);
    expect(response.body.data.table).toMatchObject({
      id: table.tableId,
      capacity: 4,
      floorId: table.floorId,
    });
    expect(response.body.data.activeAttention).toBeNull();
  });

  it('1. rejects the QR of an inactive restaurant', async () => {
    const other = await registerOwner(testApp, 'hector');
    const table = await createTableWithQr(testApp, other);
    await http()
      .delete(`/restaurants/${other.restaurantId}`)
      .set(as(other.token))
      .expect(200);
    await http().get(`/api/v1/tables/qr/${table.qrToken}`).expect(404);
  });

  it('2. validates the cart by restaurant id or slug, with server prices', async () => {
    for (const restaurant of [owner.restaurantId, slug]) {
      const response = await http()
        .post(`/api/v1/restaurants/${restaurant}/cart/validate`)
        .send({
          fulfillmentMode: 'DINE_IN',
          items: [{ productId, quantity: 2, unitPrice: 18 }],
        })
        .expect(200);
      expect(response.body.data).toMatchObject({
        items: [{ productId, unitPrice: 20, subtotal: 40 }],
        minimumOrderAmount: 0,
        issues: [{ productId, code: 'PRICE_CHANGED', price: 20 }],
      });
    }
  });

  it('3. only a dine-in order occupies the table, never scanning the QR', async () => {
    const table = await createTableWithQr(testApp, owner);
    await http().get(`/api/v1/tables/qr/${table.qrToken}`).expect(200);
    expect((await floorPlanTable(table.tableId)).occupancy).toBe('AVAILABLE');

    // Pickup can't take a table even when it comes from the table's QR.
    const types = await http()
      .get('/service-types')
      .query({ restaurantId: owner.restaurantId })
      .set(as(owner.token))
      .expect(200);
    const pickup = types.body.data.find(
      (type: { fulfillmentMode: string }) => type.fulfillmentMode === 'PICKUP',
    );
    await http()
      .patch(`/service-types/${pickup.id}`)
      .set(as(owner.token))
      .send({ isActive: true })
      .expect(200);
    await http()
      .post('/api/v1/attentions')
      .send({
        qrToken: table.qrToken,
        fulfillmentMode: 'PICKUP',
        fulfillment: { customerName: 'Ana', customerPhone: '999888777' },
        requestId: randomUUID(),
        items: [{ productId, quantity: 1 }],
      })
      .expect(400);
    expect((await floorPlanTable(table.tableId)).occupancy).toBe('AVAILABLE');

    await http()
      .post('/api/v1/attentions')
      .send({
        qrToken: table.qrToken,
        requestId: randomUUID(),
        items: [{ productId, quantity: 1 }],
      })
      .expect(201);
    expect((await floorPlanTable(table.tableId)).occupancy).toBe('OCCUPIED');
  });

  it('4. shows the bill with its payments and what each product still owes', async () => {
    const table = await createTableWithQr(testApp, owner);
    const opened = await http()
      .post('/api/v1/attentions')
      .send({
        qrToken: table.qrToken,
        requestId: randomUUID(),
        items: [{ productId, quantity: 2 }],
      })
      .expect(201);
    const attentionId = opened.body.data.id;
    const guestToken = opened.body.data.guestToken;
    const [item] = opened.body.data.orders[0].items;
    await http()
      .post('/payments')
      .set(as(owner.token))
      .send({
        attentionId,
        requestId: randomUUID(),
        paymentMethod: 'CASH',
        allocationMode: 'ITEMS',
        allocations: [{ orderItemId: item.id, amount: 15 }],
        amount: 15,
      })
      .expect(201);

    const bill = await http()
      .get(`/api/v1/attentions/${attentionId}/bill`)
      .set('X-Guest-Token', guestToken)
      .expect(200);
    expect(bill.body.data).toMatchObject({
      total: 40,
      paid: 15,
      balance: 25,
      items: [{ id: item.id, subtotal: 40, paid: 15, balance: 25 }],
      payments: [{ paymentMethod: 'CASH', amount: 15, status: 'PAID' }],
    });
  });

  it('6/7. keeps allergies, birthday and marketing consent in the diner profile', async () => {
    const diner = await registerCustomer(testApp, 'ines');
    const updated = await http()
      .patch('/api/v1/customer/me')
      .set(as(diner.token))
      .send({
        allergies: 'Maní',
        birthDate: '1994-05-21',
        marketingOptIn: true,
      })
      .expect(200);
    expect(updated.body.data).toMatchObject({
      allergies: 'Maní',
      birthDate: '1994-05-21',
      marketingOptIn: true,
    });
    const me = await http()
      .get('/api/v1/customer/me')
      .set(as(diner.token))
      .expect(200);
    expect(me.body.data.birthDate).toBe('1994-05-21');
    await http()
      .patch('/api/v1/customer/me')
      .set(as(diner.token))
      .send({ birthDate: '2999-01-01' })
      .expect(400);
  });

  it('8. returns role, restaurants and permissions on staff login', async () => {
    const email = `jorge-${randomUUID()}@acmr.pe`;
    await http()
      .post('/api/v1/owner/auth/register')
      .send({
        email,
        password: 'S3cret-password',
        firstName: 'Jorge',
        organization: { name: 'Org Jorge' },
      })
      .expect(201);
    const login = await http()
      .post('/api/v1/owner/auth/login')
      .send({ email, password: 'S3cret-password' })
      .expect(200);
    expect(login.body.data.accessToken).toEqual(expect.any(String));
    expect(login.body.data.access).toEqual([
      expect.objectContaining({
        organizationName: 'Org Jorge',
        role: expect.objectContaining({ code: 'OWNER' }),
        allRestaurants: true,
      }),
    ]);
    expect(login.body.data.access[0].permissions).toContain('catalog.manage');
  });

  it('10. logs a blocked user out on the next request', async () => {
    const blocked = await registerOwner(testApp, 'karla');
    await http().get('/api/v1/owner/me').set(as(blocked.token)).expect(200);
    await testApp.app
      .get(UsersService)
      .update(blocked.userId, { status: UserStatus.BLOCKED });
    const response = await http()
      .get('/api/v1/owner/me')
      .set(as(blocked.token))
      .expect(403);
    expect(response.body.errorCode).toBe('ACCOUNT_DISABLED');
  });
});
