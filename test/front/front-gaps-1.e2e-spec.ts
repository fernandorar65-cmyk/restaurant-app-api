import { randomUUID } from 'node:crypto';
import { UsersService } from '../../src/iam/application/users/users.service.js';
import { UserStatus } from '../../src/iam/domain/enums/user-status.enum.js';
import {
  as,
  createTestApp,
  registerCustomer,
  registerOwner,
  type TestApp,
} from '../support/test-app.js';

// Front gaps, batch 1 (items 1-10): diner profile and staff session.
describe('Front gaps 1: diner profile and staff session', () => {
  let testApp: TestApp;

  const http = () => testApp.http();

  beforeAll(async () => {
    testApp = await createTestApp('restaurant_api_front_gaps_1');
  });

  afterAll(async () => {
    await testApp?.close();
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
