import { randomUUID } from 'node:crypto';
import {
  as,
  createProduct,
  createTableWithQr,
  createTestApp,
  registerOwner,
  type Owner,
  type TestApp,
} from '../support/test-app.js';

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
}).format(new Date());

// Front gaps, batch 3 (items 21-30): bill, payments, menu admin and supplies.
describe('Front gaps 3: closing, payments, menu admin and supplies', () => {
  let testApp: TestApp;
  let owner: Owner;

  const http = () => testApp.http();

  const createMenu = async (name: string) =>
    (
      await http()
        .post('/menus')
        .set(as(owner.token))
        .send({ restaurantId: owner.restaurantId, name })
        .expect(201)
    ).body.data.id as string;

  const createSection = async (menuId: string, name: string) =>
    (
      await http()
        .post(`/menus/${menuId}/sections`)
        .set(as(owner.token))
        .send({ name })
        .expect(201)
    ).body.data.id as string;

  beforeAll(async () => {
    testApp = await createTestApp('restaurant_api_front_gaps_3');
    owner = await registerOwner(testApp, 'nora');
  });

  afterAll(async () => {
    await testApp?.close();
  });

  describe('a paid attention', () => {
    let attentionId: string;

    beforeAll(async () => {
      const productId = await createProduct(testApp, owner, { price: 25 });
      const { qrToken } = await createTableWithQr(testApp, owner);
      const opened = await http()
        .post('/api/v1/attentions')
        .send({
          qrToken,
          requestId: randomUUID(),
          items: [{ productId, quantity: 2 }],
        })
        .expect(201);
      attentionId = opened.body.data.id;
      await http()
        .post('/payments')
        .set(as(owner.token))
        .send({
          attentionId,
          requestId: randomUUID(),
          paymentMethod: 'YAPE',
          allocationMode: 'FULL',
        })
        .expect(201);
    });

    it('22. shows the staff bill with payments and what each product has paid', async () => {
      const bill = await http()
        .get(`/attentions/${attentionId}/bill`)
        .set(as(owner.token))
        .expect(200);
      expect(bill.body.data).toMatchObject({
        balance: 0,
        items: [{ paid: 50, balance: 0 }],
        payments: [{ paymentMethod: 'YAPE', amount: 50, status: 'PAID' }],
      });
    });

    it('21. closes once and answers the same when closing again', async () => {
      const first = await http()
        .post(`/attentions/${attentionId}/close`)
        .set(as(owner.token))
        .expect(200);
      const again = await http()
        .post(`/attentions/${attentionId}/close`)
        .set(as(owner.token))
        .expect(200);
      expect(again.body.data).toMatchObject({
        status: 'CLOSED',
        closedAt: first.body.data.closedAt,
      });
    });

    it('23. lists the payments of a period', async () => {
      const inPeriod = await http()
        .get('/payments')
        .query({ restaurantId: owner.restaurantId, from: today, to: today })
        .set(as(owner.token))
        .expect(200);
      expect(
        inPeriod.body.data.items.some(
          (payment: { attentionId: string }) =>
            payment.attentionId === attentionId,
        ),
      ).toBe(true);
      const later = await http()
        .get('/payments')
        .query({ restaurantId: owner.restaurantId, from: '2999-01-01' })
        .set(as(owner.token))
        .expect(200);
      expect(later.body.data.items).toEqual([]);
    });
  });

  it('24. keeps a single active menu per restaurant', async () => {
    const carta = await createMenu('Carta');
    const verano = await createMenu('Verano');
    await http()
      .patch(`/menus/${carta}`)
      .set(as(owner.token))
      .send({ status: 'ACTIVE' })
      .expect(200);
    await http()
      .patch(`/menus/${verano}`)
      .set(as(owner.token))
      .send({ status: 'ACTIVE' })
      .expect(200);
    const menus = await http()
      .get('/menus')
      .query({ restaurantId: owner.restaurantId })
      .set(as(owner.token))
      .expect(200);
    const status = Object.fromEntries(
      menus.body.data.items.map((menu: { id: string; status: string }) => [
        menu.id,
        menu.status,
      ]),
    );
    expect([status[carta], status[verano]]).toEqual(['INACTIVE', 'ACTIVE']);
  });

  it('26. retires a section with products only moving them to another one', async () => {
    const menuId = await createMenu('Bebidas');
    const old = await createSection(menuId, 'Gaseosas');
    const target = await createSection(menuId, 'Refrescos');
    const productId = await createProduct(testApp, owner, {
      name: 'Inca Kola',
    });
    await http()
      .post(`/menus/${menuId}/products`)
      .set(as(owner.token))
      .send({ productId, menuSectionId: old })
      .expect(201);

    const blocked = await http()
      .delete(`/menus/${menuId}/sections/${old}`)
      .set(as(owner.token))
      .expect(422);
    expect(blocked.body.errorCode).toBe('SECTION_HAS_PRODUCTS');
    await http()
      .patch(`/menus/${menuId}/sections/${old}`)
      .set(as(owner.token))
      .send({ isActive: false })
      .expect(422);
    await http()
      .delete(`/menus/${menuId}/sections/${old}`)
      .query({ moveProductsTo: target })
      .set(as(owner.token))
      .expect(200);

    // 27. The menu's products come with their product.
    const products = await http()
      .get(`/menus/${menuId}/products`)
      .set(as(owner.token))
      .expect(200);
    expect(products.body.data).toEqual([
      expect.objectContaining({
        productId,
        menuSectionId: target,
        product: expect.objectContaining({ id: productId, name: 'Inca Kola' }),
      }),
    ]);
  });

  it('28. creates a product with tags, portion and presentation, placed in the menu', async () => {
    const menuId = await createMenu('Marina');
    const sectionId = await createSection(menuId, 'Fríos');
    const created = await http()
      .post('/products')
      .set(as(owner.token))
      .send({
        restaurantId: owner.restaurantId,
        code: 'CEV',
        name: 'Ceviche',
        price: 35,
        tags: ['Picante', 'picante', ' marino '],
        portion: '300 g',
        presentation: 'Con camote y choclo',
        menu: { menuId, menuSectionId: sectionId, sortOrder: 1 },
      })
      .expect(201);
    expect(created.body.data).toMatchObject({
      tags: ['Picante', 'marino'],
      portion: '300 g',
      presentation: 'Con camote y choclo',
    });
    const entries = await http()
      .get(`/menus/${menuId}/products`)
      .set(as(owner.token))
      .expect(200);
    expect(entries.body.data[0]).toMatchObject({
      menuSectionId: sectionId,
      product: { id: created.body.data.id },
    });

    // A section of another menu is rejected and nothing is created.
    const other = await createMenu('Otra');
    await http()
      .post('/products')
      .set(as(owner.token))
      .send({
        restaurantId: owner.restaurantId,
        code: 'TIR',
        name: 'Tiradito',
        price: 30,
        menu: { menuId: other, menuSectionId: sectionId },
      })
      .expect(404);
    const products = await http()
      .get('/products')
      .query({ restaurantId: owner.restaurantId })
      .set(as(owner.token))
      .expect(200);
    expect(
      products.body.data.items.some(
        (product: { code: string }) => product.code === 'TIR',
      ),
    ).toBe(false);

    // The public menu search also looks at the tags.
    await http()
      .patch(`/menus/${menuId}`)
      .set(as(owner.token))
      .send({ status: 'ACTIVE' })
      .expect(200);
    const found = await http()
      .get(`/api/v1/restaurants/${owner.restaurantId}/menu/search`)
      .query({ q: 'marino' })
      .expect(200);
    expect(
      found.body.data.map((product: { name: string }) => product.name),
    ).toEqual(['Ceviche']);
  });

  it('29/30. creates a supply right at the restaurant, with its supplier', async () => {
    const category = await http()
      .post('/inventory-categories')
      .set(as(owner.token))
      .send({ organizationId: owner.organizationId, name: 'Verduras' })
      .expect(201);
    const newSupply = {
      categoryId: category.body.data.id,
      code: 'CEBOLLA',
      name: 'Cebolla roja',
      unitCode: 'KG',
    };
    const created = await http()
      .post('/restaurant-supplies')
      .set(as(owner.token))
      .send({
        restaurantId: owner.restaurantId,
        supply: newSupply,
        minimumQuantity: 5,
        supplier: 'Mercado Mayorista',
      })
      .expect(201);
    expect(created.body.data).toMatchObject({
      supply: { code: 'CEBOLLA', name: 'Cebolla roja', unitCode: 'KG' },
      currentQuantity: 0,
      minimumQuantity: 5,
      supplier: 'Mercado Mayorista',
    });

    const changed = await http()
      .patch(`/restaurant-supplies/${created.body.data.id}`)
      .set(as(owner.token))
      .send({ supplier: 'Distribuidora Lima' })
      .expect(200);
    expect(changed.body.data.supplier).toBe('Distribuidora Lima');

    // Same code again: rejected before anything is written.
    await http()
      .post('/restaurant-supplies')
      .set(as(owner.token))
      .send({ restaurantId: owner.restaurantId, supply: newSupply })
      .expect(409);
    await http()
      .post('/restaurant-supplies')
      .set(as(owner.token))
      .send({ restaurantId: owner.restaurantId })
      .expect(400);
  });
});
