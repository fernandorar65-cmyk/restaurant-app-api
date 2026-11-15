#!/usr/bin/env node
/**
 * Basic data to start working with the front and the mobile app:
 *
 * - Owner (dueño): user + organization + restaurant, a floor with 4 tables
 *   (with their QR) and an active menu with 3 sections and 7 products.
 * - Customer (comensal): user with a filled-in profile.
 *
 *   npm run seed:basic            # after npm run db:reset, or on any local DB
 *
 * Goes through the real API (in memory, no server needed), so the data is
 * exactly what the app would create. Only for local, non-production DBs.
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { AppModule } from '../dist/app.module.js';
import { configureHttpApp } from '../dist/common/infrastructure/http/configure-http-app.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
if (
  process.env.NODE_ENV === 'production' ||
  !LOCAL_HOSTS.includes(process.env.DB_HOST ?? 'localhost')
) {
  console.error('seed:basic solo corre contra una base local fuera de producción.');
  process.exit(1);
}

const PASSWORD = 'Demo1234!';
const OWNER = {
  email: 'owner@demo.pe',
  password: PASSWORD,
  firstName: 'Carla',
  lastName: 'Rojas',
  phone: '+51 987 654 321',
  organization: {
    name: 'Sabores Demo',
    legalName: 'Sabores Demo S.A.C.',
    taxIdentifier: '20123456789',
    currencyCode: 'PEN',
    timezone: 'America/Lima',
  },
  restaurant: {
    name: 'Sabores Demo - Miraflores',
    address: 'Av. Larco 123, Miraflores, Lima',
    phone: '+51 1 234 5678',
    email: 'miraflores@demo.pe',
  },
};
const CUSTOMER = {
  email: 'comensal@demo.pe',
  password: PASSWORD,
  firstName: 'Diego',
  lastName: 'Torres',
  phone: '+51 912 345 678',
};
// Section → products [code, name, price, description].
const MENU = {
  Entradas: [
    ['ENT-01', 'Causa limeña', 18, 'Papa amarilla, pollo y palta'],
    ['ENT-02', 'Tequeños', 15, 'Con salsa de guacamole'],
  ],
  Fondos: [
    ['FON-01', 'Lomo saltado', 38, 'Con papas fritas y arroz'],
    ['FON-02', 'Ají de gallina', 28, 'Con arroz y papa sancochada'],
    ['FON-03', 'Ceviche clásico', 35, 'Pescado del día, camote y choclo'],
  ],
  Bebidas: [
    ['BEB-01', 'Chicha morada', 8, 'Vaso de 500 ml'],
    ['BEB-02', 'Limonada', 7, 'Vaso de 500 ml'],
  ],
};

const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
configureHttpApp(app);
await app.init();

async function api(method, path, body, token) {
  let call = request(app.getHttpServer())[method](path);
  if (token) {
    call = call.set('Authorization', `Bearer ${token}`);
  }
  const response = await (body ? call.send(body) : call);
  if (response.status >= 400) {
    const error = new Error(
      `${method.toUpperCase()} ${path} → ${response.status} ${response.body?.errorCode ?? ''}: ${JSON.stringify(response.body?.message)}`,
    );
    error.errorCode = response.body?.errorCode;
    throw error;
  }
  return response.body.data;
}

try {
  // ---- Owner, organization and restaurant
  const owner = await api('post', '/api/v1/owner/auth/register', OWNER);
  const token = owner.accessToken;
  const organizationId = owner.organization.id;
  const restaurantId = owner.restaurant.id;

  // ---- Floor and tables with QR
  const floor = await api(
    'post',
    '/restaurant-floors',
    { restaurantId, name: 'Salón principal' },
    token,
  );
  const tables = [];
  for (let n = 1; n <= 4; n++) {
    tables.push(
      await api(
        'post',
        '/dining-tables',
        {
          floorId: floor.id,
          code: `M${n}`,
          name: `Mesa ${n}`,
          capacity: n <= 2 ? 2 : 4,
          positionX: 80 + ((n - 1) % 2) * 180,
          positionY: 80 + Math.floor((n - 1) / 2) * 160,
          generateQr: true,
        },
        token,
      ),
    );
  }

  // ---- Menu: one category and one section per group, products placed in it
  const menu = await api(
    'post',
    '/menus',
    { restaurantId, name: 'Carta principal' },
    token,
  );
  let productCount = 0;
  let sortOrder = 0;
  for (const [group, products] of Object.entries(MENU)) {
    const category = await api(
      'post',
      '/categories',
      { organizationId, name: group },
      token,
    );
    const section = await api(
      'post',
      `/menus/${menu.id}/sections`,
      { name: group, categoryId: category.id, sortOrder: sortOrder++ },
      token,
    );
    for (const [code, name, price, description] of products) {
      await api(
        'post',
        '/products',
        {
          restaurantId,
          categoryIds: [category.id],
          code,
          name,
          price,
          description,
          preparationMinutes: group === 'Bebidas' ? 3 : 15,
          menu: { menuId: menu.id, menuSectionId: section.id, sortOrder: productCount },
        },
        token,
      );
      productCount++;
    }
  }
  await api('patch', `/menus/${menu.id}`, { status: 'ACTIVE' }, token);

  // ---- Customer with profile
  const customer = await api('post', '/api/v1/customer/auth/register', CUSTOMER);
  await api(
    'patch',
    '/api/v1/customer/me',
    {
      dietaryPreferences: 'Sin cebolla',
      allergies: 'Maní',
      birthDate: '1995-03-14',
      marketingOptIn: false,
    },
    customer.accessToken,
  );

  console.log(`
Datos básicos creados (contraseña de ambos: ${PASSWORD})

  Dueño     ${OWNER.email}
            Organización "${OWNER.organization.name}"  ${organizationId}
            Sede "${OWNER.restaurant.name}"  ${restaurantId}
            1 piso, ${tables.length} mesas con QR, carta activa con ${Object.keys(MENU).length} secciones y ${productCount} productos

  Comensal  ${CUSTOMER.email}  (${customer.user.id})

QR de las mesas (el token solo se ve ahora; se puede regenerar con POST /dining-tables/{id}/qr-code):
${tables.map((table) => `  ${table.name}: ${table.qrUrl}`).join('\n')}
`);
} catch (error) {
  if (error.errorCode === 'DUPLICATE_EMAIL') {
    console.error(
      'Los usuarios de ejemplo ya existen. Para empezar de cero: npm run db:reset && npm run seed:basic',
    );
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
} finally {
  await app.close();
}
