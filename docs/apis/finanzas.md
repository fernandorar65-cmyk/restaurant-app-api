# Finanzas

Registra gastos y cierres diarios, y expone reportes de ventas, gastos y actividad por sede.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**18 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Categorías de gastos](#categorías-de-gastos) (5)
- [Gastos](#gastos) (5)
- [Cierres del día](#cierres-del-día) (5)
- [Reportes](#reportes) (3)

### Categorías de gastos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /expense-categories`](#get-expense-categories) | Listar categorías de gasto | Rol con `finance.read` |
| [`POST /expense-categories`](#post-expense-categories) | Crear una categoría de gasto | Rol con `finance.manage` |
| [`GET /expense-categories/{id}`](#get-expense-categoriesid) | Obtener una categoría de gasto | Rol con `finance.read` |
| [`PATCH /expense-categories/{id}`](#patch-expense-categoriesid) | Actualizar una categoría de gasto | Rol con `finance.manage` |
| [`DELETE /expense-categories/{id}`](#delete-expense-categoriesid) | Desactivar una categoría de gasto (baja lógica) | Rol con `finance.manage` |

#### `GET` /expense-categories

Listar categorías de gasto.

Cada una con expenseCount: sus gastos vigentes (no anulados).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `organizationId` en query (organización).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ExpenseCategoryWithCountDto](#expensecategorywithcountdto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /expense-categories

Crear una categoría de gasto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateExpenseCategoryDto](#createexpensecategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Servicios"` |
| `description` | string | Opcional | Ej.: `"Luz, agua, internet"` |

##### Respuesta

**HTTP `201`** · `data` contiene [ExpenseCategoryResponseDto](#expensecategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /expense-categories/{id}

Obtener una categoría de gasto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ExpenseCategoryResponseDto](#expensecategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

#### `PATCH` /expense-categories/{id}

Actualizar una categoría de gasto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateExpenseCategoryDto](#updateexpensecategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Servicios"` |
| `description` | string | Opcional | Ej.: `"Luz, agua, internet"` |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [ExpenseCategoryResponseDto](#expensecategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /expense-categories/{id}

Desactivar una categoría de gasto (baja lógica).

No se borra. Sin moveTo, los gastos pasados siguen apuntando a ella. Con moveTo, todos sus gastos (también los anulados) pasan a esa otra categoría activa de la misma organización, en la misma transacción.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `moveTo` | string | Opcional | Categoría que recibe los gastos. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [DeactivatedExpenseCategoryDto](#deactivatedexpensecategorydto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Gastos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /expenses`](#get-expenses) | Listar gastos | Rol con `finance.read` |
| [`POST /expenses`](#post-expenses) | Registrar un gasto (queda a nombre del usuario de la sesión) | Rol con `finance.manage` |
| [`GET /expenses/{id}`](#get-expensesid) | Obtener un gasto | Rol con `finance.read` |
| [`PATCH /expenses/{id}`](#patch-expensesid) | Corregir un gasto (solo si no está anulado) | Rol con `finance.manage` |
| [`DELETE /expenses/{id}`](#delete-expensesid) | Anular un gasto (baja lógica) | Rol con `finance.manage` |

#### `GET` /expenses

Listar gastos.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `restaurantId` en query (sede).
> 2. `categoryId` en query (ID del recurso).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | Opcional |  |
| `categoryId` | string | Opcional |  |
| `status` | `REGISTERED` \| `VOIDED` | Opcional |  |
| `from` | string | Opcional | Ej.: `"2026-10-01"` |
| `to` | string | Opcional | Ej.: `"2026-10-31"` |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ExpenseResponseDto](#expenseresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /expenses

Registrar un gasto (queda a nombre del usuario de la sesión).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RegisterExpenseDto](#registerexpensedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryId` | string | **Sí** | Categoría de gasto de la misma organización. |
| `description` | string | **Sí** | Ej.: `"Recibo de luz octubre"` |
| `amount` | number | **Sí** | Ej.: `320.5` |
| `expenseDate` | string | **Sí** | Fecha del gasto (YYYY-MM-DD) Ej.: `"2026-10-25"` |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | Opcional | Si es CASH, descuenta del efectivo esperado del cierre. |

##### Respuesta

**HTTP `201`** · `data` contiene [ExpenseResponseDto](#expenseresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /expenses/{id}

Obtener un gasto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ExpenseResponseDto](#expenseresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Gasto no encontrado

#### `PATCH` /expenses/{id}

Corregir un gasto (solo si no está anulado).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateExpenseDto](#updateexpensedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | Opcional | Categoría de gasto de la misma organización. |
| `description` | string | Opcional | Ej.: `"Recibo de luz octubre"` |
| `amount` | number | Opcional | Ej.: `320.5` |
| `expenseDate` | string | Opcional | Fecha del gasto (YYYY-MM-DD) Ej.: `"2026-10-25"` |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | Opcional | Si es CASH, descuenta del efectivo esperado del cierre. |

##### Respuesta

**HTTP `200`** · `data` contiene [ExpenseResponseDto](#expenseresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /expenses/{id}

Anular un gasto (baja lógica).

No se borra: queda como VOIDED, deja de sumar en totales y cierres, y ya no se edita.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ExpenseResponseDto](#expenseresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Cierres del día

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /daily-closures/preview`](#get-daily-closurespreview) | Cifras que tendría el cierre del día, sin guardarlo | Rol con `finance.read` |
| [`GET /daily-closures`](#get-daily-closures) | Listar cierres diarios | Rol con `finance.read` |
| [`POST /daily-closures`](#post-daily-closures) | Cerrar el día de una sede | Rol con `finance.manage` |
| [`PUT /daily-closures`](#put-daily-closures) | Cerrar el día o volver a cerrarlo | Rol con `finance.manage` |
| [`GET /daily-closures/{id}`](#get-daily-closuresid) | Obtener un cierre con su desglose por método de pago | Rol con `finance.read` |

#### `GET` /daily-closures/preview

Cifras que tendría el cierre del día, sin guardarlo.

Calculadas para la fecha comercial en la zona horaria de la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `businessDate` | string | **Sí** | Ej.: `"2026-10-25"` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ClosurePreviewResponseDto](#closurepreviewresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /daily-closures

Listar cierres diarios.

El vigente de cada fecha, del más reciente al más antiguo. includeSuperseded=true agrega los reemplazados (historial).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | Opcional |  |
| `from` | string | Opcional | Ej.: `"2026-10-01"` |
| `to` | string | Opcional | Ej.: `"2026-10-31"` |
| `includeSuperseded` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [DailyClosureResponseDto](#dailyclosureresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /daily-closures

Cerrar el día de una sede.

Guarda una foto de las cifras. Si la fecha ya está cerrada → 409 (para volver a cerrarla usa PUT). No se permiten fechas futuras.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CloseDayDto](#closedaydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `businessDate` | string | **Sí** | Fecha comercial (zona horaria de la sede) Ej.: `"2026-10-25"` |
| `actualCash` | number | Opcional | Efectivo contado en caja. Ej.: `1250` |
| `notes` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [DailyClosureResponseDto](#dailyclosureresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `PUT` /daily-closures

Cerrar el día o volver a cerrarlo.

Sin cierre previo de la fecha, igual que POST (201). Con cierre previo recalcula las cifras y lo reemplaza (200): el anterior queda en el historial como reemplazado y reason es obligatorio.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CloseOrReplaceDayDto](#closeorreplacedaydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `businessDate` | string | **Sí** | Fecha comercial (zona horaria de la sede) Ej.: `"2026-10-25"` |
| `actualCash` | number | Opcional | Efectivo contado en caja. Ej.: `1250` |
| `notes` | string | Opcional |  |
| `reason` | string | Opcional | Obligatorio si la fecha ya estaba cerrada (reemplazo) Ej.: `"Se registró tarde un pago con tarjeta"` |

##### Respuesta

**HTTP `200`** · `data` contiene [DailyClosureResponseDto](#dailyclosureresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /daily-closures/{id}

Obtener un cierre con su desglose por método de pago.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [DailyClosureResponseDto](#dailyclosureresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Cierre no encontrado

### Reportes

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /reports/daily-financials`](#get-reportsdaily-financials) | Serie diaria de finanzas de una sede | Rol con `finance.read` |
| [`GET /reports/restaurants-overview`](#get-reportsrestaurants-overview) | Tarjetas de las sedes: cifras de hoy de cada una | Rol con `finance.read` |
| [`GET /reports/metrics`](#get-reportsmetrics) | Métricas de una sede en un periodo | Rol con `finance.read` |

#### `GET` /reports/daily-financials

Serie diaria de finanzas de una sede.

Por día: atenciones, ventas brutas y netas, reembolsos, gastos, utilidad (ventas netas - gastos), ticket promedio y neto por método de pago; más el total del periodo. Fechas comerciales en la zona horaria de la sede; máximo 366 días. Cada día coincide con el preview del cierre de ese día.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `from` | string | **Sí** | Ej.: `"2026-10-01"` |
| `to` | string | **Sí** | Ej.: `"2026-10-31"` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [DailyFinancialsReportDto](#dailyfinancialsreportdto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /reports/restaurants-overview

Tarjetas de las sedes: cifras de hoy de cada una.

Solo las sedes de la organización a las que el usuario tiene acceso, por nombre. Por sede: atenciones abiertas ahora y las cifras de hoy (ventas, gastos, utilidad, ticket) en su zona horaria.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `organizationId` en query (organización).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantOverviewDto](#restaurantoverviewdto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /reports/metrics

Métricas de una sede en un periodo.

Totales del periodo (ventas, atenciones, ticket promedio), productos más vendidos (ítems cobrables de atenciones no canceladas) y tiempos promedio por etapa de cocina.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `finance.read`.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `from` | string | **Sí** | Ej.: `"2026-10-01"` |
| `to` | string | **Sí** | Ej.: `"2026-10-31"` |
| `top` | number | Opcional | Ej.: `10` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantMetricsDto](#restaurantmetricsdto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `CATEGORY_FROM_ANOTHER_ORGANIZATION` | 400 | La categoría de gasto pertenece a otra organización |
| `DAILY_CLOSURE_ALREADY_EXISTS` | 409 | La sede ya tiene un cierre para el … |
| `DAILY_CLOSURE_NOT_FOUND` | 404 | No existe el cierre diario con id "…" |
| `DUPLICATE_EXPENSE_CATEGORY_NAME` | 409 | La organización ya tiene una categoría de gasto llamada "…" |
| `EXPENSE_CATEGORY_NOT_FOUND` | 404 | No existe la categoría de gasto con id "…" |
| `EXPENSE_NOT_FOUND` | 404 | No existe el gasto con id "…" |
| `EXPENSE_VOIDED` | 422 | El gasto está anulado y ya no se puede modificar |
| `FUTURE_BUSINESS_DATE` | 400 | No se puede cerrar una fecha futura (…) |
| `INACTIVE_EXPENSE_CATEGORY` | 422 | La categoría de gasto está inactiva |
| `INVALID_EXPENSE_CATEGORY_MOVE` | 400 | No se pueden mover los gastos: … |
| `ORGANIZATION_REFERENCE_NOT_FOUND` | 404 | No existe la organización con id "…" |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante con id "…" |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### CloseDayDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `businessDate` | string | **Sí** | Fecha comercial (zona horaria de la sede) Ej.: `"2026-10-25"` |
| `actualCash` | number | Opcional | Efectivo contado en caja. Ej.: `1250` |
| `notes` | string | Opcional |  |

### CloseOrReplaceDayDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `businessDate` | string | **Sí** | Fecha comercial (zona horaria de la sede) Ej.: `"2026-10-25"` |
| `actualCash` | number | Opcional | Efectivo contado en caja. Ej.: `1250` |
| `notes` | string | Opcional |  |
| `reason` | string | Opcional | Obligatorio si la fecha ya estaba cerrada (reemplazo) Ej.: `"Se registró tarde un pago con tarjeta"` |

### ClosurePreviewResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `businessDate` | string | **Sí** | Ej.: `"2026-10-25"` |
| `openedAttentions` | number | **Sí** |  |
| `closedAttentions` | number | **Sí** |  |
| `cancelledAttentions` | number | **Sí** |  |
| `grossSales` | number | **Sí** |  |
| `refundedAmount` | number | **Sí** |  |
| `netSales` | number | **Sí** |  |
| `expenseAmount` | number | **Sí** |  |
| `expectedCash` | number | **Sí** | Efectivo cobrado - gastos pagados en efectivo (mínimo 0) |
| `byMethod` | [PaymentMethodTotalDto](#paymentmethodtotaldto)[] | **Sí** | Neto cobrado por método de pago. |
| `alreadyClosed` | boolean | **Sí** | Ya existe un cierre para esa fecha. |

### CreateExpenseCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Servicios"` |
| `description` | string | Opcional | Ej.: `"Luz, agua, internet"` |

### DailyClosureResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `businessDate` | string | **Sí** | Ej.: `"2026-10-25"` |
| `openedAttentions` | number | **Sí** |  |
| `closedAttentions` | number | **Sí** |  |
| `cancelledAttentions` | number | **Sí** |  |
| `grossSales` | number | **Sí** |  |
| `refundedAmount` | number | **Sí** |  |
| `netSales` | number | **Sí** |  |
| `expenseAmount` | number | **Sí** |  |
| `expectedCash` | number | **Sí** | Efectivo cobrado - gastos pagados en efectivo (mínimo 0) |
| `byMethod` | [PaymentMethodTotalDto](#paymentmethodtotaldto)[] | **Sí** | Neto cobrado por método de pago. |
| `id` | string | **Sí** |  |
| `actualCash` | number \| null | Opcional |  |
| `differenceAmount` | number \| null | Opcional | actualCash - expectedCash. |
| `notes` | string \| null | Opcional |  |
| `closedByUserId` | string | **Sí** |  |
| `closedAt` | string (fecha-hora ISO) | **Sí** |  |
| `supersededAt` | string (fecha-hora ISO) \| null | Opcional | Si tiene fecha, otro cierre de la misma fecha lo reemplazó (historial) |
| `supersededByClosureId` | string \| null | Opcional |  |
| `replacementReason` | string \| null | Opcional | Por qué este cierre reemplazó al anterior de su fecha. |

### DailyFinancialsDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `openedAttentions` | number | **Sí** |  |
| `closedAttentions` | number | **Sí** |  |
| `cancelledAttentions` | number | **Sí** |  |
| `grossSales` | number | **Sí** |  |
| `refundedAmount` | number | **Sí** |  |
| `netSales` | number | **Sí** | Ventas brutas menos reembolsos. |
| `expenseAmount` | number | **Sí** | Gastos registrados (no anulados) |
| `profit` | number | **Sí** | Ventas netas menos gastos (sin costo de insumos ni de personal) |
| `averageTicket` | number | **Sí** | Ventas netas / atenciones cerradas. |
| `byMethod` | [PaymentMethodTotalDto](#paymentmethodtotaldto)[] | **Sí** |  |
| `businessDate` | string | **Sí** | Ej.: `"2026-10-25"` |

### DailyFinancialsReportDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `from` | string | **Sí** | Ej.: `"2026-10-01"` |
| `to` | string | **Sí** | Ej.: `"2026-10-31"` |
| `days` | [DailyFinancialsDto](#dailyfinancialsdto)[] | **Sí** | Todos los días del periodo, con ceros si no hubo actividad. |
| `totals` | [PeriodTotalsDto](#periodtotalsdto) | **Sí** |  |

### DeactivatedExpenseCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `movedExpenses` | number | Opcional | Solo con moveTo: gastos movidos a la otra categoría. |

### ExpenseCategoryResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Servicios"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |

### ExpenseCategoryWithCountDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Servicios"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `expenseCount` | number | **Sí** | Gastos vigentes (no anulados) de la categoría. |

### ExpenseResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `categoryId` | string | **Sí** |  |
| `inventoryMovementId` | string \| null | Opcional |  |
| `description` | string | **Sí** |  |
| `amount` | number | **Sí** |  |
| `expenseDate` | string | **Sí** | Ej.: `"2026-10-25"` |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` \| null | Opcional |  |
| `createdByUserId` | string \| null | Opcional | Usuario que registró el gasto. |
| `status` | `REGISTERED` \| `VOIDED` | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### PaymentMethodTotalDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | **Sí** |  |
| `amount` | number | **Sí** | Neto cobrado (pagos - reembolsos) |

### PeriodTotalsDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `openedAttentions` | number | **Sí** |  |
| `closedAttentions` | number | **Sí** |  |
| `cancelledAttentions` | number | **Sí** |  |
| `grossSales` | number | **Sí** |  |
| `refundedAmount` | number | **Sí** |  |
| `netSales` | number | **Sí** | Ventas brutas menos reembolsos. |
| `expenseAmount` | number | **Sí** | Gastos registrados (no anulados) |
| `profit` | number | **Sí** | Ventas netas menos gastos (sin costo de insumos ni de personal) |
| `averageTicket` | number | **Sí** | Ventas netas / atenciones cerradas. |
| `byMethod` | [PaymentMethodTotalDto](#paymentmethodtotaldto)[] | **Sí** |  |

### ProductSalesDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** |  |
| `productName` | string | **Sí** | Ej.: `"Lomo saltado"` |
| `quantity` | number | **Sí** |  |
| `subtotal` | number | **Sí** |  |

### RegisterExpenseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryId` | string | **Sí** | Categoría de gasto de la misma organización. |
| `description` | string | **Sí** | Ej.: `"Recibo de luz octubre"` |
| `amount` | number | **Sí** | Ej.: `320.5` |
| `expenseDate` | string | **Sí** | Fecha del gasto (YYYY-MM-DD) Ej.: `"2026-10-25"` |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | Opcional | Si es CASH, descuenta del efectivo esperado del cierre. |

### RestaurantMetricsDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `from` | string | **Sí** |  |
| `to` | string | **Sí** |  |
| `totals` | [PeriodTotalsDto](#periodtotalsdto) | **Sí** |  |
| `topProducts` | [ProductSalesDto](#productsalesdto)[] | **Sí** | Más vendidos por cantidad. |
| `stageTimes` | [StageTimeDto](#stagetimedto)[] | **Sí** | Espera (SUBMITTED→IN_PREPARATION), preparación (→READY), entrega (→SERVED) y total (SUBMITTED→SERVED) |

### RestaurantOverviewDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Sabores Miraflores"` |
| `slug` | string | **Sí** | Ej.: `"sabores-miraflores"` |
| `isActive` | boolean | **Sí** |  |
| `businessDate` | string | **Sí** | Hoy en la zona horaria de la sede. Ej.: `"2026-11-08"` |
| `activeAttentions` | number | **Sí** | Atenciones abiertas en este momento. |
| `today` | [DailyFinancialsDto](#dailyfinancialsdto) | **Sí** | Cifras de hoy (como el cierre del día) |

### StageTimeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `startStatus` | string | **Sí** | Ej.: `"IN_PREPARATION"` |
| `endStatus` | string | **Sí** | Ej.: `"READY"` |
| `averageMinutes` | number | **Sí** | Ej.: `12.5` |
| `itemCount` | number | **Sí** | Platos que pasaron por ambos estados. |

### UpdateExpenseCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Servicios"` |
| `description` | string | Opcional | Ej.: `"Luz, agua, internet"` |
| `isActive` | boolean | Opcional |  |

### UpdateExpenseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | Opcional | Categoría de gasto de la misma organización. |
| `description` | string | Opcional | Ej.: `"Recibo de luz octubre"` |
| `amount` | number | Opcional | Ej.: `320.5` |
| `expenseDate` | string | Opcional | Fecha del gasto (YYYY-MM-DD) Ej.: `"2026-10-25"` |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | Opcional | Si es CASH, descuenta del efectivo esperado del cierre. |
