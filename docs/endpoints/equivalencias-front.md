# Equivalencias: rutas del front → backend

Para el equipo del front. [endponits-a-hacer.md](endponits-a-hacer.md) lista la API que el front necesita, con rutas anidadas bajo `/owner/...`. El backend sigue su propia convención, y el front adapta sus URLs a ella:

- **Comensal y auth**: bajo `/api/v1/...`.
- **Portal del personal**: recursos planos en la raíz, filtrados por query (`?restaurantId=`), no anidados por sede.

Este documento cubre los 19 endpoints que faltaban y se implementaron el 2026-11-01. El detalle de cada ruta está en [endpoints-actuales.md](endpoints-actuales.md) (marcadas con 🆕) y en Swagger (`/docs`).

## Rutas

| # | El front pedía | Ruta en el backend | Diferencias de contrato |
|---|---|---|---|
| 1 | `GET /restaurants` | `GET /api/v1/restaurants` | Paginado (`items` + `meta`). Trae `services` (modalidades activas: `fulfillmentMode`, `minimumOrderAmount` y `deliveryFee`) en lugar de `fulfillment`. No hay `imageUrl`, `category` ni `cuisine`: no existen en el modelo |
| 2 | `GET /restaurants/slug/:slug` | `GET /api/v1/restaurants/slug/:slug` | Igual |
| 3 | `GET /restaurants/:id` | `GET /api/v1/restaurants/:id` | Igual. Una sede inactiva responde 404 |
| 4 | `GET /restaurants/:id/menu` | `GET /api/v1/restaurants/:id/menu` | Responde `{ menu, sections, products }`: las "categorías" de la carta son las **secciones** del menú vigente. `products[].menuSectionId` apunta a la sección. Sin menú vigente: `menu: null` y listas vacías |
| 5 | `GET /restaurants/:id/menu/search?q=&limit=6` | `GET /api/v1/restaurants/:id/menu/search?q=&limit=6` | Busca en nombre y descripción (no hay tags). Devuelve productos con la misma forma que la carta |
| 6 | `PATCH /customer/me/password` | `PATCH /api/v1/customer/me/password` | Contraseña actual incorrecta → **401** `INVALID_CREDENTIALS`, no 422 (igual que el personal) |
| 7 | `GET /customer/me/attentions` | `GET /api/v1/customer/me/attentions` | Paginado. Cada visita: `attention`, `restaurant { id, name, slug }`, `items` cobrables, `total`, `paid`, `balance` |
| 8 | `GET /owner/me/profile` | `GET /api/v1/owner/me/profile` | Trae además `access[]` por organización (rol, sedes y `permissions`). Sirve también para armar el menú del portal |
| 9 | `GET /owner/restaurants/:id/operation` | `GET /floor-plan?restaurantId=` | `floors`, `tables` (con `occupancy` y su atención activa) y `kpis`. Las mesas se identifican por `id`/`code`, no por número. No trae `staff`, `stations` ni `alerts` |
| 10 | `GET /owner/attentions/:id/timeline` | `GET /attentions/:id/timeline` | Lista de eventos con `type`, `at`, `productName`, `previousStatus`/`newStatus` y `userId` (no `userName`) |
| 11 | `POST /owner/ordered-products/status` | `POST /order-items/status` | Cuerpo `{ restaurantId, items: [{ id, version? }], status \| statusId, reason? }`. El control optimista es por `version`, no por `fromStatus`. `failed[]` trae `errorCode` además de `message` |
| 12 | `PATCH /owner/payments/:id/status` | `PATCH /payments/:id/status` | Estados en mayúsculas (`PAID`, `FAILED`...). Sin reembolsos por ahora: `REFUNDED` → 422 `REFUNDS_NOT_ENABLED` |
| 13 | `PUT .../menu-categories/order` | `PUT /menus/:menuId/sections/order` | Cuerpo `{ ids }` con **todas** las secciones del menú; si falta o sobra alguna → 400 `INVALID_REORDER` |
| 14 | `PUT /owner/menu-categories/:id/products/order` | `PUT /menus/:id/products/order` | Cuerpo `{ menuSectionId, productIds }` con todos los productos de esa sección |
| 15 | `POST /owner/uploads/images` | `POST /uploads/images?restaurantId=` | `restaurantId` en la query. Campo `file`; JPEG, PNG, WebP o AVIF hasta 5 MB. Responde `{ key, url }`. 503 hasta que se configure el almacenamiento |
| 16 | `GET /owner/restaurants/:id/supply-movements` | `GET /inventory-movements?restaurantId=` | Paginado; filtros `supplyId`, `type`, `from`, `to`. Cada movimiento trae `restaurantSupplyId`: el nombre del insumo sale del listado de stock |
| 17 | `DELETE /owner/expense-categories/:id?moveTo=` | `DELETE /expense-categories/:id?moveTo=` | La categoría se desactiva, no se borra. Responde `{ id, movedExpenses }` |
| 18 | `GET /owner/restaurants/:id/metrics?from=&to=` | `GET /reports/metrics?restaurantId=&from=&to=` | `from`/`to` obligatorios (máx. 366 días). `totals`, `topProducts` y `stageTimes` (minutos por etapa de cocina) |
| 19 | `GET /owner/finance/daily?from=&to=&restaurantId=` | `GET /reports/daily-financials?restaurantId=&from=&to=` | `restaurantId` obligatorio (una sede por consulta). Por día: ventas, reembolsos, gastos, utilidad, ticket y método de pago. No hay `guests`, `foodCost` ni `laborCost`: no se registran |

## Otras rutas que el front pedía con otra forma

| El front pedía | Ruta en el backend | Notas |
|---|---|---|
| `GET /owner/organization` | `GET /organizations` | Devuelve solo las organizaciones del usuario (normalmente una) |
| `GET /owner/restaurants` (con KPIs) | `GET /restaurants?organizationId=` + `GET /reports/restaurants-overview?organizationId=` | La lista ya viene filtrada por acceso; las cifras de hoy de cada sede, aparte (exige `finance.read`) |
| `POST /owner/restaurants` | `POST /restaurants` | `floorsCount` crea los pisos; quien la crea obtiene acceso |
| `PUT /owner/restaurants/:id/floors` | `POST/PATCH /restaurant-floors` y `DELETE /restaurant-floors/:id?moveTablesTo=` | Al quitar un piso con mesas se indica a cuál moverlas |
| `POST /owner/restaurants/:id/tables` | `POST /dining-tables` | Responde con `qrToken` y `qrUrl` |
| `DELETE /owner/restaurants/:id/tables/:number` | `DELETE /dining-tables/:id` | 422 si la mesa tiene una atención activa |
| `GET /owner/restaurants/:id/attentions?status=active` | `GET /attentions?restaurantId=&active=true` | Cada atención trae sus `items`; historial con `from`/`to` |
| `POST /owner/attentions/:id/rounds` | `POST /attentions/:id/orders` | La orden nace `CONFIRMED`; los platos en `SUBMITTED` (en el front: "en cocina") |
| `PATCH /owner/ordered-products/:id/status` con `fromStatus` | `PATCH /order-items/:id/status` con `version` | El control de concurrencia es por `version` (viene en cada plato) |
| `POST /owner/attentions/:id/close` | `POST /attentions/:id/close` | Repetirlo con la atención ya cerrada responde 200 sin cambios |
| `GET /owner/attentions/:id/account` | `GET /attentions/:id/bill` | Ítems con `paid`/`balance` y la lista `payments` |
| `GET /owner/restaurants/:id/payments?from=&to=` | `GET /payments?restaurantId=&from=&to=` | |
| `PATCH /owner/menus/:id/status` | `PATCH /menus/:id` con `{ status }` | Activar uno desactiva el anterior; la respuesta es el menú (vuelve a listar para ver los demás) |
| `GET/POST/PATCH /owner/menu-categories` | `/menus/:menuId/sections` | Las categorías de la carta son las secciones del menú |
| `DELETE /owner/menu-categories/:id` (422 con productos) | `DELETE /menus/:menuId/sections/:id?moveProductsTo=` | 422 `SECTION_HAS_PRODUCTS` si tiene productos y no se indica a dónde moverlos |
| `GET /owner/restaurants/:id/menu-products` | `GET /menus/:id/products` (con `product`) o `GET /products?restaurantId=` (todos) | |
| `POST /owner/restaurants/:id/menu-products` | `POST /products` con `menu: { menuId, menuSectionId }` | Crea y ubica en una llamada. Alérgenos: fuera del MVP (decisión ACMR 3) |
| `POST /owner/restaurants/:id/supplies` | `POST /restaurant-supplies` con `supply: {...}` | Crea el insumo maestro y lo habilita en la sede en una llamada |
| `PATCH /owner/supplies/:id` (ajuste rápido de stock) | `PATCH /restaurant-supplies/:id` (mínimo, proveedor) + `POST /restaurant-supplies/:id/counts` | El stock solo cambia con movimientos o conteos (quedan en el historial) |
| `POST /owner/supplies/:id/movements` con `registerExpense` | `POST /restaurant-supplies/:id/movements` con `supplier` y `registerExpense: { categoryId, paymentMethod? }` | El gasto queda ligado al movimiento (`inventoryMovementId`). El conteo va en `POST /restaurant-supplies/:id/counts` |
| `DELETE /owner/expenses/:id` | `DELETE /expenses/:id` | Anula (`VOIDED`), no borra |
| `GET /owner/expense-categories` con `expenseCount` | `GET /expense-categories?organizationId=` | No hay `hint`, `defaultKind` ni `icon` |
| `PUT /owner/restaurants/:id/daily-closings/:date` | `PUT /daily-closures` con `{ restaurantId, businessDate, actualCash?, notes?, reason? }` | Reemplazar exige `reason`; el cierre anterior queda en el historial (`includeSuperseded=true`) |
| `GET/POST/PATCH/DELETE /owner/roles` | `/roles` con `permissions` (códigos) | El listado trae `permissions` y `memberCount` (el front decía `employeeCount`); 422 al borrar un rol en uso |
| `GET /owner/users` | `GET /memberships?organizationId=` | Cada fila: `user`, `role`, `restaurantIds`, `employeeId`. Sin contraseña |
| `PATCH /owner/users/:id` y `/status` | `PATCH /memberships/:id` | Rol, sedes, `employeeId` y `status` en una llamada. Bloquear en una organización = `status: SUSPENDED` (la cuenta global solo la bloquea ACMR) |
| `PATCH /owner/me` con puesto | `PATCH /api/v1/owner/me` (nombre, apellido, teléfono) | El puesto lo asigna quien gestiona personal (`PATCH /employees/:id`); el perfil lo muestra |

## Glosario: una palabra por concepto

Cuando un concepto aparece en varios módulos, se llama igual en todos. El front usa estos nombres.

| Concepto | Nombre en la API | Dónde aparece | El front decía / antes se llamaba |
|---|---|---|---|
| Lo que falta pagar | `balance` | cuenta, visitas, plano de sala, saldo de pagos (y por producto) | `remaining`, `outstanding`, `pendingAmount` |
| Lo ya pagado | `paid` | cuenta, visitas, plano, saldo | `paid` |
| Modalidad: en el local, recojo o delivery | `fulfillmentMode` (`DINE_IN`, `PICKUP`, `DELIVERY`) | atenciones, carrito, tipos de servicio, carta pública | `serviceType` (carrito), `mode` (carta pública) |
| Método de pago | `paymentMethod` | pagos, gastos, cierres y reportes (`byMethod`) | `method` |
| Cómo se reparte un pago | `allocationMode` (`FULL`, `AMOUNT`, `ITEMS`) | pagos | `mode` |
| Desglose por método de pago | `byMethod: [{ paymentMethod, amount }]` | cierre diario, reportes | `paymentTotals` |
| Quién registró algo | `createdByUserId` | pagos, gastos, movimientos de inventario | `registeredByUserId`, `createdBy` |
| Usuarios con un rol | `memberCount` | roles | `employeeCount` |
| Token del QR de la mesa | `qrToken` | generar QR, abrir atención desde el QR | `token`, `tableToken` |
| Atención activa de una mesa | `activeAttention` | QR, plano de sala | `openAttention`, `attention` |
| Cambio de estado | `previousStatus` → `newStatus` (`newStatusId`) | historial de un plato, timeline | `fromStatus`/`toStatus` |
| Monto mínimo de pedido | `minimumOrderAmount` | tipos de servicio, carrito | `minimumAmount`, `fulfillment.minimum` |
| Estado final (ya no cambia) | `isFinal` | estados de pedidos y de pagos | `isTerminal` |
| Capacidad de una mesa | `capacity` (y `occupiedCapacity` en los KPI) | mesas, QR, plano | `seats`, `occupiedSeats` |
| Productos de un pedido o carrito | `items` | carrito validado, órdenes, cuenta | `lines`, `products` |
| Suma de subtotales de un producto | `subtotal` | ítems, productos más vendidos | `revenue` |
| Nombre de una persona | `firstName` / `lastName` | usuarios, registro | `name` |
| Usuario de la sesión | `user` | login y registro (dueño y comensal) | `customer` |

## Diferencias generales

- **Permisos**: cada ruta exige un permiso `<área>.manage` o `<área>.read` del rol (ver [autorizacion.md](../autorizacion.md)). Los códigos que usa el front (`menu.manage`, `orders.manage`...) no existen en el backend. El catálogo real llega en `access[].permissions` de `GET /api/v1/owner/me/profile`.
- **Estados** en mayúsculas y con otros nombres: el front usa `sent`, `preparing`, `delivered` y `account-requested`; el backend usa `SUBMITTED`, `IN_PREPARATION`, `SERVED` y `BILL_REQUESTED`.
- **Errores**: además de `message`, cada error trae `errorCode` estable. Decide por él, no por el texto.
- **Cuenta bloqueada**: si un usuario se bloquea o desactiva, su siguiente request con sesión responde 403 `ACCOUNT_DISABLED` (el mismo código que el login). El front debe cerrar la sesión al recibirlo.
- **La mesa se ocupa con el primer pedido para consumir en el local**: escanear el QR no abre la atención. Flujo: `GET /api/v1/tables/qr/:token` (trae `activeAttention` o `null`); si es `null`, el primer envío del carrito va a `POST /api/v1/attentions` con `qrToken` (abre o se une); los siguientes, a `POST /api/v1/attentions/:id/orders`.
