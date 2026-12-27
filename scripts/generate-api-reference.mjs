#!/usr/bin/env node
/**
 * Writes docs/endpoints/api-frontend-mobile.md: every endpoint, its fields,
 * the models and the error codes, for the web and mobile clients.
 *
 *   npm run docs:api                       # boots the app (needs the DB of .env)
 *   node scripts/generate-api-reference.mjs openapi.json   # or http://host/docs-json
 *
 * The endpoints come from the OpenAPI document (the same one /docs serves)
 * and the error codes from the domain error classes, so the file follows
 * the code. Don't edit it by hand: regenerate it.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = join(root, 'docs/endpoints/api-frontend-mobile.md');
const LIST_OUTPUT = join(root, 'docs/endpoints/endpoints-por-seccion.md');
const BASE_URL = 'https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net';
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

// ---------------------------------------------------------------- input

async function loadDocument(source) {
  if (source?.startsWith('http')) {
    return (await fetch(source)).json();
  }
  if (source) {
    return JSON.parse(readFileSync(source, 'utf8'));
  }
  process.env.SWAGGER_ENABLED ??= 'true';
  await import('reflect-metadata');
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import(join(root, 'dist/app.module.js'));
  const { createOpenApiDocument } = await import(
    join(root, 'dist/common/infrastructure/http/openapi.js')
  );
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  try {
    return createOpenApiDocument(app);
  } finally {
    await app.close();
  }
}

// ---------------------------------------------------------------- sections

/** Tag → title, in the order each part of the document shows them. */
const PARTS = [
  {
    title: 'App del comensal',
    intro:
      'Rutas del cliente final: explorar sedes y carta, escanear el QR de la mesa, pedir, ver la cuenta y su cuenta de usuario. El login es opcional en casi todas: sin sesión, el comensal es un invitado identificado por `X-Guest-Token`.',
    tags: {
      'customer/auth': 'Autenticación del comensal',
      'customer/me': 'Perfil del comensal',
      'customer/storefront': 'Sedes y carta',
      'customer/tables': 'QR de la mesa',
      'customer/cart': 'Carrito (pedidos para llevar o delivery)',
      'customer/attentions': 'Pedidos en la mesa',
    },
  },
  {
    title: 'Panel del restaurante (dueño y personal)',
    intro:
      'Rutas del dueño y del personal. Todas requieren sesión; además, las que operan sobre una organización o una sede exigen una membresía en ella y, según la ruta, un permiso de su rol (columna **Acceso**).',
    tags: {
      'owner/auth': 'Autenticación del dueño y del personal',
      'owner/me': 'Mi cuenta y mis accesos',
      'organizations/organizations': 'Organizaciones',
      'organizations/restaurants': 'Sedes',
      'organizations/restaurant-floors': 'Pisos',
      'organizations/dining-tables': 'Mesas y QR',
      'attention/floor-plan': 'Plano del salón',
      'organizations/employees': 'Empleados',
      'organizations/work-areas': 'Áreas de trabajo',
      'organizations/job-positions': 'Puestos',
      'iam/users': 'Usuarios',
      'iam/memberships': 'Usuarios de la organización (membresías)',
      'iam/roles': 'Roles',
      'iam/permissions': 'Permisos',
      'catalog/categories': 'Categorías de productos',
      'catalog/products': 'Productos',
      'catalog/menus': 'Menús',
      'attention/settings': 'Estados y tipos de servicio',
      'attention/attentions': 'Atenciones (mesas y pedidos)',
      'attention/order-items': 'Platos (cocina)',
      'payments/payments': 'Pagos',
      'inventory/catalog': 'Unidades y tipos de movimiento',
      'inventory/categories': 'Categorías de insumos',
      'inventory/supplies': 'Insumos',
      'inventory/restaurant-supplies': 'Stock por sede',
      'inventory/movements': 'Movimientos de inventario',
      'inventory/recipes': 'Recetas',
      'finance/expense-categories': 'Categorías de gastos',
      'finance/expenses': 'Gastos',
      'finance/daily-closures': 'Cierres del día',
      'finance/reports': 'Reportes',
      'media/uploads': 'Imágenes',
    },
  },
  {
    title: 'Administración de la plataforma',
    intro:
      'Solo para administradores de ACMR (`isPlatformAdmin: true` en el login). No es parte de la app de un restaurante.',
    tags: {
      'platform/payments': 'Catálogos de pagos',
      'platform/inventory': 'Catálogos de inventario',
      'platform/error-logs': 'Errores registrados',
    },
  },
];
const SKIPPED_TAGS = new Set(['health']);

// ---------------------------------------------------------------- markdown helpers

const slugs = new Map();
/** GitHub's heading anchor, made unique like GitHub does. */
function anchor(text) {
  const base = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
  const seen = slugs.get(base) ?? 0;
  slugs.set(base, seen + 1);
  return seen === 0 ? base : `${base}-${seen}`;
}

const cell = (text) =>
  String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();

function table(headers, rows) {
  if (rows.length === 0) {
    return '';
  }
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n');
}

// ---------------------------------------------------------------- schemas

let schemas = {};
const schemaAnchors = new Map();
const usedSchemas = new Set();

const refName = (ref) => ref.split('/').pop();

function schemaLink(name) {
  usedSchemas.add(name);
  return `[${name}](#${name.toLowerCase()})`;
}

/** Readable type of a schema, with links to the models. */
function typeOf(schema) {
  if (!schema) {
    return 'any';
  }
  if (schema.$ref) {
    return schemaLink(refName(schema.$ref));
  }
  if (schema.allOf?.length === 1) {
    return typeOf(schema.allOf[0]) + (schema.nullable ? ' | null' : '');
  }
  if (schema.oneOf || schema.anyOf) {
    return (schema.oneOf ?? schema.anyOf).map(typeOf).join(' | ');
  }
  let type;
  if (schema.enum) {
    type = schema.enum.map((value) => `\`${value}\``).join(' | ');
  } else if (schema.type === 'array') {
    const items = typeOf(schema.items);
    type = items.includes(' ') ? `(${items})[]` : `${items}[]`;
  } else if (schema.type === 'object' && schema.properties) {
    type = `{ ${Object.entries(schema.properties)
      .map(([key, value]) => `${key}: ${typeOf(value)}`)
      .join(', ')} }`;
  } else if (schema.type === 'object') {
    type = 'object';
  } else if (schema.format === 'uuid') {
    type = 'string (uuid)';
  } else if (schema.format === 'date-time') {
    type = 'string (fecha-hora ISO)';
  } else if (schema.format === 'date') {
    type = 'string (YYYY-MM-DD)';
  } else if (schema.type === 'number' || schema.type === 'integer') {
    type = 'number';
  } else {
    type = schema.type ?? 'any';
  }
  return schema.nullable ? `${type} | null` : type;
}

/** Description column: text, default, limits and example. */
function notes(schema = {}) {
  const parts = [];
  const target = schema.allOf?.length === 1 && !schema.description ? {} : schema;
  if (target.description) {
    const text = target.description.trim();
    parts.push(/[.!?)]$/.test(text) ? text : `${text}.`);
  }
  if (schema.default !== undefined) {
    parts.push(`Por defecto: \`${JSON.stringify(schema.default)}\`.`);
  }
  const limits = [
    schema.minimum !== undefined && `mín. ${schema.minimum}`,
    schema.maximum !== undefined && `máx. ${schema.maximum}`,
    schema.minLength !== undefined && `mín. ${schema.minLength} caracteres`,
    schema.maxLength !== undefined && `máx. ${schema.maxLength} caracteres`,
    schema.minItems !== undefined && `mín. ${schema.minItems} elementos`,
    schema.maxItems !== undefined && `máx. ${schema.maxItems} elementos`,
  ].filter(Boolean);
  if (limits.length > 0) {
    parts.push(`(${limits.join(', ')})`);
  }
  if (schema.example !== undefined && !schema.enum) {
    parts.push(`Ej.: \`${JSON.stringify(schema.example)}\``);
  }
  return parts.join(' ');
}

function fieldRows(schema) {
  const resolved = schema?.$ref ? schemas[refName(schema.$ref)] : schema;
  const required = new Set(resolved?.required ?? []);
  return Object.entries(resolved?.properties ?? {}).map(([name, property]) => [
    `\`${name}\``,
    typeOf(property),
    required.has(name) ? 'sí' : 'no',
    notes(property),
  ]);
}

// ---------------------------------------------------------------- operations

const ACCESS = {
  public: () => 'público',
  session: () => 'sesión',
  platform: () => 'plataforma',
  tenant: (access) => (access.permission ? `\`${access.permission}\`` : 'miembro'),
};

function accessOf(operation) {
  const access = operation['x-access'];
  const label = access ? ACCESS[access.type](access) : '—';
  const headers = (operation.parameters ?? []).filter(
    (parameter) => parameter.in === 'header',
  );
  return headers.some((header) => header.name.toLowerCase() === 'x-guest-token')
    ? `${label} (sesión opcional / \`X-Guest-Token\`)`
    : label;
}

const GENERIC_ERRORS = new Set(['400', '401', '403', '404']);

function successOf(operation) {
  const [status, response] =
    Object.entries(operation.responses).find(([code]) => code.startsWith('2')) ??
    [];
  const schema = response?.content?.['application/json']?.schema;
  const data = schema?.allOf?.[1]?.properties?.data;
  return { status, data, description: response?.description };
}

function renderOperation(path, method, operation, lines) {
  const heading = `\`${method.toUpperCase()}\` ${path}`;
  lines.push(`#### ${heading}`, '');
  lines.push(`${operation.summary}.`.replace(/\.\.$/, '.'), '');
  // openapi.ts appends who may call it as the last paragraph: shown below.
  const paragraphs = (operation.description ?? '').split('\n\n');
  const details = paragraphs.slice(0, -1).join('\n\n').trim();
  if (details) {
    lines.push(`${details}.`.replace(/\.\.$/, '.'), '');
  }
  lines.push(`**Acceso:** ${accessOf(operation)}`, '');

  const parameters = operation.parameters ?? [];
  const byPlace = (place) => parameters.filter((p) => p.in === place);
  const parameterRows = (list) =>
    list.map((p) => [
      `\`${p.name}\``,
      typeOf(p.schema),
      p.required ? 'sí' : 'no',
      notes({ ...p.schema, description: p.description ?? p.schema?.description }),
    ]);
  for (const [place, title] of [
    ['path', 'Parámetros de ruta'],
    ['query', 'Query'],
    ['header', 'Headers'],
  ]) {
    const list = byPlace(place);
    if (list.length > 0) {
      lines.push(
        `**${title}:**`,
        '',
        table(['Nombre', 'Tipo', 'Requerido', 'Notas'], parameterRows(list)),
        '',
      );
    }
  }

  const body =
    operation.requestBody?.content?.['application/json']?.schema ??
    operation.requestBody?.content?.['multipart/form-data']?.schema;
  if (body) {
    const multipart = !!operation.requestBody.content['multipart/form-data'];
    const name = body.$ref ? ` (${schemaLink(refName(body.$ref))})` : '';
    const rows = fieldRows(body);
    lines.push(
      `**Body${multipart ? ' (`multipart/form-data`)' : ' (JSON)'}**${name}:`,
      '',
      rows.length > 0
        ? table(['Campo', 'Tipo', 'Requerido', 'Notas'], rows)
        : `\`${typeOf(body)}\``,
      '',
    );
  }

  const success = successOf(operation);
  if (success.status === '204') {
    lines.push('**Respuesta:** `204` sin contenido.', '');
  } else if (success.data) {
    lines.push(
      `**Respuesta \`${success.status}\`:** \`data\` es ${typeOf(success.data)}`,
      '',
    );
  } else if (success.status) {
    lines.push(`**Respuesta \`${success.status}\`.**`, '');
  }

  const specific = Object.entries(operation.responses).filter(
    ([code]) => !code.startsWith('2') && !GENERIC_ERRORS.has(code),
  );
  if (specific.length > 0) {
    lines.push(
      '**Errores propios:**',
      '',
      ...specific.map(([code, response]) => `- \`${code}\`: ${response.description}`),
      '',
    );
  }
  return heading;
}

// ---------------------------------------------------------------- error codes

const STATUS_BY_BASE = {
  NotFoundDomainError: 404,
  ConflictDomainError: 409,
  ValidationDomainError: 400,
  UnauthorizedDomainError: 401,
  ForbiddenDomainError: 403,
  BusinessRuleDomainError: 422,
  UnavailableDomainError: 503,
};

const CONTEXTS = {
  iam: 'Identidad y acceso',
  organizations: 'Organizaciones, sedes, mesas y personal',
  catalog: 'Catálogo y carta',
  attention: 'Atenciones y pedidos',
  payments: 'Pagos',
  inventory: 'Inventario',
  finance: 'Finanzas',
  media: 'Imágenes',
  observability: 'Plataforma',
  common: 'Generales',
};

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

function errorCatalog() {
  const errors = [];
  const classPattern =
    /export class (\w+) extends (\w+DomainError)\s*\{([\s\S]*?)\n\}/g;
  for (const file of sourceFiles(join(root, 'src'))) {
    const source = readFileSync(file, 'utf8');
    for (const [, name, base, body] of source.matchAll(classPattern)) {
      const status = STATUS_BY_BASE[base];
      if (!status) {
        continue;
      }
      const call = /super\(([\s\S]*?)\);/.exec(body)?.[1] ?? '';
      const explicit = /,\s*'([A-Z][A-Z0-9_]+)'\s*,?\s*$/.exec(call)?.[1];
      const code =
        explicit ??
        name
          .replace(/(DomainError|Error)$/, '')
          .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
          .toUpperCase();
      const literal = /^\s*(['`])([\s\S]*?)\1/.exec(call);
      const message = literal
        ? literal[2].replace(/\$\{[^}]*\}/g, '…').replace(/\s+/g, ' ')
        : '(mensaje con datos del caso)';
      const context = relative(join(root, 'src'), file).split('/')[0];
      errors.push({ code, status, message, context });
    }
  }
  const unique = new Map();
  for (const error of errors) {
    const key = `${error.context}:${error.code}`;
    if (!unique.has(key)) {
      unique.set(key, error);
    }
  }
  return [...unique.values()];
}

// ---------------------------------------------------------------- document

function render(document) {
  schemas = document.components.schemas;
  const operations = Object.entries(document.paths).flatMap(([path, item]) =>
    METHODS.filter((method) => item[method]).map((method) => ({
      path,
      method,
      operation: item[method],
      tag: item[method].tags?.[0],
    })),
  );
  const knownTags = new Set(PARTS.flatMap((part) => Object.keys(part.tags)));
  const unknown = operations.filter(
    (op) => !knownTags.has(op.tag) && !SKIPPED_TAGS.has(op.tag),
  );
  if (unknown.length > 0) {
    throw new Error(
      `Tags without a section in PARTS: ${[...new Set(unknown.map((op) => op.tag))].join(', ')}`,
    );
  }
  const documented = operations.filter((op) => !SKIPPED_TAGS.has(op.tag));
  const count = (type) =>
    documented.filter((op) => op.operation['x-access']?.type === type).length;

  const body = [];
  const toc = [];

  PARTS.forEach((part, index) => {
    const partTitle = `${index + 2}. ${part.title}`;
    body.push(`## ${partTitle}`, '', part.intro, '');
    toc.push(`- [${partTitle}](#${anchor(partTitle)})`);
    for (const [tag, title] of Object.entries(part.tags)) {
      const ops = documented.filter((op) => op.tag === tag);
      if (ops.length === 0) {
        continue;
      }
      const sectionTitle = `${title}`;
      body.push(`### ${sectionTitle}`, '');
      toc.push(`  - [${sectionTitle}](#${anchor(sectionTitle)}) (${ops.length})`);
      const summaryAt = body.length;
      body.push('');
      const rows = [];
      for (const op of ops) {
        const heading = renderOperation(op.path, op.method, op.operation, body);
        rows.push([
          `[\`${op.method.toUpperCase()}\` ${op.path}](#${anchor(heading)})`,
          op.operation.summary,
          accessOf(op.operation),
        ]);
      }
      body.splice(
        summaryAt,
        1,
        table(['Endpoint', 'Qué hace', 'Acceso'], rows),
        '',
      );
    }
  });

  // Error codes
  const errorsTitle = `${PARTS.length + 2}. Códigos de error`;
  toc.push(`- [${errorsTitle}](#${anchor(errorsTitle)})`);
  body.push(
    `## ${errorsTitle}`,
    '',
    'Decide en el cliente por `errorCode` (estable), no por `message` (texto en español que puede cambiar). El `status` HTTP agrupa: `400` datos inválidos, `401` sin sesión, `403` sin acceso, `404` no existe, `409` conflicto con el estado actual (reintenta tras recargar), `422` regla de negocio, `503` servicio no disponible.',
    '',
    '### Generales',
    '',
    table(
      ['errorCode', 'Status', 'Cuándo'],
      [
        ['`VALIDATION_ERROR`', 400, 'Body, query o parámetro inválido. `message` es una lista con cada problema.'],
        ['`MISSING_ACCESS_TOKEN`', 401, 'Falta `Authorization: Bearer <accessToken>`.'],
        ['`INVALID_ACCESS_TOKEN`', 401, 'Token vencido o inválido: renueva con `/auth/refresh` y reintenta una vez.'],
        ['`INVALID_GUEST_TOKEN`', 400, '`X-Guest-Token` no es un UUID.'],
        ['`NOT_FOUND`', 404, 'La ruta no existe.'],
        ['`DUPLICATE_RECORD`', 409, 'Ya existe un registro con esos datos (carrera entre dos altas).'],
        ['`REFERENCE_CONFLICT`', 409, 'El registro está referenciado por otros datos.'],
        ['`CONSTRAINT_VIOLATION`', 400, 'Los datos no cumplen una regla del modelo.'],
        ['`INTERNAL_ERROR`', 500, 'Error inesperado. Reporta el `requestId` de la respuesta.'],
      ],
    ),
    '',
  );
  const catalog = errorCatalog();
  for (const [context, title] of Object.entries(CONTEXTS)) {
    const rows = catalog
      .filter((error) => error.context === context)
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((error) => [`\`${error.code}\``, error.status, error.message]);
    if (rows.length > 0) {
      body.push(`### ${title}`, '', table(['errorCode', 'Status', 'Mensaje'], rows), '');
    }
  }

  // Models: only those reachable from the documented endpoints.
  const modelsTitle = `${PARTS.length + 3}. Modelos`;
  toc.push(`- [${modelsTitle}](#${anchor(modelsTitle)})`);
  const models = [];
  const rendered = new Set();
  const queue = () => [...usedSchemas].filter((name) => !rendered.has(name));
  for (let pending = queue(); pending.length > 0; pending = queue()) {
    for (const name of pending.sort()) {
      rendered.add(name);
      const schema = schemas[name];
      if (!schema) {
        continue;
      }
      const rows = fieldRows(schema);
      models.push({
        name,
        text: [
          `### ${name}`,
          '',
          schema.description ? `${schema.description}\n` : '',
          rows.length > 0
            ? table(['Campo', 'Tipo', 'Requerido', 'Notas'], rows)
            : `\`${typeOf({ ...schema, $ref: undefined })}\``,
          '',
        ]
          .filter((line) => line !== '')
          .join('\n'),
      });
    }
  }
  body.push(
    `## ${modelsTitle}`,
    '',
    'Forma de cada objeto que aparece en los bodies y en `data`. Los campos `| null` vienen siempre, con `null` cuando no hay valor; los que no son requeridos pueden no venir.',
    '',
    ...models.sort((a, b) => a.name.localeCompare(b.name)).map((m) => `${m.text}\n`),
  );

  const intro = INTRO.replace('{{TOTAL}}', String(documented.length))
    .replace('{{PUBLIC}}', String(count('public')))
    .replace('{{SESSION}}', String(count('session')))
    .replace('{{TENANT}}', String(count('tenant')))
    .replace('{{PLATFORM}}', String(count('platform')));
  return [
    intro,
    '## Índice',
    '',
    '- [1. Lo básico](#1-lo-básico)',
    ...toc,
    '',
    BASICS,
    ...body,
  ].join('\n');
}

const INTRO = `# API Restaurant: referencia para frontend y mobile

Todos los endpoints que pueden usar la web y la app móvil (**{{TOTAL}}**), con sus parámetros, bodies, respuestas, modelos y códigos de error.

> Generado desde el código (OpenAPI + errores del dominio) con \`npm run docs:api\`. No lo edites a mano: regenéralo cuando cambie la API. Swagger interactivo en \`/docs\`.

| Acceso | Endpoints |
| --- | --- |
| Públicos (o de comensal con login opcional) | {{PUBLIC}} |
| Solo sesión | {{SESSION}} |
| Miembro de la organización/sede (con o sin permiso) | {{TENANT}} |
| Administración de la plataforma | {{PLATFORM}} |
`;

const BASICS = `## 1. Lo básico

### URL base

| Ambiente | URL |
| --- | --- |
| **Demo en Azure** | \`https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net\` |
| Local (\`npm run start:dev\`) | \`http://localhost:3000\` |
| Local como Azure Functions | \`http://localhost:7071\` |

No hay prefijo global: las rutas de autenticación y del comensal empiezan con \`/api/v1/...\`; las del panel van en la raíz (\`/products\`, \`/attentions\`...). Las rutas de esta guía se usan tal cual sobre la URL base: por ejemplo \`GET https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net/api/v1/restaurants\`.

Cómo configurar esa URL en la web y en la app móvil (variables de entorno, \`localhost\` en el emulador, headers): [configurar-api-frontend.md](configurar-api-frontend.md). Swagger para probar en vivo: [\`/docs/\`](https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net/docs/).

### Formato de las respuestas

Toda respuesta JSON viene en el mismo sobre. El contenido útil está en \`data\`.

\`\`\`json
{
  "success": true,
  "statusCode": 200,
  "message": "Request successful",
  "data": { "id": "7c1e6f2a-…", "name": "Ceviche clásico" },
  "timestamp": "2026-11-08T20:15:00.000Z",
  "path": "/products/7c1e6f2a-…"
}
\`\`\`

Los errores agregan \`errorCode\` (ver [códigos de error](#${PARTS.length + 2}-códigos-de-error)) y \`requestId\`:

\`\`\`json
{
  "success": false,
  "statusCode": 404,
  "errorCode": "PRODUCT_NOT_FOUND",
  "message": "No existe el producto con id \\"…\\"",
  "data": null,
  "timestamp": "2026-11-08T20:15:00.000Z",
  "path": "/products/…",
  "requestId": "8f0c2a91"
}
\`\`\`

- \`message\` está en español y se puede mostrar al usuario; en \`VALIDATION_ERROR\` es una **lista** de mensajes.
- Cada respuesta trae el header \`X-Request-Id\`. Inclúyelo al reportar un error: con él se encuentra en los logs.
- Las respuestas \`204\` no tienen body.

### Listados paginados

Los listados aceptan \`?page=\` (desde 1) y \`?limit=\` (20 por defecto, máximo 100) y devuelven:

\`\`\`json
{ "items": [ … ], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
\`\`\`

En esta guía aparecen como \`data\` es \`{ items: X[], meta: PageMetaDto }\`.

### Sesión

1. **Login o registro** (\`/api/v1/owner/auth/...\` para el panel, \`/api/v1/customer/auth/...\` para el comensal) devuelve \`accessToken\` y \`refreshToken\`. Es la misma identidad: un usuario puede ser comensal y personal a la vez.
2. Envía \`Authorization: Bearer <accessToken>\` en cada request. El access token dura **15 minutos**.
3. Ante \`401 INVALID_ACCESS_TOKEN\`, llama a \`/auth/refresh\` con el \`refreshToken\`: devuelve un **par nuevo** y el refresh anterior deja de servir (rotación de un solo uso, dura **30 días**). Guarda siempre el último par. Si dos requests refrescan a la vez con el mismo token, solo una gana: centraliza el refresh en un solo lugar del cliente.
4. **Logout** invalida el refresh token.
5. Una cuenta inactiva o bloqueada recibe \`403 ACCOUNT_DISABLED\` en cualquier ruta.

En el panel, \`GET /api/v1/owner/me/profile\` (y el propio login) trae las organizaciones, sedes y permisos del usuario: úsalo para armar el menú y ocultar lo que no puede hacer.

### Comensal invitado (\`X-Guest-Token\`)

Las rutas \`/api/v1/attentions/...\` aceptan sesión **opcional**:

1. El comensal escanea el QR: \`GET /api/v1/tables/qr/{token}\` devuelve la sede, la mesa y la atención activa si la hay.
2. Si no tiene sesión, la primera orden (\`POST /api/v1/attentions\`) devuelve \`guestToken\` en \`data\`. Guárdalo en el dispositivo.
3. Envía \`X-Guest-Token: <guestToken>\` en las siguientes llamadas a esa atención (otra orden, ver estado, cuenta, pedir la cuenta).
4. Con sesión, basta \`Authorization\`. Solo los participantes de la atención pueden verla o modificarla (\`403\`).

### Reintentos seguros (\`requestId\`)

Las órdenes del comensal y los pagos piden un \`requestId\` (UUID generado por el cliente). Genera uno por acción del usuario y **reúsalo si reintentas** tras un timeout o error de red: el servidor responde con la orden o el pago original, sin duplicarlo.

### Acceso (columna **Acceso**)

| Valor | Qué significa |
| --- | --- |
| \`público\` | No requiere sesión. |
| \`público (sesión opcional / X-Guest-Token)\` | Comensal: con sesión o como invitado. |
| \`sesión\` | Requiere \`Authorization\`. |
| \`miembro\` | Sesión + membresía activa en la organización/sede del recurso. |
| \`area.accion\` (por ejemplo \`catalog.manage\`) | Sesión + membresía + ese permiso en su rol. Sin él: \`403 ACCESS_DENIED\`. |
| \`plataforma\` | Solo administradores de ACMR. |

Muchas rutas del panel necesitan saber sobre qué organización o sede actúan: \`restaurantId\` u \`organizationId\` en la query o el body. Sin él responden \`400 TENANT_SCOPE_REQUIRED\`.

### Convenciones de datos

- Los \`id\` son UUID.
- Fechas y horas: ISO 8601 en UTC (\`2026-11-08T20:15:00.000Z\`). Muéstralas en la zona de la sede (\`timezone\` de la sede, por defecto \`America/Lima\`).
- Fechas de negocio (\`businessDate\`, \`expenseDate\`, filtros \`from\`/\`to\`): \`YYYY-MM-DD\` en la zona de la sede.
- Montos: \`number\` en la moneda de la sede (\`currencyCode\`, por defecto \`PEN\`).
- \`DELETE\` hace baja lógica (el registro queda inactivo), salvo en asociaciones (permisos de un rol, productos de un menú...), que se quitan.
- Los enums se envían y reciben en mayúsculas (\`DINE_IN\`, \`CASH\`...).
`;

// ---------------------------------------------------------------- main

/** Short list: one line per endpoint, by section, public or JWT. */
function renderList(document) {
  const lines = [
    '# Endpoints por sección',
    '',
    `Todos los endpoints de la API publicada, agrupados por sección, con su URL completa y si son públicos o necesitan JWT. URL base: \`${BASE_URL}\`.`,
    '',
    '> Generado desde el código con `npm run docs:api`. Detalle de cada endpoint (parámetros, body, respuesta, errores) en [api-frontend-mobile.md](api-frontend-mobile.md); configuración del front en [configurar-api-frontend.md](configurar-api-frontend.md); prueba en vivo en [Swagger](' + BASE_URL + '/docs/).',
    '',
    '**Acceso:**',
    '',
    '- **público**: sin token.',
    '- **público · JWT opcional**: rutas del comensal; con sesión envía `Authorization: Bearer <token>`, sin sesión `X-Guest-Token: <guestToken>`.',
    '- **JWT**: requiere `Authorization: Bearer <accessToken>` (del login). Si además dice un permiso (p. ej. `catalog.manage`), el rol del usuario debe tenerlo.',
    '- **JWT · admin plataforma**: solo administradores de ACMR.',
    '',
  ];
  const operations = Object.entries(document.paths).flatMap(([path, item]) =>
    METHODS.filter((method) => item[method]).map((method) => ({
      path,
      method,
      operation: item[method],
    })),
  );
  const access = (operation) => {
    const rule = operation['x-access'];
    const guest = (operation.parameters ?? []).some(
      (p) => p.in === 'header' && p.name.toLowerCase() === 'x-guest-token',
    );
    if (!rule || rule.type === 'public') {
      return guest ? 'público · JWT opcional' : 'público';
    }
    if (rule.type === 'platform') {
      return 'JWT · admin plataforma';
    }
    if (rule.type === 'tenant' && rule.permission) {
      return `JWT · ${rule.permission}`;
    }
    return 'JWT';
  };
  let total = 0;
  PARTS.forEach((part) => {
    lines.push(`## ${part.title}`, '');
    for (const [tag, title] of Object.entries(part.tags)) {
      const ops = operations.filter((op) => op.operation.tags?.[0] === tag);
      if (ops.length === 0) {
        continue;
      }
      lines.push(`### ${title}`, '');
      for (const op of ops) {
        total++;
        lines.push(
          `- \`${op.method.toUpperCase()}\` \`${BASE_URL}${op.path}\` **(${access(op.operation)})** — ${op.operation.summary}`,
        );
      }
      lines.push('');
    }
  });
  lines.splice(4, 0, `**${total} endpoints.**`, '');
  return lines.join('\n');
}

const document = await loadDocument(process.argv[2]);
writeFileSync(OUTPUT, render(document));
writeFileSync(LIST_OUTPUT, renderList(document));
console.log(`${relative(root, LIST_OUTPUT)} generado`);
console.log(`${relative(root, OUTPUT)} generado`);
process.exit(0);
