# Catálogo y carta

Expone sedes y carta al comensal y permite al equipo gestionar productos, categorías y menús. Valida el carrito con los precios del servidor.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**38 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Sedes y carta](#sedes-y-carta) (5)
- [Validación del carrito](#validación-del-carrito) (1)
- [Categorías de productos](#categorías-de-productos) (5)
- [Productos](#productos) (12)
- [Menús](#menús) (15)

### Sedes y carta

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /api/v1/restaurants`](#get-apiv1restaurants) | Sedes activas visibles para el comensal | Público |
| [`GET /api/v1/restaurants/slug/{slug}`](#get-apiv1restaurantsslugslug) | Sede por su slug (abrir la carta por URL) | Público |
| [`GET /api/v1/restaurants/{id}`](#get-apiv1restaurantsid) | Datos públicos de una sede | Público |
| [`GET /api/v1/restaurants/{id}/menu`](#get-apiv1restaurantsidmenu) | Carta vigente de la sede | Público |
| [`GET /api/v1/restaurants/{id}/menu/search`](#get-apiv1restaurantsidmenusearch) | Sugerencias del buscador de la carta | Público |

#### `GET` /api/v1/restaurants

Sedes activas visibles para el comensal.

Con ubicación y modalidades activas (mínimo y costo de envío).

> **Acceso** · Público.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [StorefrontRestaurantResponseDto](#storefrontrestaurantresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `GET` /api/v1/restaurants/slug/{slug}

Sede por su slug (abrir la carta por URL).

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `slug` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [StorefrontRestaurantResponseDto](#storefrontrestaurantresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: No existe o no está activa

#### `GET` /api/v1/restaurants/{id}

Datos públicos de una sede.

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [StorefrontRestaurantResponseDto](#storefrontrestaurantresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: No existe o no está activa

#### `GET` /api/v1/restaurants/{id}/menu

Carta vigente de la sede.

Menú ACTIVE dentro de su vigencia (si hay varios, el que empezó más tarde), sus secciones activas y sus productos visibles y activos. Los agotados vienen con isAvailable=false. Sin menú vigente: menu=null y listas vacías.

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [StorefrontMenuResponseDto](#storefrontmenuresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: No existe o no está activa

#### `GET` /api/v1/restaurants/{id}/menu/search

Sugerencias del buscador de la carta.

Busca en nombre y descripción de los productos de la carta vigente, sin distinguir mayúsculas ni tildes. Primero coincidencias por inicio del nombre.

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `q` | string | **Sí** |  |
| `limit` | number | Opcional | Ej.: `6` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [StorefrontProductResponseDto](#storefrontproductresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

### Validación del carrito

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /api/v1/restaurants/{restaurant}/cart/validate`](#post-apiv1restaurantsrestaurantcartvalidate) | Valida disponibilidad, modalidad y precios vigentes del servidor | Público |

#### `POST` /api/v1/restaurants/{restaurant}/cart/validate

Valida disponibilidad, modalidad y precios vigentes del servidor.

La sede se indica por su id o por su slug. No guarda nada: devuelve los productos con el precio del servidor, totales y los problemas por producto (issues) y del pedido (serviceIssues).

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurant` | string | **Sí** |  |

**Cuerpo · JSON** ([CartValidateDto](#cartvalidatedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `items` | [CartValidateItemDto](#cartvalidateitemdto)[] | **Sí** |  |

##### Respuesta

**HTTP `200`** · `data` contiene [CartValidateResponseDto](#cartvalidateresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

### Categorías de productos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /categories`](#get-categories) | Listar categorías | Membresía |
| [`POST /categories`](#post-categories) | Crear una categoría de productos | Rol con `catalog.manage` |
| [`GET /categories/{id}`](#get-categoriesid) | Obtener una categoría por id | Membresía |
| [`PATCH /categories/{id}`](#patch-categoriesid) | Actualizar una categoría (nombre, padre, activar/desactivar) | Rol con `catalog.manage` |
| [`DELETE /categories/{id}`](#delete-categoriesid) | Desactivar una categoría (baja lógica) | Rol con `catalog.manage` |

#### `GET` /categories

Listar categorías.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `organizationId` en query (organización).
> 2. `parentCategoryId` en query (ID del recurso).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `parentCategoryId` | string | Opcional | Solo las hijas directas. |
| `rootOnly` | boolean | Opcional | Solo las categorías raíz. |
| `isActive` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [CategoryResponseDto](#categoryresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /categories

Crear una categoría de productos.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateCategoryDto](#createcategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `parentCategoryId` | string | Opcional | Categoría padre de la misma organización (vacío = categoría raíz) |
| `name` | string | **Sí** | Único dentro del mismo padre (sin distinguir mayúsculas) Ej.: `"Bebidas"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [CategoryResponseDto](#categoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /categories/{id}

Obtener una categoría por id.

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

**HTTP `200`** · `data` contiene [CategoryResponseDto](#categoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

#### `PATCH` /categories/{id}

Actualizar una categoría (nombre, padre, activar/desactivar).

`parentCategoryId: null` la convierte en categoría raíz.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateCategoryDto](#updatecategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `parentCategoryId` | string | Opcional | Categoría padre de la misma organización (vacío = categoría raíz) |
| `name` | string | Opcional | Único dentro del mismo padre (sin distinguir mayúsculas) Ej.: `"Bebidas"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

##### Respuesta

**HTTP `200`** · `data` contiene [CategoryResponseDto](#categoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Categoría no encontrada

#### `DELETE` /categories/{id}

Desactivar una categoría (baja lógica).

No se borra: los productos y secciones que la usan la conservan.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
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

### Productos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /products`](#get-products) | Listar productos | Membresía |
| [`POST /products`](#post-products) | Crear un producto | Rol con `catalog.manage` |
| [`GET /products/{id}`](#get-productsid) | Obtener un producto por id | Membresía |
| [`PATCH /products/{id}`](#patch-productsid) | Actualizar un producto (precio, disponibilidad, estado...) | Rol con `catalog.manage` |
| [`DELETE /products/{id}`](#delete-productsid) | Desactivar un producto (baja lógica) | Rol con `catalog.manage` |
| [`GET /products/{id}/categories`](#get-productsidcategories) | Categorías del producto | Membresía |
| [`POST /products/{id}/categories`](#post-productsidcategories) | Agregar el producto a una categoría de su organización | Rol con `catalog.manage` |
| [`DELETE /products/{id}/categories/{categoryId}`](#delete-productsidcategoriescategoryid) | Quitar el producto de una categoría | Rol con `catalog.manage` |
| [`GET /products/{productId}/ingredients`](#get-productsproductidingredients) | Ingredientes del producto | Membresía |
| [`POST /products/{productId}/ingredients`](#post-productsproductidingredients) | Agregar un ingrediente | Rol con `catalog.manage` |
| [`PATCH /products/{productId}/ingredients/{ingredientId}`](#patch-productsproductidingredientsingredientid) | Editar un ingrediente | Rol con `catalog.manage` |
| [`DELETE /products/{productId}/ingredients/{ingredientId}`](#delete-productsproductidingredientsingredientid) | Eliminar un ingrediente | Rol con `catalog.manage` |

#### `GET` /products

Listar productos.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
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
| `categoryId` | string | Opcional | Productos de esa categoría. |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ProductResponseDto](#productresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /products

Crear un producto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateProductDto](#createproductdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryIds` | string[] | Opcional | Categorías de la organización de la sede (puede tener varias o ninguna) |
| `code` | string | **Sí** | Único dentro del restaurante. Ej.: `"CEV-01"` |
| `name` | string | **Sí** | Ej.: `"Ceviche clásico"` |
| `description` | string | Opcional | Ej.: `"Pescado fresco marinado en limón"` |
| `imageUrl` | string | Opcional | Ej.: `"https://cdn.example.com/ceviche.jpg"` |
| `price` | number | **Sí** | (mín. 0) Ej.: `32.5` |
| `preparationMinutes` | number | Opcional | Ej.: `15` |
| `isAvailable` | boolean | Opcional | false = agotado hoy (sigue en la carta, no se puede pedir) Por defecto: `true`. |
| `isTakeawayAllowed` | boolean | Opcional | Se puede pedir para recojo. Por defecto: `true`. |
| `isDeliveryAllowed` | boolean | Opcional | Se puede pedir por delivery. Por defecto: `true`. |
| `tags` | string[] | Opcional | Etiquetas libres para buscar y filtrar (hasta 20; se ignoran repetidas) Ej.: `["picante","bandera"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional | Ej.: `"En plato hondo, con arroz aparte"` |
| `menu` | [ProductMenuPlacementDto](#productmenuplacementdto) | Opcional | Lo agrega a un menú en la misma transacción (crear y publicar en una llamada) |

##### Respuesta

**HTTP `201`** · `data` contiene [ProductResponseDto](#productresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /products/{id}

Obtener un producto por id.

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

**HTTP `200`** · `data` contiene [ProductResponseDto](#productresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Producto no encontrado

#### `PATCH` /products/{id}

Actualizar un producto (precio, disponibilidad, estado...).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateProductDto](#updateproductdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | Opcional | Único dentro del restaurante. Ej.: `"CEV-01"` |
| `name` | string | Opcional | Ej.: `"Ceviche clásico"` |
| `description` | string | Opcional | Ej.: `"Pescado fresco marinado en limón"` |
| `imageUrl` | string | Opcional | Ej.: `"https://cdn.example.com/ceviche.jpg"` |
| `price` | number | Opcional | (mín. 0) Ej.: `32.5` |
| `preparationMinutes` | number | Opcional | Ej.: `15` |
| `isAvailable` | boolean | Opcional | false = agotado hoy (sigue en la carta, no se puede pedir) Por defecto: `true`. |
| `isTakeawayAllowed` | boolean | Opcional | Se puede pedir para recojo. Por defecto: `true`. |
| `isDeliveryAllowed` | boolean | Opcional | Se puede pedir por delivery. Por defecto: `true`. |
| `tags` | string[] | Opcional | Etiquetas libres para buscar y filtrar (hasta 20; se ignoran repetidas) Ej.: `["picante","bandera"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional | Ej.: `"En plato hondo, con arroz aparte"` |
| `status` | `ACTIVE` \| `INACTIVE` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [ProductResponseDto](#productresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Producto no encontrado

#### `DELETE` /products/{id}

Desactivar un producto (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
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
- `404`: Producto no encontrado

#### `GET` /products/{id}/categories

Categorías del producto.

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

**HTTP `200`** · `data` contiene [CategoryResponseDto](#categoryresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /products/{id}/categories

Agregar el producto a una categoría de su organización.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([AddProductCategoryDto](#addproductcategorydto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | **Sí** |  |

##### Respuesta

**HTTP `201`** · `data` contiene [CategoryResponseDto](#categoryresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /products/{id}/categories/{categoryId}

Quitar el producto de una categoría.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `categoryId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { productId: string (uuid), categoryId: string (uuid) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /products/{productId}/ingredients

Ingredientes del producto.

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

**HTTP `200`** · `data` contiene [IngredientResponseDto](#ingredientresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /products/{productId}/ingredients

Agregar un ingrediente.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([CreateIngredientDto](#createingredientdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Cebolla morada"` |
| `sortOrder` | number | Opcional | Orden en que se muestra (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | Mostrarlo en la carta. Por defecto: `true`. |

##### Respuesta

**HTTP `201`** · `data` contiene [IngredientResponseDto](#ingredientresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PATCH` /products/{productId}/ingredients/{ingredientId}

Editar un ingrediente.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |
| `ingredientId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateIngredientDto](#updateingredientdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Cebolla morada"` |
| `sortOrder` | number | Opcional | Orden en que se muestra (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | Mostrarlo en la carta. Por defecto: `true`. |

##### Respuesta

**HTTP `200`** · `data` contiene [IngredientResponseDto](#ingredientresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /products/{productId}/ingredients/{ingredientId}

Eliminar un ingrediente.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `productId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string (uuid) | **Sí** |  |
| `ingredientId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Menús

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /menus`](#get-menus) | Listar menús | Membresía |
| [`POST /menus`](#post-menus) | Crear un menú | Rol con `catalog.manage` |
| [`GET /menus/{id}`](#get-menusid) | Obtener un menú por id | Membresía |
| [`PATCH /menus/{id}`](#patch-menusid) | Actualizar un menú (incluye estado y vigencia) | Rol con `catalog.manage` |
| [`DELETE /menus/{id}`](#delete-menusid) | Desactivar un menú (baja lógica) | Rol con `catalog.manage` |
| [`GET /menus/{id}/products`](#get-menusidproducts) | Productos del menú con sus datos | Membresía |
| [`POST /menus/{id}/products`](#post-menusidproducts) | Agregar un producto del mismo restaurante al menú | Rol con `catalog.manage` |
| [`PUT /menus/{id}/products/order`](#put-menusidproductsorder) | Reordenar los productos de una sección del menú en una sola petición | Rol con `catalog.manage` |
| [`PATCH /menus/{id}/products/{productId}`](#patch-menusidproductsproductid) | Cambiar sección, precio mostrado, orden o visibilidad | Rol con `catalog.manage` |
| [`DELETE /menus/{id}/products/{productId}`](#delete-menusidproductsproductid) | Quitar un producto del menú | Rol con `catalog.manage` |
| [`GET /menus/{menuId}/sections`](#get-menusmenuidsections) | Secciones del menú, en orden | Membresía |
| [`POST /menus/{menuId}/sections`](#post-menusmenuidsections) | Crear una sección del menú | Rol con `catalog.manage` |
| [`PUT /menus/{menuId}/sections/order`](#put-menusmenuidsectionsorder) | Reordenar todas las secciones del menú en una sola petición | Rol con `catalog.manage` |
| [`PATCH /menus/{menuId}/sections/{sectionId}`](#patch-menusmenuidsectionssectionid) | Editar, ordenar u ocultar una sección | Rol con `catalog.manage` |
| [`DELETE /menus/{menuId}/sections/{sectionId}`](#delete-menusmenuidsectionssectionid) | Desactivar una sección (baja lógica) | Rol con `catalog.manage` |

#### `GET` /menus

Listar menús.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [MenuResponseDto](#menuresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /menus

Crear un menú.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateMenuDto](#createmenudto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Carta principal"` |
| `description` | string | Opcional |  |
| `validFrom` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-11-01T00:00:00-05:00"` |
| `validUntil` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-12-31T23:59:59-05:00"` |

##### Respuesta

**HTTP `201`** · `data` contiene [MenuResponseDto](#menuresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /menus/{id}

Obtener un menú por id.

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

**HTTP `200`** · `data` contiene [MenuResponseDto](#menuresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Menú no encontrado

#### `PATCH` /menus/{id}

Actualizar un menú (incluye estado y vigencia).

Una sede tiene un solo menú activo: pasar uno a ACTIVE deja INACTIVE al que estaba activo, en la misma transacción.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateMenuDto](#updatemenudto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Carta principal"` |
| `description` | string | Opcional |  |
| `validFrom` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-11-01T00:00:00-05:00"` |
| `validUntil` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-12-31T23:59:59-05:00"` |
| `status` | `DRAFT` \| `ACTIVE` \| `INACTIVE` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [MenuResponseDto](#menuresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Menú no encontrado

#### `DELETE` /menus/{id}

Desactivar un menú (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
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
- `404`: Menú no encontrado

#### `GET` /menus/{id}/products

Productos del menú con sus datos.

Cada entrada (sección, orden, precio mostrado, visibilidad) trae su producto completo, incluidos los inactivos y agotados.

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

**HTTP `200`** · `data` contiene [MenuProductDetailResponseDto](#menuproductdetailresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /menus/{id}/products

Agregar un producto del mismo restaurante al menú.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([AddMenuProductDto](#addmenuproductdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** | Ej.: `"7c1e6f2a-2222-4b3a-9a1a-9f3b2c1d4e5f"` |
| `menuSectionId` | string \| null | Opcional | Sección del mismo menú (null = sin sección) |
| `displayPrice` | number | Opcional | Precio a mostrar en este menú (el pedido usa el precio del producto) Ej.: `29.9` |
| `sortOrder` | number | Opcional | Orden dentro de su sección (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | false = oculto en la carta sin quitarlo del menú. Por defecto: `true`. |

##### Respuesta

**HTTP `201`** · `data` contiene [MenuProductResponseDto](#menuproductresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PUT` /menus/{id}/products/order

Reordenar los productos de una sección del menú en una sola petición.

productIds debe traer todos los productos de esa sección (o, sin menuSectionId, todos los que no tienen sección) una sola vez; si no, 400 y no cambia nada.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ReorderMenuProductsDto](#reordermenuproductsdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuSectionId` | string \| null | Opcional | Sección cuyos productos se ordenan; null u omitido = los productos sin sección. |
| `productIds` | string[] | **Sí** | Todos los productos de esa sección en el nuevo orden. |

##### Respuesta

**HTTP `200`** · `data` contiene [MenuProductResponseDto](#menuproductresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PATCH` /menus/{id}/products/{productId}

Cambiar sección, precio mostrado, orden o visibilidad.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `productId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateMenuProductDto](#updatemenuproductdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuSectionId` | string \| null | Opcional | Sección del mismo menú (null = sin sección) |
| `displayPrice` | number | Opcional | Precio a mostrar en este menú (el pedido usa el precio del producto) Ej.: `29.9` |
| `sortOrder` | number | Opcional | Orden dentro de su sección (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | false = oculto en la carta sin quitarlo del menú. Por defecto: `true`. |

##### Respuesta

**HTTP `200`** · `data` contiene [MenuProductResponseDto](#menuproductresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /menus/{id}/products/{productId}

Quitar un producto del menú.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `productId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { menuId: string (uuid), productId: string (uuid) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /menus/{menuId}/sections

Secciones del menú, en orden.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `menuId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [MenuSectionResponseDto](#menusectionresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /menus/{menuId}/sections

Crear una sección del menú.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `menuId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([CreateMenuSectionDto](#createmenusectiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Único dentro del menú (sin distinguir mayúsculas) Ej.: `"Entradas"` |
| `categoryId` | string | Opcional | Categoría que reutiliza la sección (opcional) |
| `sortOrder` | number | Opcional | Orden de la sección en el menú (menor primero) Por defecto: `0`. |

##### Respuesta

**HTTP `201`** · `data` contiene [MenuSectionResponseDto](#menusectionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PUT` /menus/{menuId}/sections/order

Reordenar todas las secciones del menú en una sola petición.

ids debe traer todas las secciones del menú (incluidas las ocultas) una sola vez; si no, 400 y no cambia nada.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `menuId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ReorderMenuSectionsDto](#reordermenusectionsdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `ids` | string[] | **Sí** | Todas las secciones del menú (incluidas las ocultas) en el nuevo orden. |

##### Respuesta

**HTTP `200`** · `data` contiene [MenuSectionResponseDto](#menusectionresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PATCH` /menus/{menuId}/sections/{sectionId}

Editar, ordenar u ocultar una sección.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `menuId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string (uuid) | **Sí** |  |
| `sectionId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateMenuSectionDto](#updatemenusectiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Único dentro del menú (sin distinguir mayúsculas) Ej.: `"Entradas"` |
| `categoryId` | string | Opcional | Categoría que reutiliza la sección (opcional) |
| `sortOrder` | number | Opcional | Orden de la sección en el menú (menor primero) Por defecto: `0`. |
| `isActive` | boolean | Opcional | false = ocultar la sección, true = mostrarla. |

##### Respuesta

**HTTP `200`** · `data` contiene [MenuSectionResponseDto](#menusectionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /menus/{menuId}/sections/{sectionId}

Desactivar una sección (baja lógica).

Con productos exige moveProductsTo (otra sección activa del mismo menú): pasan a esa sección en la misma transacción. Sin él → 422 SECTION_HAS_PRODUCTS.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `menuId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string (uuid) | **Sí** |  |
| `sectionId` | string (uuid) | **Sí** |  |

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `moveProductsTo` | string | Opcional | Sección que recibe los productos. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `CATEGORY_CYCLE` | 400 | Una categoría no puede quedar dentro de sí misma ni de una de sus subcategorías |
| `CATEGORY_FROM_ANOTHER_ORGANIZATION` | 400 | La categoría pertenece a otra organización |
| `CATEGORY_NOT_FOUND` | 404 | No existe la categoría con id "…" |
| `CROSS_RESTAURANT_REFERENCE` | 400 | … pertenece a otra sede |
| `DUPLICATE_CATEGORY_NAME` | 409 | Ya existe una categoría llamada "…" en ese nivel |
| `DUPLICATE_MENU_NAME` | 409 | La sede ya tiene un menú llamado "…" |
| `DUPLICATE_MENU_PRODUCT` | 409 | El producto ya forma parte de ese menú |
| `DUPLICATE_MENU_SECTION_NAME` | 409 | El menú ya tiene una sección llamada "…" |
| `DUPLICATE_PRODUCT_CATEGORY` | 409 | El producto ya está en esa categoría |
| `DUPLICATE_PRODUCT_CODE` | 409 | La sede ya tiene un producto con el código "…" |
| `INACTIVE_CATEGORY` | 422 | La categoría está desactivada |
| `INACTIVE_MENU_SECTION` | 422 | La sección del menú está desactivada |
| `INVALID_REORDER` | 400 | El nuevo orden no es válido: … |
| `INVALID_SECTION_MOVE` | 400 | No se pueden mover los productos: … |
| `MENU_NOT_FOUND` | 404 | No existe el menú con id "…" |
| `MENU_PRODUCT_NOT_FOUND` | 404 | El producto no forma parte de ese menú |
| `MENU_SECTION_NOT_FOUND` | 404 | No existe la sección "…" en ese menú |
| `ORGANIZATION_REFERENCE_NOT_FOUND` | 404 | No existe la organización con id "…" |
| `PRODUCT_CATEGORY_NOT_FOUND` | 404 | El producto no está en esa categoría |
| `PRODUCT_INGREDIENT_NOT_FOUND` | 404 | No existe el ingrediente "…" en ese producto |
| `PRODUCT_NOT_FOUND` | 404 | No existe el producto con id "…" |
| `RESTAURANT_NOT_ACCEPTING_ORDERS` | 422 | El restaurante "…" no está recibiendo pedidos |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante "…" |
| `SECTION_HAS_PRODUCTS` | 422 | La sección tiene … producto(s): indica a qué sección moverlos (moveProductsTo) |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### AddMenuProductDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** | Ej.: `"7c1e6f2a-2222-4b3a-9a1a-9f3b2c1d4e5f"` |
| `menuSectionId` | string \| null | Opcional | Sección del mismo menú (null = sin sección) |
| `displayPrice` | number | Opcional | Precio a mostrar en este menú (el pedido usa el precio del producto) Ej.: `29.9` |
| `sortOrder` | number | Opcional | Orden dentro de su sección (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | false = oculto en la carta sin quitarlo del menú. Por defecto: `true`. |

### AddProductCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `categoryId` | string | **Sí** |  |

### CartValidateDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `items` | [CartValidateItemDto](#cartvalidateitemdto)[] | **Sí** |  |

### CartValidateItemDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `quantity` | number | **Sí** | (mín. 1) Ej.: `2` |
| `unitPrice` | number | Opcional | Precio que vio el cliente; solo sirve para avisar si cambió. Ej.: `28` |

### CartValidateResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `valid` | boolean | **Sí** |  |
| `issues` | [CartValidationIssueDto](#cartvalidationissuedto)[] | **Sí** |  |
| `serviceIssues` | (`MODE_DISABLED` \| `BELOW_MINIMUM`)[] | **Sí** | Problemas del pedido completo según la modalidad de la sede. |
| `items` | [CartValidationLineDto](#cartvalidationlinedto)[] | **Sí** | Productos válidos con nombre y precio del servidor. |
| `subtotal` | number | **Sí** |  |
| `minimumOrderAmount` | number | **Sí** | Monto mínimo del tipo de servicio (0 = sin mínimo) |
| `deliveryFee` | number | **Sí** | Solo en DELIVERY. |
| `total` | number | **Sí** | subtotal + deliveryFee. |

### CartValidationIssueDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** |  |
| `code` | `PRODUCT_NOT_FOUND` \| `PRODUCT_NOT_IN_RESTAURANT` \| `PRODUCT_INACTIVE` \| `PRODUCT_UNAVAILABLE` \| `MODE_NOT_ALLOWED` \| `PRICE_CHANGED` | **Sí** |  |
| `price` | number | Opcional | Precio vigente (solo en PRICE_CHANGED) |

### CartValidationLineDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** |  |
| `name` | string | **Sí** |  |
| `quantity` | number | **Sí** |  |
| `unitPrice` | number | **Sí** | Precio vigente del servidor. |
| `subtotal` | number | **Sí** |  |

### CategoryResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `parentCategoryId` | string \| null | Opcional |  |
| `name` | string | **Sí** | Ej.: `"Bebidas"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### CreateCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `parentCategoryId` | string | Opcional | Categoría padre de la misma organización (vacío = categoría raíz) |
| `name` | string | **Sí** | Único dentro del mismo padre (sin distinguir mayúsculas) Ej.: `"Bebidas"` |
| `description` | string | Opcional |  |

### CreateIngredientDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Cebolla morada"` |
| `sortOrder` | number | Opcional | Orden en que se muestra (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | Mostrarlo en la carta. Por defecto: `true`. |

### CreateMenuDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Carta principal"` |
| `description` | string | Opcional |  |
| `validFrom` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-11-01T00:00:00-05:00"` |
| `validUntil` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-12-31T23:59:59-05:00"` |

### CreateMenuSectionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Único dentro del menú (sin distinguir mayúsculas) Ej.: `"Entradas"` |
| `categoryId` | string | Opcional | Categoría que reutiliza la sección (opcional) |
| `sortOrder` | number | Opcional | Orden de la sección en el menú (menor primero) Por defecto: `0`. |

### CreateProductDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `categoryIds` | string[] | Opcional | Categorías de la organización de la sede (puede tener varias o ninguna) |
| `code` | string | **Sí** | Único dentro del restaurante. Ej.: `"CEV-01"` |
| `name` | string | **Sí** | Ej.: `"Ceviche clásico"` |
| `description` | string | Opcional | Ej.: `"Pescado fresco marinado en limón"` |
| `imageUrl` | string | Opcional | Ej.: `"https://cdn.example.com/ceviche.jpg"` |
| `price` | number | **Sí** | (mín. 0) Ej.: `32.5` |
| `preparationMinutes` | number | Opcional | Ej.: `15` |
| `isAvailable` | boolean | Opcional | false = agotado hoy (sigue en la carta, no se puede pedir) Por defecto: `true`. |
| `isTakeawayAllowed` | boolean | Opcional | Se puede pedir para recojo. Por defecto: `true`. |
| `isDeliveryAllowed` | boolean | Opcional | Se puede pedir por delivery. Por defecto: `true`. |
| `tags` | string[] | Opcional | Etiquetas libres para buscar y filtrar (hasta 20; se ignoran repetidas) Ej.: `["picante","bandera"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional | Ej.: `"En plato hondo, con arroz aparte"` |
| `menu` | [ProductMenuPlacementDto](#productmenuplacementdto) | Opcional | Lo agrega a un menú en la misma transacción (crear y publicar en una llamada) |

### IdResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

### IngredientResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `productId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Cebolla morada"` |
| `sortOrder` | number | **Sí** |  |
| `isVisible` | boolean | **Sí** |  |

### MenuProductDetailResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string | **Sí** |  |
| `productId` | string | **Sí** |  |
| `menuSectionId` | string \| null | Opcional |  |
| `displayPrice` | number \| null | Opcional |  |
| `sortOrder` | number | **Sí** |  |
| `isVisible` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `product` | [ProductResponseDto](#productresponsedto) | **Sí** | El producto (incluso inactivo o agotado), para la administración de la carta. |

### MenuProductResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string | **Sí** |  |
| `productId` | string | **Sí** |  |
| `menuSectionId` | string \| null | Opcional |  |
| `displayPrice` | number \| null | Opcional |  |
| `sortOrder` | number | **Sí** |  |
| `isVisible` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |

### MenuResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Carta principal"` |
| `description` | string \| null | Opcional |  |
| `status` | `DRAFT` \| `ACTIVE` \| `INACTIVE` | **Sí** |  |
| `validFrom` | string (fecha-hora ISO) \| null | Opcional |  |
| `validUntil` | string (fecha-hora ISO) \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### MenuSectionResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `menuId` | string | **Sí** |  |
| `categoryId` | string \| null | Opcional |  |
| `name` | string | **Sí** | Ej.: `"Entradas"` |
| `sortOrder` | number | **Sí** |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### ProductMenuPlacementDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuId` | string | **Sí** | Menú de la misma sede. |
| `menuSectionId` | string \| null | Opcional | Sección activa de ese menú; sin ella, el producto queda sin sección. |
| `sortOrder` | number | Opcional | Orden dentro de su sección (menor primero) Por defecto: `0`. |

### ProductResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"CEV-01"` |
| `name` | string | **Sí** | Ej.: `"Ceviche clásico"` |
| `description` | string \| null | Opcional |  |
| `imageUrl` | string \| null | Opcional |  |
| `price` | number | **Sí** | Ej.: `32.5` |
| `preparationMinutes` | number \| null | Opcional |  |
| `tags` | string[] | **Sí** | Ej.: `["picante"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional |  |
| `isAvailable` | boolean | **Sí** |  |
| `isTakeawayAllowed` | boolean | **Sí** |  |
| `isDeliveryAllowed` | boolean | **Sí** |  |
| `status` | `ACTIVE` \| `INACTIVE` | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### ReorderMenuProductsDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuSectionId` | string \| null | Opcional | Sección cuyos productos se ordenan; null u omitido = los productos sin sección. |
| `productIds` | string[] | **Sí** | Todos los productos de esa sección en el nuevo orden. |

### ReorderMenuSectionsDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `ids` | string[] | **Sí** | Todas las secciones del menú (incluidas las ocultas) en el nuevo orden. |

### ServiceOfferResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"DELIVERY"` |
| `name` | string | **Sí** | Ej.: `"Delivery"` |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `minimumOrderAmount` | number | **Sí** | 0 = sin mínimo. Ej.: `30` |
| `deliveryFee` | number | **Sí** | Ej.: `5` |

### StorefrontMenuResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `menu` | [MenuResponseDto](#menuresponsedto) \| null | Opcional | Menú vigente; null si la sede no tiene uno. |
| `sections` | [MenuSectionResponseDto](#menusectionresponsedto)[] | **Sí** | Secciones activas, en orden. |
| `products` | [StorefrontProductResponseDto](#storefrontproductresponsedto)[] | **Sí** | Por orden de sección (sin sección al final) y luego orden en el menú. |

### StorefrontProductResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Lomo saltado"` |
| `description` | string \| null | Opcional |  |
| `imageUrl` | string \| null | Opcional |  |
| `price` | number | **Sí** | Precio que se cobra en el pedido. Ej.: `42` |
| `displayPrice` | number \| null | Opcional | Precio de exhibición en este menú (si difiere) |
| `preparationMinutes` | number \| null | Opcional |  |
| `tags` | string[] | **Sí** | Ej.: `["picante"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional |  |
| `isAvailable` | boolean | **Sí** | false = agotado hoy (se muestra igual) |
| `isTakeawayAllowed` | boolean | **Sí** |  |
| `isDeliveryAllowed` | boolean | **Sí** |  |
| `menuSectionId` | string \| null | Opcional | Sección del menú; null = sin sección. |

### StorefrontRestaurantResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `slug` | string | **Sí** | Ej.: `"sabores-miraflores"` |
| `name` | string | **Sí** | Ej.: `"Sabores Miraflores"` |
| `description` | string \| null | Opcional |  |
| `address` | string \| null | Opcional |  |
| `phone` | string \| null | Opcional |  |
| `email` | string \| null | Opcional |  |
| `latitude` | number \| null | Opcional |  |
| `longitude` | number \| null | Opcional |  |
| `currencyCode` | string | **Sí** | Ej.: `"PEN"` |
| `timezone` | string | **Sí** | Ej.: `"America/Lima"` |
| `services` | [ServiceOfferResponseDto](#serviceofferresponsedto)[] | **Sí** | Modalidades activas (en mesa, recojo, delivery) con mínimo y costo de envío. |

### UpdateCategoryDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `parentCategoryId` | string | Opcional | Categoría padre de la misma organización (vacío = categoría raíz) |
| `name` | string | Opcional | Único dentro del mismo padre (sin distinguir mayúsculas) Ej.: `"Bebidas"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

### UpdateIngredientDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Cebolla morada"` |
| `sortOrder` | number | Opcional | Orden en que se muestra (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | Mostrarlo en la carta. Por defecto: `true`. |

### UpdateMenuDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Carta principal"` |
| `description` | string | Opcional |  |
| `validFrom` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-11-01T00:00:00-05:00"` |
| `validUntil` | string (fecha-hora ISO) | Opcional | Ej.: `"2026-12-31T23:59:59-05:00"` |
| `status` | `DRAFT` \| `ACTIVE` \| `INACTIVE` | Opcional |  |

### UpdateMenuProductDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `menuSectionId` | string \| null | Opcional | Sección del mismo menú (null = sin sección) |
| `displayPrice` | number | Opcional | Precio a mostrar en este menú (el pedido usa el precio del producto) Ej.: `29.9` |
| `sortOrder` | number | Opcional | Orden dentro de su sección (menor primero) Por defecto: `0`. |
| `isVisible` | boolean | Opcional | false = oculto en la carta sin quitarlo del menú. Por defecto: `true`. |

### UpdateMenuSectionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Único dentro del menú (sin distinguir mayúsculas) Ej.: `"Entradas"` |
| `categoryId` | string | Opcional | Categoría que reutiliza la sección (opcional) |
| `sortOrder` | number | Opcional | Orden de la sección en el menú (menor primero) Por defecto: `0`. |
| `isActive` | boolean | Opcional | false = ocultar la sección, true = mostrarla. |

### UpdateProductDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | Opcional | Único dentro del restaurante. Ej.: `"CEV-01"` |
| `name` | string | Opcional | Ej.: `"Ceviche clásico"` |
| `description` | string | Opcional | Ej.: `"Pescado fresco marinado en limón"` |
| `imageUrl` | string | Opcional | Ej.: `"https://cdn.example.com/ceviche.jpg"` |
| `price` | number | Opcional | (mín. 0) Ej.: `32.5` |
| `preparationMinutes` | number | Opcional | Ej.: `15` |
| `isAvailable` | boolean | Opcional | false = agotado hoy (sigue en la carta, no se puede pedir) Por defecto: `true`. |
| `isTakeawayAllowed` | boolean | Opcional | Se puede pedir para recojo. Por defecto: `true`. |
| `isDeliveryAllowed` | boolean | Opcional | Se puede pedir por delivery. Por defecto: `true`. |
| `tags` | string[] | Opcional | Etiquetas libres para buscar y filtrar (hasta 20; se ignoran repetidas) Ej.: `["picante","bandera"]` |
| `portion` | string \| null | Opcional | Ej.: `"300 g"` |
| `presentation` | string \| null | Opcional | Ej.: `"En plato hondo, con arroz aparte"` |
| `status` | `ACTIVE` \| `INACTIVE` | Opcional |  |
