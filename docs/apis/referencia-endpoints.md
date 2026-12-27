# Restaurant API | Referencia por contexto

La referencia documenta las **215 operaciones del OpenAPI local** en 9 archivos. Cada contexto incluye el propósito de sus rutas, acceso, parámetros, campos obligatorios, respuestas y modelos.

[Recorrido del comensal](#recorrido-del-comensal) · [Recorrido del personal](#recorrido-del-personal-del-restaurante) · [Convenciones](#convenciones-de-la-api) · [Errores generales](#errores-generales)

## Contextos

| Contexto | Endpoints | Cobertura |
| --- | ---: | --- |
| [Identidad y acceso](identidad-acceso.md) | 42 | Gestiona la sesión, el perfil y el acceso del comensal y del personal. Incluye membresías, roles y permisos de la organización. |
| [Organizaciones y sedes](organizaciones-sedes.md) | 37 | Configura organizaciones, sedes, pisos, mesas, códigos QR, empleados, puestos y áreas de trabajo. |
| [Catálogo y carta](catalogo-carta.md) | 38 | Expone sedes y carta al comensal y permite al equipo gestionar productos, categorías y menús. Valida el carrito con los precios del servidor. |
| [Atención, pedidos y cocina](atencion-pedidos.md) | 35 | Identifica la mesa, registra pedidos del comensal y del personal, sigue la preparación y entrega, y mantiene la cuenta y el historial de visitas. |
| [Pagos](pagos.md) | 13 | Permite al personal registrar cobros y consultar saldos. Incluye la administración de estados y eventos de proveedores para la plataforma. |
| [Inventario](inventario.md) | 28 | Gestiona insumos, stock por sede, movimientos, conteos y recetas. Incluye los catálogos técnicos administrados por la plataforma. |
| [Finanzas](finanzas.md) | 18 | Registra gastos y cierres diarios, y expone reportes de ventas, gastos y actividad por sede. |
| [Medios e imágenes](medios.md) | 1 | Recibe archivos de imagen autorizados para una sede y devuelve la URL de almacenamiento. |
| [Observabilidad](observabilidad.md) | 3 | Permite a la plataforma consultar errores registrados y ofrece una comprobación pública del estado de la API. |

## Recorrido del comensal

1. En mesa, resuelve el QR con `GET /api/v1/tables/qr/{token}`. La respuesta identifica la sede y la mesa. También puede indicar que la mesa tiene una atención activa. La consulta no ocupa la mesa.
2. Para elegir sede sin QR, usa `GET /api/v1/restaurants` o la ruta por slug. Con el ID de sede, abre `GET /api/v1/restaurants/{id}/menu`.
3. Antes de enviar, llama a `POST /api/v1/restaurants/{restaurant}/cart/validate`. Envía `fulfillmentMode` e `items` con `productId`, `quantity` y, opcionalmente, `unitPrice` para detectar cambios. Un `200` puede incluir `data.valid: false`. Revisa `issues` y `serviceIssues` antes de continuar.
4. Envía el primer pedido a `POST /api/v1/attentions`. En mesa usa el `qrToken`. Para recojo o delivery identifica el servicio con `restaurantId` y `fulfillmentMode`, o con `serviceTypeId`, y agrega `fulfillment`. Incluye la dirección en delivery.
5. Usa `data.id` como ID de atención. Para un invitado nuevo, conserva `data.guestToken` y envíalo como `X-Guest-Token` en consultas y operaciones posteriores. Un usuario con sesión puede identificarse con Bearer. El token QR identifica la mesa. El token de invitado identifica al participante.
6. Consulta `GET /api/v1/attentions/{id}` para actualizar el estado de platos o entrega. Envía otra ronda con `POST /api/v1/attentions/{id}/orders`. Reutiliza el mismo `requestId` al reintentar el mismo pedido y genera uno nuevo para otra ronda.
7. Consulta el desglose y el saldo con `GET /api/v1/attentions/{id}/bill`. `POST /api/v1/attentions/{id}/request-bill` avisa al local. El personal registra los cobros. Con sesión, el historial se consulta en `GET /api/v1/customer/me/attentions`.

Ejemplo de primer pedido en mesa, con valores ilustrativos que la app debe sustituir por los obtenidos del QR y la carta.

```http
POST /api/v1/attentions
Content-Type: application/json
```

```json
{
  "qrToken": "token-leido-del-qr",
  "requestId": "0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10",
  "displayName": "Ana",
  "items": [
    {
      "productId": "d93ebaa2-fb67-4357-ae9e-390478fb5138",
      "quantity": 2,
      "customerNote": "Sin cebolla"
    }
  ]
}
```

Devuelve `201` con [AttentionDetailResponseDto](atencion-pedidos.md#attentiondetailresponsedto) en `data`, incluidos los pedidos, los platos y la información de entrega cuando aplica.

## Recorrido del personal del restaurante

1. **Alta y acceso.** El dueño se registra en `POST /api/v1/owner/auth/register`. El personal inicia sesión en `POST /api/v1/owner/auth/login`. Usa el Bearer para las operaciones que lo requieren.
2. **Configurar la sede.** Administra sedes, pisos, mesas, QR, empleados y permisos. Configura las modalidades y los estados de la sede antes de operar.
3. **Publicar la carta.** Crea categorías y productos, organiza secciones del menú y activa la carta. Usa la API pública como comprobación de lo que verá el comensal.
4. **Atender y preparar.** Consulta el plano y las atenciones abiertas. El personal también puede abrir una atención y agregar pedidos. Usa las rutas de platos para confirmar el avance en cocina. En recojo o delivery, actualiza la entrega desde la atención.
5. **Cobrar y cerrar.** Consulta `GET /attentions/{id}/bill` y `GET /payments/balance/{attentionId}`. Registra un pago con `POST /payments`, verifica el saldo y cierra la atención con `POST /attentions/{id}/close`. Un pago pendiente requiere confirmación antes de contar como cobrado.
6. **Operar inventario y finanzas.** Registra compras, movimientos y conteos. Registra gastos o vincula la compra a un egreso. Usa `GET /daily-closures/preview` para revisar el día antes de generar el cierre.

Ejemplo de cobro por todo el saldo pendiente en efectivo.

```http
POST /payments
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "attentionId": "08d3eb38-2d96-4b93-8175-bbcb71f863b6",
  "requestId": "78403736-2f12-43da-a5cf-d4e9fece842d",
  "paymentMethod": "CASH",
  "allocationMode": "FULL"
}
```

Devuelve `201` con el pago registrado en `data`. Usa `AMOUNT` con `amount` para abonar un monto, o `ITEMS` con `allocations` para asignar el cobro a conceptos específicos.

## Convenciones de la API

### URL base

| Ambiente | URL |
| --- | --- |
| **Demo en Azure** | `https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net` |
| Local (`npm run start:dev`) | `http://localhost:3000` |
| Local como Azure Functions | `http://localhost:7071` |

No hay prefijo global: las rutas de autenticación y del comensal empiezan con `/api/v1/...`; las del panel van en la raíz (`/products`, `/attentions`...). Las rutas de esta guía se usan tal cual sobre la URL base: por ejemplo `GET https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net/api/v1/restaurants`.

Las rutas y contratos de esta referencia corresponden al código local. Los montos y recursos de los ejemplos son ilustrativos.

### Formato de las respuestas

Toda respuesta JSON viene en el mismo sobre. El contenido útil está en `data`.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Request successful",
  "data": { "id": "7c1e6f2a-…", "name": "Ceviche clásico" },
  "timestamp": "2026-11-08T20:15:00.000Z",
  "path": "/products/7c1e6f2a-…"
}
```

Los errores agregan `errorCode` (ver [errores generales](#errores-generales)) y `requestId`:

```json
{
  "success": false,
  "statusCode": 404,
  "errorCode": "PRODUCT_NOT_FOUND",
  "message": "No existe el producto con id \"…\"",
  "data": null,
  "timestamp": "2026-11-08T20:15:00.000Z",
  "path": "/products/…",
  "requestId": "8f0c2a91"
}
```

- `message` está en español y se puede mostrar al usuario; en `VALIDATION_ERROR` es una **lista** de mensajes.
- Cada respuesta trae el header `X-Request-Id`. Inclúyelo al reportar un error: con él se encuentra en los logs.
- Las respuestas `204` no tienen body.

### Listados paginados

Los listados aceptan `?page=` (desde 1) y `?limit=` (20 por defecto, máximo 100) y devuelven:

```json
{ "items": [], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }
```

En esta guía aparecen como `data` es `{ items: X[], meta: PageMetaDto }`.

### Sesión

1. **Login o registro** (`/api/v1/owner/auth/...` para el panel, `/api/v1/customer/auth/...` para el comensal) devuelve `accessToken` y `refreshToken`. Es la misma identidad: un usuario puede ser comensal y personal a la vez.
2. Envía `Authorization: Bearer <accessToken>` en cada request. El access token dura **15 minutos**.
3. Ante `401 INVALID_ACCESS_TOKEN`, llama a `/auth/refresh` con el `refreshToken`: devuelve un **par nuevo** y el refresh anterior deja de servir (rotación de un solo uso, dura **30 días**). Guarda siempre el último par. Si dos requests refrescan a la vez con el mismo token, solo una gana: centraliza el refresh en un solo lugar del cliente.
4. **Logout** invalida el refresh token.
5. Una cuenta inactiva o bloqueada puede recibir `403 ACCOUNT_DISABLED` al acceder a una ruta protegida.

En el panel, `GET /api/v1/owner/me/profile` (y el propio login) trae las organizaciones, sedes y permisos del usuario: úsalo para armar el menú y ocultar lo que no puede hacer.

### Comensal invitado (`X-Guest-Token`)

Las rutas `/api/v1/attentions/...` aceptan sesión **opcional**:

1. El comensal escanea el QR: `GET /api/v1/tables/qr/{token}` devuelve la sede, la mesa y la atención activa si la hay.
2. Si no tiene sesión, la primera orden (`POST /api/v1/attentions`) devuelve `guestToken` en `data`. Guárdalo en el dispositivo.
3. Envía `X-Guest-Token: <guestToken>` en las siguientes llamadas a esa atención (otra orden, ver estado, cuenta, pedir la cuenta).
4. Con sesión, basta `Authorization`. Solo los participantes de la atención pueden verla o modificarla (`403`).

### Reintentos seguros (`requestId`)

Las órdenes del comensal y los pagos piden un `requestId` (UUID generado por el cliente). Genera uno por acción del usuario y **reúsalo si reintentas** tras un timeout o error de red: el servidor responde con la orden o el pago original, sin duplicarlo.

### Cómo leer el acceso

| Valor | Qué significa |
| --- | --- |
| Público | No requiere sesión. |
| Público · sesión opcional | Comensal con sesión o invitado. |
| Participante | Identidad que forma parte de la atención, con Bearer o `X-Guest-Token`. |
| Sesión | Requiere `Authorization`. |
| Membresía | Sesión + membresía activa en la organización/sede del recurso. |
| Rol con permiso (por ejemplo `catalog.manage`) | Sesión + membresía + ese permiso en su rol. Sin él: `403 ACCESS_DENIED`. |
| Admin. de plataforma | Solo administradores de ACMR. |

Las rutas con alcance de organización o sede lo resuelven desde el ID del recurso en la ruta o desde un campo como `restaurantId` u `organizationId` en la consulta o el cuerpo. Si falta el identificador que la política de la ruta necesita, la API puede responder `400 TENANT_SCOPE_REQUIRED`.

### Convenciones de datos

- Los `id` son UUID.
- Fechas y horas: ISO 8601 en UTC (`2026-11-08T20:15:00.000Z`). Muéstralas en la zona de la sede (`timezone` de la sede, por defecto `America/Lima`).
- Fechas de negocio (`businessDate`, `expenseDate`, filtros `from`/`to`): `YYYY-MM-DD` en la zona de la sede.
- Montos: `number` en la moneda de la sede (`currencyCode`, por defecto `PEN`).
- El efecto de `DELETE` depende de la operación. Puede desactivar un registro, quitar una asociación o cancelar un plato. Consulta su sección antes de ejecutarla.
- Los enums se envían y reciben en mayúsculas (`DINE_IN`, `CASH`...).

## Errores generales

Usa `errorCode` para tomar decisiones en la app. El texto de `message` puede variar.

| errorCode | Status | Cuándo |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Body, query o parámetro inválido. `message` es una lista con cada problema. |
| `MISSING_ACCESS_TOKEN` | 401 | Falta `Authorization: Bearer <accessToken>`. |
| `INVALID_ACCESS_TOKEN` | 401 | Token vencido o inválido: renueva con `/auth/refresh` y reintenta una vez. |
| `INVALID_GUEST_TOKEN` | 400 | `X-Guest-Token` no es un UUID. |
| `NOT_FOUND` | 404 | La ruta no existe. |
| `DUPLICATE_RECORD` | 409 | Ya existe un registro con esos datos (carrera entre dos altas). |
| `REFERENCE_CONFLICT` | 409 | El registro está referenciado por otros datos. |
| `CONSTRAINT_VIOLATION` | 400 | Los datos no cumplen una regla del modelo. |
| `INTERNAL_ERROR` | 500 | Error inesperado. Reporta el `requestId` de la respuesta. |

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `ACCESS_DENIED` | 403 | (mensaje con datos del caso) |
| `ACCOUNT_DISABLED` | 403 | La cuenta está inactiva o bloqueada |
| `MISSING_ACCESS_POLICY` | 403 | Esta ruta no declara quién puede usarla |
| `TENANT_SCOPE_REQUIRED` | 400 | Indica … para acotar la consulta |
