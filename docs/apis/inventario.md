# Inventario

Gestiona insumos, stock por sede, movimientos, conteos y recetas. Incluye los catálogos técnicos administrados por la plataforma.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**28 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Unidades y tipos de movimiento](#unidades-y-tipos-de-movimiento) (2)
- [Categorías de insumos](#categorías-de-insumos) (5)
- [Insumos](#insumos) (5)
- [Stock por sede](#stock-por-sede) (8)
- [Movimientos de inventario](#movimientos-de-inventario) (3)
- [Recetas](#recetas) (3)
- [Catálogos de inventario](#catálogos-de-inventario) (2)

### Unidades y tipos de movimiento

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /units-of-measure`](#get-units-of-measure) | Unidades de medida del catálogo de ACMR | Sesión |
| [`GET /inventory-movement-types`](#get-inventory-movement-types) | Tipos de movimiento y su efecto sobre el stock | Sesión |

#### `GET` /units-of-measure

Unidades de medida del catálogo de ACMR.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [UnitOfMeasureResponseDto](#unitofmeasureresponsedto)[]

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `GET` /inventory-movement-types

Tipos de movimiento y su efecto sobre el stock.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [MovementTypeResponseDto](#movementtyperesponsedto)[]

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

### Categorías de insumos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /inventory-categories`](#get-inventory-categories) | Listar categorías de inventario | Membresía |
| [`POST /inventory-categories`](#post-inventory-categories) | Crear una categoría de inventario | Rol con `inventory.manage` |
| [`GET /inventory-categories/{id}`](#get-inventory-categoriesid) | Obtener una categoría de inventario | Membresía |
| [`PATCH /inventory-categories/{id}`](#patch-inventory-categoriesid) | Actualizar una categoría de inventario | Rol con `inventory.manage` |
| [`DELETE /inventory-categories/{id}`](#delete-inventory-categoriesid) | Desactivar una categoría de inventario (baja lógica) | Rol con `inventory.manage` |

#### `GET` /inventory-categories

Listar categorías de inventario.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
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

**HTTP `200`** · `data` contiene { items: [InventoryCategoryResponseDto](#inventorycategoryresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /inventory-categories

Crear una categoría de inventario.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateInventoryCategoryDto](#createinventorycategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Verduras"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [InventoryCategoryResponseDto](#inventorycategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /inventory-categories/{id}

Obtener una categoría de inventario.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [InventoryCategoryResponseDto](#inventorycategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

#### `PATCH` /inventory-categories/{id}

Actualizar una categoría de inventario.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateInventoryCategoryDto](#updateinventorycategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Verduras"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [InventoryCategoryResponseDto](#inventorycategoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

#### `DELETE` /inventory-categories/{id}

Desactivar una categoría de inventario (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

### Insumos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /supplies`](#get-supplies) | Listar insumos maestros | Membresía |
| [`POST /supplies`](#post-supplies) | Registrar un insumo en el catálogo de la organización | Rol con `inventory.manage` |
| [`GET /supplies/{id}`](#get-suppliesid) | Obtener un insumo maestro | Membresía |
| [`PATCH /supplies/{id}`](#patch-suppliesid) | Actualizar un insumo maestro | Rol con `inventory.manage` |
| [`DELETE /supplies/{id}`](#delete-suppliesid) | Desactivar un insumo maestro (baja lógica) | Rol con `inventory.manage` |

#### `GET` /supplies

Listar insumos maestros.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `organizationId` en query (organización).
> 2. `categoryId` en query (ID del recurso).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `categoryId` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [SupplyResponseDto](#supplyresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /supplies

Registrar un insumo en el catálogo de la organización.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateSupplyDto](#createsupplydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryId` | string | **Sí** | Categoría de inventario de la misma organización. |
| `code` | string | **Sí** | Único por organización (se guarda en mayúsculas) Ej.: `"ARROZ"` |
| `name` | string | **Sí** | Ej.: `"Arroz"` |
| `unitCode` | string | **Sí** | Unidad base del catálogo (GET /units-of-measure) Ej.: `"KG"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [SupplyResponseDto](#supplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /supplies/{id}

Obtener un insumo maestro.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [SupplyResponseDto](#supplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Insumo no encontrado

#### `PATCH` /supplies/{id}

Actualizar un insumo maestro.

La unidad base solo cambia si ninguna sede registró movimientos (422).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateSupplyDto](#updatesupplydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | Opcional | Categoría de inventario de la misma organización. |
| `code` | string | Opcional | Único por organización (se guarda en mayúsculas) Ej.: `"ARROZ"` |
| `name` | string | Opcional | Ej.: `"Arroz"` |
| `unitCode` | string | Opcional | Unidad base del catálogo (GET /units-of-measure) Ej.: `"KG"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

##### Respuesta

**HTTP `200`** · `data` contiene [SupplyResponseDto](#supplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /supplies/{id}

Desactivar un insumo maestro (baja lógica).

Las sedes conservan su historial; ya no se puede habilitar en nuevas sedes.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Stock por sede

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /restaurant-supplies`](#get-restaurant-supplies) | Stock de las sedes | Membresía |
| [`POST /restaurant-supplies`](#post-restaurant-supplies) | Habilitar un insumo en una sede (stock 0) | Rol con `inventory.manage` |
| [`GET /restaurant-supplies/{id}`](#get-restaurant-suppliesid) | Stock de un insumo en una sede | Membresía |
| [`PATCH /restaurant-supplies/{id}`](#patch-restaurant-suppliesid) | Cambiar el mínimo o activar/desactivar en la sede (el stock no se edita) | Rol con `inventory.manage` |
| [`DELETE /restaurant-supplies/{id}`](#delete-restaurant-suppliesid) | Desactivar el insumo en la sede (baja lógica; conserva el historial) | Rol con `inventory.manage` |
| [`GET /restaurant-supplies/{id}/movements`](#get-restaurant-suppliesidmovements) | Historial de movimientos (más reciente primero) | Membresía |
| [`POST /restaurant-supplies/{id}/movements`](#post-restaurant-suppliesidmovements) | Registrar una compra, consumo, merma o ajuste manual | Rol con `inventory.manage` |
| [`POST /restaurant-supplies/{id}/counts`](#post-restaurant-suppliesidcounts) | Registrar un conteo físico | Rol con `inventory.manage` |

#### `GET` /restaurant-supplies

Stock de las sedes.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | Opcional |  |
| `supplyId` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |
| `lowStock` | boolean | Opcional | Solo los que llegaron o bajaron del mínimo. |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [RestaurantSupplyResponseDto](#restaurantsupplyresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /restaurant-supplies

Habilitar un insumo en una sede (stock 0).

Con supplyId usa un insumo maestro existente de la organización; con supply crea el insumo maestro y lo habilita aquí en la misma transacción (uno de los dos). supplier: proveedor habitual en la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([EnableRestaurantSupplyDto](#enablerestaurantsupplydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Sede donde se habilita el insumo. |
| `supplyId` | string | Opcional | Insumo maestro existente de la misma organización (o supply para crear uno) |
| `supply` | [NewSupplyDto](#newsupplydto) | Opcional | Insumo maestro nuevo: se crea en la organización y se habilita aquí en la misma transacción. |
| `minimumQuantity` | number | Opcional | Por defecto: `0`. Ej.: `5` |
| `supplier` | string \| null | Opcional | Proveedor habitual en esta sede. Ej.: `"Distribuidora Lima"` |

##### Respuesta

**HTTP `201`** · `data` contiene [RestaurantSupplyResponseDto](#restaurantsupplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /restaurant-supplies/{id}

Stock de un insumo en una sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantSupplyResponseDto](#restaurantsupplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: No existe

#### `PATCH` /restaurant-supplies/{id}

Cambiar el mínimo o activar/desactivar en la sede (el stock no se edita).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ConfigureRestaurantSupplyDto](#configurerestaurantsupplydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `minimumQuantity` | number | Opcional | Ej.: `5` |
| `supplier` | string \| null | Opcional | Proveedor habitual; null lo quita. |
| `isActive` | boolean | Opcional | false = desactivar en la sede, true = reactivar. |

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantSupplyResponseDto](#restaurantsupplyresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /restaurant-supplies/{id}

Desactivar el insumo en la sede (baja lógica; conserva el historial).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /restaurant-supplies/{id}/movements

Historial de movimientos (más reciente primero).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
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
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [InventoryMovementResponseDto](#inventorymovementresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /restaurant-supplies/{id}/movements

Registrar una compra, consumo, merma o ajuste manual.

Saldo y movimiento se guardan juntos con la fila bloqueada. Una salida nunca deja stock negativo (422). Con idempotencyKey repetida devuelve el mismo movimiento (200).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([RegisterMovementDto](#registermovementdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | Opcional |  |
| `idempotencyKey` | string | Opcional | Repetir la misma clave devuelve el mismo movimiento. |
| `type` | `PURCHASE` \| `USAGE` \| `WASTE` \| `MANUAL_ADJUSTMENT_IN` \| `MANUAL_ADJUSTMENT_OUT` | **Sí** |  |
| `quantity` | number | **Sí** | Siempre positiva; el tipo define si suma o resta. Ej.: `10` |
| `unitCost` | number | Opcional | Solo en compras: recalcula el costo promedio. Ej.: `4.5` |
| `supplier` | string \| null | Opcional | Solo en compras: pasa a ser el proveedor habitual del insumo en la sede. Ej.: `"Mercado Mayorista"` |
| `registerExpense` | [PurchaseExpenseDto](#purchaseexpensedto) | Opcional | Solo en compras con unitCost: registra el costo (cantidad × costo unitario) como gasto de la sede, con fecha de hoy y ligado al movimiento, en la misma transacción. |

##### Respuesta

**HTTP `201`** · `data` contiene [MovementResultResponseDto](#movementresultresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /restaurant-supplies/{id}/counts

Registrar un conteo físico.

El backend calcula la diferencia y crea COUNT_ADJUSTMENT_IN / OUT con la cantidad contada. Sin diferencia no crea movimiento (200, movement = null).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([CountDto](#countdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | Opcional |  |
| `idempotencyKey` | string | Opcional | Repetir la misma clave devuelve el mismo movimiento. |
| `countedQuantity` | number | **Sí** | Cantidad realmente encontrada. Ej.: `18` |

##### Respuesta

**HTTP `201`** · `data` contiene [MovementResultResponseDto](#movementresultresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Movimientos de inventario

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /inventory-movements`](#get-inventory-movements) | Movimientos de todo el stock de una sede (más reciente primero) | Membresía |
| [`GET /inventory-movements/{id}`](#get-inventory-movementsid) | Obtener un movimiento | Membresía |
| [`POST /inventory-movements/{id}/reverse`](#post-inventory-movementsidreverse) | Revertir un movimiento con otro de signo contrario | Rol con `inventory.manage` |

#### `GET` /inventory-movements

Movimientos de todo el stock de una sede (más reciente primero).

from / to son fechas comerciales (YYYY-MM-DD) en la zona horaria de la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `supplyId` | string | Opcional | Insumo maestro. |
| `type` | `PURCHASE` \| `USAGE` \| `WASTE` \| `COUNT_ADJUSTMENT_IN` \| `COUNT_ADJUSTMENT_OUT` \| `MANUAL_ADJUSTMENT_IN` \| `MANUAL_ADJUSTMENT_OUT` \| `REVERSAL` | Opcional |  |
| `from` | string | Opcional | Ej.: `"2026-10-01"` |
| `to` | string | Opcional | Ej.: `"2026-10-31"` |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [InventoryMovementResponseDto](#inventorymovementresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /inventory-movements/{id}

Obtener un movimiento.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [InventoryMovementResponseDto](#inventorymovementresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /inventory-movements/{id}/reverse

Revertir un movimiento con otro de signo contrario.

El original no se modifica. Un movimiento se revierte una sola vez (409) y una reversión no se revierte (422).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ReverseMovementDto](#reversemovementdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | **Sí** | Ej.: `"Compra registrada dos veces"` |
| `idempotencyKey` | string | Opcional | Repetirla devuelve la misma reversión (200) en vez de crear otra. |

##### Respuesta

**HTTP `201`** · `data` contiene [MovementResultResponseDto](#movementresultresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Recetas

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /product-recipes/{productId}`](#get-product-recipesproductid) | Receta del producto: insumos que consume por unidad | Membresía |
| [`PUT /product-recipes/{productId}/supplies/{supplyId}`](#put-product-recipesproductidsuppliessupplyid) | Agregar o actualizar un insumo de la receta | Rol con `inventory.manage` |
| [`DELETE /product-recipes/{productId}/supplies/{supplyId}`](#delete-product-recipesproductidsuppliessupplyid) | Quitar un insumo de la receta | Rol con `inventory.manage` |

#### `GET` /product-recipes/{productId}

Receta del producto: insumos que consume por unidad.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [RecipeLineResponseDto](#recipelineresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PUT` /product-recipes/{productId}/supplies/{supplyId}

Agregar o actualizar un insumo de la receta.

Insumo maestro de la misma organización que el producto. El descuento automático solo corre con INVENTORY_AUTO_CONSUMPTION=true.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |
| `supplyId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([SetRecipeLineDto](#setrecipelinedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `quantityRequired` | number | **Sí** | Cantidad del insumo por unidad del producto. Ej.: `0.15` |
| `wastePercentage` | number | Opcional | Merma esperada en %. Por defecto: `0`. Ej.: `10` |

##### Respuesta

**HTTP `200`** · `data` contiene [RecipeLineResponseDto](#recipelineresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /product-recipes/{productId}/supplies/{supplyId}

Quitar un insumo de la receta.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `inventory.manage`.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |
| `supplyId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { productId: string (uuid), supplyId: string (uuid) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Catálogos de inventario

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`PATCH /platform/units-of-measure/{code}`](#patch-platformunits-of-measurecode) | Renombrar o activar/desactivar una unidad | Admin. de plataforma |
| [`PATCH /platform/inventory-movement-types/{code}`](#patch-platforminventory-movement-typescode) | Renombrar un tipo de movimiento | Admin. de plataforma |

#### `PATCH` /platform/units-of-measure/{code}

Renombrar o activar/desactivar una unidad.

La dimensión y el factor de conversión no se pueden cambiar.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** |  |

**Cuerpo · JSON** ([UpdateUnitOfMeasureDto](#updateunitofmeasuredto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Kilogramo"` |
| `isActive` | boolean | Opcional | false = no se puede usar en insumos nuevos. |

##### Respuesta

**HTTP `200`** · `data` contiene [UnitOfMeasureResponseDto](#unitofmeasureresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: El recurso no existe

#### `PATCH` /platform/inventory-movement-types/{code}

Renombrar un tipo de movimiento.

El efecto sobre el stock no se puede cambiar.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** |  |

**Cuerpo · JSON** ([RenameMovementTypeDto](#renamemovementtypedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Compra a proveedor"` |

##### Respuesta

**HTTP `200`** · `data` contiene [MovementTypeResponseDto](#movementtyperesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: El recurso no existe

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `CATEGORY_FROM_ANOTHER_ORGANIZATION` | 400 | La categoría de inventario pertenece a otra organización |
| `DUPLICATE_INVENTORY_CATEGORY_NAME` | 409 | La organización ya tiene una categoría de inventario llamada "…" |
| `DUPLICATE_RESTAURANT_SUPPLY` | 409 | La sede ya tiene habilitado ese insumo (reactívalo si estaba desactivado) |
| `DUPLICATE_SUPPLY_CODE` | 409 | La organización ya tiene un insumo con el código "…" |
| `INACTIVE_SUPPLY` | 422 | El insumo "…" está inactivo |
| `INSUFFICIENT_STOCK` | 422 | No hay stock suficiente (disponible: …, solicitado: …) |
| `INVALID_MOVEMENT_QUANTITY` | 400 | (mensaje con datos del caso) |
| `INVENTORY_CATALOG_ENTRY_NOT_FOUND` | 404 | No existe el código "…" en el catálogo de inventario |
| `INVENTORY_CATEGORY_NOT_FOUND` | 404 | No existe la categoría de inventario con id "…" |
| `MOVEMENT_ALREADY_REVERSED` | 409 | El movimiento ya fue revertido |
| `MOVEMENT_NOT_FOUND` | 404 | No existe el movimiento de inventario con id "…" |
| `ORGANIZATION_REFERENCE_NOT_FOUND` | 404 | No existe la organización con id "…" |
| `PRODUCT_REFERENCE_NOT_FOUND` | 404 | No existe el producto con id "…" |
| `RECIPE_LINE_NOT_FOUND` | 404 | La receta del producto no usa ese insumo |
| `RECIPE_SUPPLY_FROM_ANOTHER_ORGANIZATION` | 400 | El insumo pertenece a otra organización que el producto |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante con id "…" |
| `RESTAURANT_SUPPLY_NOT_FOUND` | 404 | No existe el insumo de sede con id "…" |
| `REVERSAL_NOT_REVERSIBLE` | 422 | Una reversión no se revierte; registra un movimiento nuevo |
| `SUPPLY_FROM_ANOTHER_ORGANIZATION` | 400 | El insumo pertenece a otra organización |
| `SUPPLY_NOT_FOUND` | 404 | No existe el insumo con id "…" |
| `SUPPLY_UNIT_LOCKED` | 422 | El insumo ya tiene movimientos: su unidad base solo puede cambiarse con una conversión controlada |
| `UNIT_OF_MEASURE_NOT_FOUND` | 404 | No existe la unidad de medida "…" o está desactivada |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### ConfigureRestaurantSupplyDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `minimumQuantity` | number | Opcional | Ej.: `5` |
| `supplier` | string \| null | Opcional | Proveedor habitual; null lo quita. |
| `isActive` | boolean | Opcional | false = desactivar en la sede, true = reactivar. |

### CountDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | Opcional |  |
| `idempotencyKey` | string | Opcional | Repetir la misma clave devuelve el mismo movimiento. |
| `countedQuantity` | number | **Sí** | Cantidad realmente encontrada. Ej.: `18` |

### CreateInventoryCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Verduras"` |
| `description` | string | Opcional |  |

### CreateSupplyDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryId` | string | **Sí** | Categoría de inventario de la misma organización. |
| `code` | string | **Sí** | Único por organización (se guarda en mayúsculas) Ej.: `"ARROZ"` |
| `name` | string | **Sí** | Ej.: `"Arroz"` |
| `unitCode` | string | **Sí** | Unidad base del catálogo (GET /units-of-measure) Ej.: `"KG"` |
| `description` | string | Opcional |  |

### EnableRestaurantSupplyDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Sede donde se habilita el insumo. |
| `supplyId` | string | Opcional | Insumo maestro existente de la misma organización (o supply para crear uno) |
| `supply` | [NewSupplyDto](#newsupplydto) | Opcional | Insumo maestro nuevo: se crea en la organización y se habilita aquí en la misma transacción. |
| `minimumQuantity` | number | Opcional | Por defecto: `0`. Ej.: `5` |
| `supplier` | string \| null | Opcional | Proveedor habitual en esta sede. Ej.: `"Distribuidora Lima"` |

### IdResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

### InventoryCategoryResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Verduras"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### InventoryMovementResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantSupplyId` | string | **Sí** |  |
| `type` | `PURCHASE` \| `USAGE` \| `WASTE` \| `COUNT_ADJUSTMENT_IN` \| `COUNT_ADJUSTMENT_OUT` \| `MANUAL_ADJUSTMENT_IN` \| `MANUAL_ADJUSTMENT_OUT` \| `REVERSAL` | **Sí** |  |
| `quantityDelta` | number | **Sí** | Positivo = entrada, negativo = salida. |
| `previousQuantity` | number | **Sí** |  |
| `resultingQuantity` | number | **Sí** |  |
| `countedQuantity` | number \| null | Opcional | Solo en conteos. |
| `unitCost` | number \| null | Opcional |  |
| `notes` | string \| null | Opcional |  |
| `originModule` | string \| null | Opcional |  |
| `originId` | string \| null | Opcional |  |
| `idempotencyKey` | string \| null | Opcional |  |
| `createdByUserId` | string \| null | Opcional |  |
| `reversalOfMovementId` | string \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |

### MovementResultResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantSupply` | [RestaurantSupplyResponseDto](#restaurantsupplyresponsedto) | **Sí** |  |
| `movement` | [InventoryMovementResponseDto](#inventorymovementresponsedto) \| null | Opcional | null si el conteo coincidió con el saldo registrado. |

### MovementTypeResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"PURCHASE"` |
| `name` | string | **Sí** | Ej.: `"Compra"` |
| `effect` | `INCREASE` \| `DECREASE` \| `CALCULATED` | **Sí** |  |
| `isActive` | boolean | **Sí** |  |

### NewSupplyDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | **Sí** | Categoría de inventario de la misma organización. |
| `code` | string | **Sí** | Único por organización (se guarda en mayúsculas) Ej.: `"ARROZ"` |
| `name` | string | **Sí** | Ej.: `"Arroz"` |
| `unitCode` | string | **Sí** | Unidad base del catálogo (GET /units-of-measure) Ej.: `"KG"` |
| `description` | string | Opcional |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### PurchaseExpenseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | **Sí** | Categoría de gasto de la organización (activa) |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` \| null | Opcional |  |

### RecipeLineResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** |  |
| `supplyId` | string | **Sí** |  |
| `quantityRequired` | number | **Sí** |  |
| `wastePercentage` | number | **Sí** |  |
| `effectiveQuantity` | number | **Sí** | quantityRequired incluyendo la merma. |

### RegisterMovementDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | Opcional |  |
| `idempotencyKey` | string | Opcional | Repetir la misma clave devuelve el mismo movimiento. |
| `type` | `PURCHASE` \| `USAGE` \| `WASTE` \| `MANUAL_ADJUSTMENT_IN` \| `MANUAL_ADJUSTMENT_OUT` | **Sí** |  |
| `quantity` | number | **Sí** | Siempre positiva; el tipo define si suma o resta. Ej.: `10` |
| `unitCost` | number | Opcional | Solo en compras: recalcula el costo promedio. Ej.: `4.5` |
| `supplier` | string \| null | Opcional | Solo en compras: pasa a ser el proveedor habitual del insumo en la sede. Ej.: `"Mercado Mayorista"` |
| `registerExpense` | [PurchaseExpenseDto](#purchaseexpensedto) | Opcional | Solo en compras con unitCost: registra el costo (cantidad × costo unitario) como gasto de la sede, con fecha de hoy y ligado al movimiento, en la misma transacción. |

### RenameMovementTypeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Compra a proveedor"` |

### RestaurantSupplyResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `supply` | [SupplySummaryDto](#supplysummarydto) | **Sí** |  |
| `currentQuantity` | number | **Sí** |  |
| `minimumQuantity` | number | **Sí** |  |
| `averageUnitCost` | number | **Sí** |  |
| `supplier` | string \| null | Opcional | Proveedor habitual en la sede. |
| `lowStock` | boolean | **Sí** | Alerta: el saldo llegó o bajó del mínimo. |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### ReverseMovementDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `notes` | string | **Sí** | Ej.: `"Compra registrada dos veces"` |
| `idempotencyKey` | string | Opcional | Repetirla devuelve la misma reversión (200) en vez de crear otra. |

### SetRecipeLineDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `quantityRequired` | number | **Sí** | Cantidad del insumo por unidad del producto. Ej.: `0.15` |
| `wastePercentage` | number | Opcional | Merma esperada en %. Por defecto: `0`. Ej.: `10` |

### SupplyResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `categoryId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"ARROZ"` |
| `name` | string | **Sí** | Ej.: `"Arroz"` |
| `unitCode` | string | **Sí** | Ej.: `"KG"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### SupplySummaryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"ARROZ"` |
| `name` | string | **Sí** | Ej.: `"Arroz"` |
| `unitCode` | string | **Sí** | Ej.: `"KG"` |

### UnitOfMeasureResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"KG"` |
| `name` | string | **Sí** | Ej.: `"Kilogramo"` |
| `dimension` | `MASS` \| `VOLUME` \| `UNIT` | **Sí** |  |
| `conversionFactorToBase` | number | **Sí** | Factor a la unidad base de su dimensión (KG, L, UNIT) Ej.: `1` |
| `isActive` | boolean | **Sí** |  |

### UpdateInventoryCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Verduras"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |

### UpdateSupplyDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | Opcional | Categoría de inventario de la misma organización. |
| `code` | string | Opcional | Único por organización (se guarda en mayúsculas) Ej.: `"ARROZ"` |
| `name` | string | Opcional | Ej.: `"Arroz"` |
| `unitCode` | string | Opcional | Unidad base del catálogo (GET /units-of-measure) Ej.: `"KG"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

### UpdateUnitOfMeasureDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Kilogramo"` |
| `isActive` | boolean | Opcional | false = no se puede usar en insumos nuevos. |
