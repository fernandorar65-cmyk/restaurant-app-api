import { app as functions, HttpRequest } from '@azure/functions';
import { randomUUID } from 'node:crypto';
import {
  createTestDatabase,
  type TestDatabase,
} from '../support/test-database.js';

type Bridge = typeof import('../../src/azure/http-bridge.js');

// The Azure Functions HTTP entry point, without the Functions host: the
// same request objects the runtime builds, through the real application.
describe('Azure Functions HTTP bridge', () => {
  let database: TestDatabase;
  let bridge: Bridge;
  let previousDatabase: string | undefined;

  const call = async (
    method: string,
    path: string,
    init: { body?: unknown; headers?: Record<string, string> } = {},
  ) => {
    const response = await bridge.handleHttp(
      new HttpRequest({
        method,
        url: `https://acmr-api.azurewebsites.net${path}`,
        headers: {
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...init.headers,
        },
        body: init.body ? { string: JSON.stringify(init.body) } : undefined,
      }),
    );
    const text = Buffer.from(response.body as Uint8Array).toString('utf8');
    return {
      status: response.status,
      headers: response.headers as Headers,
      json: text ? (JSON.parse(text) as Record<string, any>) : null,
    };
  };

  beforeAll(async () => {
    database = await createTestDatabase('restaurant_api_azure_bridge');
    previousDatabase = process.env.DB_DATABASE;
    process.env.DB_DATABASE = database.name;
    process.env.SWAGGER_ENABLED = 'false';
    // Imported only now: ConfigModule.forRoot reads the environment when loaded.
    bridge = await import('../../src/azure/http-bridge.js');
  });

  afterAll(async () => {
    await (await bridge?.nestApp())?.close();
    process.env.DB_DATABASE = previousDatabase;
    delete process.env.SWAGGER_ENABLED;
    await database?.drop();
  });

  it('serves public routes with the usual envelope and keeps their paths', async () => {
    const response = await call('GET', '/api/v1/restaurants?page=1&limit=5');
    expect(response.status).toBe(200);
    expect(response.json).toMatchObject({
      success: true,
      path: '/api/v1/restaurants?page=1&limit=5',
      data: { items: [], meta: { page: 1, limit: 5 } },
    });
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('carries bodies, auth headers and errors through', async () => {
    const registered = await call('POST', '/api/v1/owner/auth/register', {
      body: {
        email: `azure-${randomUUID()}@acmr.pe`,
        password: 'S3cret-password',
        firstName: 'Azure',
        organization: { name: 'Org Azure' },
      },
    });
    expect(registered.status).toBe(201);
    const token = registered.json!.data.accessToken as string;

    const me = await call('GET', '/api/v1/owner/me', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.status).toBe(200);
    expect(me.json!.data.firstName).toBe('Azure');

    const anonymous = await call('GET', '/api/v1/owner/me');
    expect(anonymous.status).toBe(401);
    expect(anonymous.json!.errorCode).toBe('MISSING_ACCESS_TOKEN');
    const invalid = await call('POST', '/api/v1/owner/auth/login', {
      body: {},
    });
    expect(invalid.status).toBe(400);
  });

  it('answers CORS preflights', async () => {
    const response = await call('OPTIONS', '/products', {
      headers: {
        origin: 'https://app.acmr.pe',
        'access-control-request-method': 'POST',
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(
      'https://app.acmr.pe',
    );
  });

  it('starts the application once per instance', async () => {
    expect(await bridge.nestApp()).toBe(await bridge.nestApp());
  });

  it('runs the error log cleanup of the timer trigger', async () => {
    await expect(bridge.purgeErrorLogs()).resolves.toBeUndefined();
  });

  describe('one function per endpoint', () => {
    type Registered = { name: string; methods: string[]; route: string };
    let registered: Registered[];
    let timers: string[];

    beforeAll(async () => {
      registered = [];
      timers = [];
      const http = vi
        .spyOn(functions, 'http')
        .mockImplementation((name, options) => {
          registered.push({
            name,
            methods: options.methods ?? [],
            route: options.route ?? '',
          });
        });
      const timer = vi.spyOn(functions, 'timer').mockImplementation((name) => {
        timers.push(name);
      });
      await import('../../src/azure/function-app.js');
      http.mockRestore();
      timer.mockRestore();
    });

    /** Azure route template → `/products/:id` (constraints dropped). */
    const asExpressPath = (route: string) =>
      `/${route.replace(/\{(\w+)(?::[^}]*\))?\}/g, ':$1')}`;

    /** Does this Azure route template match `path`? (no catch-alls in use) */
    const matches = (route: string, path: string) => {
      const template = route === '' ? [] : route.split('/');
      const segments = path === '' ? [] : path.split('/');
      return (
        template.length === segments.length &&
        template.every((part, i) => {
          const parameter = /^\{\w+(?::regex\((.*)\))?\}$/.exec(part);
          if (!parameter) {
            return part.toLowerCase() === segments[i].toLowerCase();
          }
          return !parameter[1] || new RegExp(parameter[1]).test(segments[i]);
        })
      );
    };

    it('registers a function for every route Express serves', async () => {
      const express = (await bridge.nestApp())
        .getHttpAdapter()
        .getInstance() as {
        router: {
          stack: {
            route?: { path: string; methods: Record<string, boolean> };
          }[];
        };
      };
      // "/" is reserved by the host (see function-app.ts).
      const served = express.router.stack.flatMap((layer) =>
        layer.route && layer.route.path !== '/'
          ? Object.keys(layer.route.methods)
              .filter((method) => method !== '_all')
              .map((method) => `${method.toUpperCase()} ${layer.route!.path}`)
          : [],
      );
      const functionsByRoute = registered.flatMap((fn) =>
        fn.methods
          .filter((method) => method !== 'HEAD' && method !== 'OPTIONS')
          .map((method) => `${method} ${asExpressPath(fn.route)}`),
      );
      expect(served.length).toBeGreaterThan(100);
      expect(new Set(functionsByRoute)).toEqual(new Set(served));
      expect(functionsByRoute).toHaveLength(served.length);
    });

    it('never lets two functions match the same request', () => {
      // The host tries routes by function name and takes the first match,
      // so overlapping routes would steal each other's requests.
      const fixedByPosition = new Map<string, Set<string>>();
      for (const fn of registered) {
        fn.route.split('/').forEach((part, i) => {
          if (!part.startsWith('{')) {
            const key = `${fn.route.split('/').length}:${i}`;
            fixedByPosition.set(
              key,
              (fixedByPosition.get(key) ?? new Set()).add(part),
            );
          }
        });
      }
      const conflicts: string[] = [];
      for (const fn of registered) {
        const parts = fn.route === '' ? [] : fn.route.split('/');
        // Each parameter tried with a neutral value and with every fixed
        // segment other routes have in that position.
        let paths: string[][] = [[]];
        parts.forEach((part, i) => {
          const options = part.startsWith('{')
            ? [
                'x',
                ...(fixedByPosition.get(`${parts.length}:${i}`) ?? []),
              ].filter((value) => matches(part, value))
            : [part];
          paths = paths.flatMap((path) =>
            options.map((value) => [...path, value]),
          );
        });
        for (const path of paths.map((segments) => segments.join('/'))) {
          for (const method of fn.methods.filter((m) => m !== 'OPTIONS')) {
            const owners = registered.filter(
              (other) =>
                other.methods.includes(method) && matches(other.route, path),
            );
            if (owners.length !== 1) {
              conflicts.push(
                `${method} /${path}: ${owners.map((o) => o.name).join(', ')}`,
              );
            }
          }
        }
      }
      expect(conflicts).toEqual([]);
    });

    it('gives each function a unique, readable name and answers preflights', () => {
      const names = registered.map((fn) => fn.name);
      expect(new Set(names).size).toBe(names.length);
      const byName = new Map(registered.map((fn) => [fn.name, fn]));
      expect(byName.get('Products_findOne')).toMatchObject({
        route: 'products/{id}',
        methods: expect.arrayContaining(['GET', 'HEAD']),
      });
      // The host disables a function whose route and method repeat another
      // one's: each route has exactly one function answering its preflight.
      const byRouteAndMethod = new Map<string, string>();
      for (const fn of registered) {
        for (const method of fn.methods) {
          const key = `${method} ${fn.route}`;
          expect(byRouteAndMethod.get(key), key).toBeUndefined();
          byRouteAndMethod.set(key, fn.name);
        }
      }
      for (const route of new Set(registered.map((fn) => fn.route))) {
        expect(byRouteAndMethod.has(`OPTIONS ${route}`), route).toBe(true);
      }
      // A parameter gives way to the fixed segment of another endpoint.
      expect(
        registered.find((fn) => fn.route.startsWith('daily-closures/{id')),
      ).toMatchObject({
        route: 'daily-closures/{id:regex(^(?!(?:preview)$))}',
      });
      expect(registered.some((fn) => fn.route === '')).toBe(false);
      // No catch-all; Swagger off in this test (SWAGGER_ENABLED=false).
      expect(registered.some((fn) => fn.route.includes('*'))).toBe(false);
      expect(timers).toEqual(['errorLogRetention']);
    });

    it('serves a request through the function of its endpoint', async () => {
      const response = await call('GET', '/api/v1/restaurants/not-a-uuid/menu');
      expect(response.status).toBe(400);
    });
  });
});
