import { randomUUID } from 'node:crypto';
import { MembershipsService } from '../../src/iam/application/memberships/memberships.service.js';
import { RolesService } from '../../src/iam/application/roles/roles.service.js';
import { UsersService } from '../../src/iam/application/users/users.service.js';
import {
  as,
  createProduct,
  createTableWithQr,
  createTestApp,
  registerOwner,
  type Owner,
  type TestApp,
} from '../support/test-app.js';

// Front gaps, batch 2 (items 11-20): organization, restaurants, room and orders.
describe('Front gaps 2: restaurants, room and order board', () => {
  let testApp: TestApp;
  let owner: Owner;

  const http = () => testApp.http();

  /** An ADMIN of the owner's organization limited to some restaurants, logged in. */
  async function restrictedAdmin(restaurantIds: string[]): Promise<string> {
    const email = `admin-${randomUUID()}@acmr.pe`;
    const user = await testApp.app.get(UsersService).create({
      email,
      password: 'S3cret-password',
      firstName: 'Admin',
    });
    const roles = await testApp.app
      .get(RolesService)
      .findPage(
        { organizationId: owner.organizationId },
        { page: 1, limit: 50 },
      );
    await testApp.app.get(MembershipsService).create({
      organizationId: owner.organizationId,
      userId: user.id,
      roleId: roles.items.find((role) => role.code === 'ADMIN')!.id,
      allRestaurants: false,
      restaurantIds,
    });
    const login = await http()
      .post('/api/v1/owner/auth/login')
      .send({ email, password: 'S3cret-password' })
      .expect(200);
    return login.body.data.accessToken;
  }

  beforeAll(async () => {
    testApp = await createTestApp('restaurant_api_front_gaps_2');
    owner = await registerOwner(testApp, 'laura');
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it('12. lists only the organizations of the user', async () => {
    await registerOwner(testApp, 'mario');
    const response = await http()
      .get('/organizations')
      .set(as(owner.token))
      .expect(200);
    expect(
      response.body.data.items.map((org: { id: string }) => org.id),
    ).toEqual([owner.organizationId]);
  });

  it('13/14. lists the reachable restaurants, gives the creator access and its floors', async () => {
    const admin = await restrictedAdmin([owner.restaurantId]);
    const created = await http()
      .post('/restaurants')
      .set(as(admin))
      .send({
        organizationId: owner.organizationId,
        name: 'Sede Norte',
        floorsCount: 2,
      })
      .expect(201);
    const newId = created.body.data.id;

    const floors = await http()
      .get('/restaurant-floors')
      .query({ restaurantId: newId })
      .set(as(admin))
      .expect(200);
    expect(
      floors.body.data.items.map((floor: { name: string }) => floor.name),
    ).toEqual(['Piso 1', 'Piso 2']);

    // A third restaurant the admin can't reach stays out of their list.
    await http()
      .post('/restaurants')
      .set(as(owner.token))
      .send({ organizationId: owner.organizationId, name: 'Sede Sur' })
      .expect(201);
    const mine = await http()
      .get('/restaurants')
      .query({ organizationId: owner.organizationId })
      .set(as(admin))
      .expect(200);
    const byId = (a: string, b: string) => a.localeCompare(b);
    expect(
      mine.body.data.items
        .map((restaurant: { id: string }) => restaurant.id)
        .sort(byId),
    ).toEqual([owner.restaurantId, newId].sort(byId));
    const all = await http()
      .get('/restaurants')
      .query({ organizationId: owner.organizationId })
      .set(as(owner.token))
      .expect(200);
    expect(all.body.data.meta.total).toBe(3);

    const overview = await http()
      .get('/reports/restaurants-overview')
      .query({ organizationId: owner.organizationId })
      .set(as(admin))
      .expect(200);
    expect(overview.body.data).toHaveLength(2);
    expect(overview.body.data[0]).toMatchObject({
      activeAttentions: 0,
      today: { netSales: 0 },
    });
  });

  it('15. retires a floor with tables only moving them to another floor', async () => {
    const { tableId, floorId } = await createTableWithQr(testApp, owner);
    const other = await http()
      .post('/restaurant-floors')
      .set(as(owner.token))
      .send({ restaurantId: owner.restaurantId, name: 'Terraza' })
      .expect(201);
    const blocked = await http()
      .delete(`/restaurant-floors/${floorId}`)
      .set(as(owner.token))
      .expect(422);
    expect(blocked.body.errorCode).toBe('FLOOR_HAS_TABLES');
    await http()
      .delete(`/restaurant-floors/${floorId}`)
      .query({ moveTablesTo: other.body.data.id })
      .set(as(owner.token))
      .expect(200);
    const table = await http()
      .get(`/dining-tables/${tableId}`)
      .set(as(owner.token))
      .expect(200);
    expect(table.body.data.floorId).toBe(other.body.data.id);
  });

  it('16. creates the table with its QR ready to scan', async () => {
    const { floorId } = await createTableWithQr(testApp, owner);
    const created = await http()
      .post('/dining-tables')
      .set(as(owner.token))
      .send({ floorId, code: 'QR-1', name: 'Mesa QR', capacity: 2 })
      .expect(201);
    expect(created.body.data.qrUrl).toContain(created.body.data.qrToken);
    const resolved = await http()
      .get(`/api/v1/tables/qr/${created.body.data.qrToken}`)
      .expect(200);
    expect(resolved.body.data.table.id).toBe(created.body.data.id);
    const withoutQr = await http()
      .post('/dining-tables')
      .set(as(owner.token))
      .send({ floorId, code: 'QR-2', name: 'Sin QR', generateQr: false })
      .expect(201);
    expect(withoutQr.body.data.qrToken).toBeNull();
  });

  describe('with an active attention', () => {
    let tableId: string;
    let attentionId: string;

    beforeAll(async () => {
      const productId = await createProduct(testApp, owner, { price: 30 });
      const table = await createTableWithQr(testApp, owner);
      tableId = table.tableId;
      const opened = await http()
        .post('/api/v1/attentions')
        .send({
          qrToken: table.qrToken,
          requestId: randomUUID(),
          items: [{ productId, quantity: 1 }],
        })
        .expect(201);
      attentionId = opened.body.data.id;
      await http()
        .post(`/attentions/${attentionId}/orders`)
        .set(as(owner.token))
        .send({ requestId: randomUUID(), items: [{ productId, quantity: 2 }] })
        .expect(201);
    });

    it('17. keeps an occupied table in service', async () => {
      const response = await http()
        .delete(`/dining-tables/${tableId}`)
        .set(as(owner.token))
        .expect(422);
      expect(response.body.errorCode).toBe('TABLE_HAS_ACTIVE_ATTENTION');
      await http()
        .patch(`/dining-tables/${tableId}`)
        .set(as(owner.token))
        .send({ operationalStatus: 'MAINTENANCE' })
        .expect(422);
      await http()
        .patch(`/dining-tables/${tableId}`)
        .set(as(owner.token))
        .send({ capacity: 6 })
        .expect(200);
    });

    it('18. lists the active attentions with their items', async () => {
      const response = await http()
        .get('/attentions')
        .query({ restaurantId: owner.restaurantId, active: true })
        .set(as(owner.token))
        .expect(200);
      const board = response.body.data.items.find(
        (attention: { id: string }) => attention.id === attentionId,
      );
      expect(board.items).toHaveLength(2);
      const future = await http()
        .get('/attentions')
        .query({ restaurantId: owner.restaurantId, from: '2999-01-01' })
        .set(as(owner.token))
        .expect(200);
      expect(future.body.data.items).toEqual([]);
    });

    it("19. confirms the staff's order on submission, in the name of the session user", async () => {
      const detail = await http()
        .get(`/attentions/${attentionId}`)
        .set(as(owner.token))
        .expect(200);
      const [diners, staff] = detail.body.data.orders;
      expect(diners.status).toBe('SUBMITTED');
      expect(staff).toMatchObject({
        status: 'CONFIRMED',
        submittedByUserId: owner.userId,
      });
      expect(staff.items[0].status).toBe('SUBMITTED');
    });
  });
});
