# Organizaciones y sedes

Configura organizaciones, sedes, pisos, mesas, códigos QR, empleados, puestos y áreas de trabajo.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**37 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Organizaciones](#organizaciones) (5)
- [Sedes](#sedes) (5)
- [Pisos](#pisos) (5)
- [Mesas y QR](#mesas-y-qr) (7)
- [Empleados](#empleados) (5)
- [Áreas de trabajo](#áreas-de-trabajo) (5)
- [Puestos](#puestos) (5)

### Organizaciones

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /organizations`](#get-organizations) | Listar organizaciones | Sesión |
| [`POST /organizations`](#post-organizations) | Crear una organización | Admin. de plataforma |
| [`GET /organizations/{id}`](#get-organizationsid) | Obtener una organización por id | Membresía |
| [`PATCH /organizations/{id}`](#patch-organizationsid) | Actualizar una organización | Rol con `organizations.manage` |
| [`DELETE /organizations/{id}`](#delete-organizationsid) | Desactivar una organización (baja lógica) | Rol con `organizations.manage` |

#### `GET` /organizations

Listar organizaciones.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [OrganizationResponseDto](#organizationresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `POST` /organizations

Crear una organización.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateOrganizationDto](#createorganizationdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | (mín. 2 caracteres) Ej.: `"Grupo Sabores"` |
| `legalName` | string | Opcional | Ej.: `"Grupo Sabores S.A.C."` |
| `taxIdentifier` | string | Opcional | RUC u otro identificador fiscal. Ej.: `"20601234567"` |
| `currencyCode` | string | Opcional | Por defecto: `"PEN"`. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto: `"America/Lima"`. Ej.: `"America/Lima"` |

##### Respuesta

**HTTP `201`** · `data` contiene [OrganizationResponseDto](#organizationresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /organizations/{id}

Obtener una organización por id.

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

**HTTP `200`** · `data` contiene [OrganizationResponseDto](#organizationresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Organización no encontrada

#### `PATCH` /organizations/{id}

Actualizar una organización.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `organizations.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateOrganizationDto](#updateorganizationdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | (mín. 2 caracteres) Ej.: `"Grupo Sabores"` |
| `legalName` | string | Opcional | Ej.: `"Grupo Sabores S.A.C."` |
| `taxIdentifier` | string | Opcional | RUC u otro identificador fiscal. Ej.: `"20601234567"` |
| `currencyCode` | string | Opcional | Por defecto: `"PEN"`. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto: `"America/Lima"`. Ej.: `"America/Lima"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [OrganizationResponseDto](#organizationresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Organización no encontrada

#### `DELETE` /organizations/{id}

Desactivar una organización (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `organizations.manage`.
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
- `404`: Organización no encontrada

### Sedes

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /restaurants`](#get-restaurants) | Listar las sedes de la organización a las que el usuario tiene acceso | Membresía |
| [`POST /restaurants`](#post-restaurants) | Crear un restaurante (sede) | Rol con `restaurants.manage` |
| [`GET /restaurants/{id}`](#get-restaurantsid) | Obtener un restaurante por id | Membresía |
| [`PATCH /restaurants/{id}`](#patch-restaurantsid) | Actualizar un restaurante | Rol con `restaurants.manage` |
| [`DELETE /restaurants/{id}`](#delete-restaurantsid) | Desactivar un restaurante (baja lógica) | Rol con `restaurants.manage` |

#### `GET` /restaurants

Listar las sedes de la organización a las que el usuario tiene acceso.

Con una membresía limitada a algunas sedes, solo esas. Sus cifras del día están en GET /reports/restaurants-overview.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `organizationId` en query (organización).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [RestaurantResponseDto](#restaurantresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /restaurants

Crear un restaurante (sede).

En una sola transacción: la sede (slug y código generados si no vienen), sus pisos iniciales (floorsCount), sus estados y tipos de servicio por defecto, y el acceso a ella para quien la crea si su membresía está limitada a algunas sedes.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateRestaurantDto](#createrestaurantdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | (mín. 2 caracteres) Ej.: `"Sabores Miraflores"` |
| `code` | string | Opcional | Único dentro de la organización. Se genera a partir del slug si no se envía. Ej.: `"MIRAFLORES"` |
| `slug` | string | Opcional | Se genera a partir del nombre si no se envía. Ej.: `"sabores-miraflores"` |
| `description` | string | Opcional |  |
| `address` | string | Opcional | Ej.: `"Av. Larco 123, Miraflores"` |
| `phone` | string | Opcional | Ej.: `"+51 1 234 5678"` |
| `email` | string | Opcional | Ej.: `"miraflores@sabores.pe"` |
| `latitude` | number | Opcional | Ej.: `-12.1211` |
| `longitude` | number | Opcional | Ej.: `-77.0297` |
| `currencyCode` | string | Opcional | Por defecto, la de la organización. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto, la de la organización. Ej.: `"America/Lima"` |
| `floorsCount` | number | Opcional | Pisos vacíos con los que arranca el plano ("Piso 1", "Piso 2"...) Por defecto: `0`. (mín. 0, máx. 20) |

##### Respuesta

**HTTP `201`** · `data` contiene [RestaurantResponseDto](#restaurantresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /restaurants/{id}

Obtener un restaurante por id.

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

**HTTP `200`** · `data` contiene [RestaurantResponseDto](#restaurantresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Restaurante no encontrado

#### `PATCH` /restaurants/{id}

Actualizar un restaurante.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateRestaurantDto](#updaterestaurantdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | (mín. 2 caracteres) Ej.: `"Sabores Miraflores"` |
| `description` | string | Opcional |  |
| `address` | string | Opcional | Ej.: `"Av. Larco 123, Miraflores"` |
| `phone` | string | Opcional | Ej.: `"+51 1 234 5678"` |
| `email` | string | Opcional | Ej.: `"miraflores@sabores.pe"` |
| `latitude` | number | Opcional | Ej.: `-12.1211` |
| `longitude` | number | Opcional | Ej.: `-77.0297` |
| `currencyCode` | string | Opcional | Por defecto, la de la organización. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto, la de la organización. Ej.: `"America/Lima"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantResponseDto](#restaurantresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Restaurante no encontrado

#### `DELETE` /restaurants/{id}

Desactivar un restaurante (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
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
- `404`: Restaurante no encontrado

### Pisos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /restaurant-floors`](#get-restaurant-floors) | Listar pisos | Membresía |
| [`POST /restaurant-floors`](#post-restaurant-floors) | Crear un piso de un restaurante | Rol con `restaurants.manage` |
| [`GET /restaurant-floors/{id}`](#get-restaurant-floorsid) | Obtener un piso por id | Membresía |
| [`PATCH /restaurant-floors/{id}`](#patch-restaurant-floorsid) | Actualizar un piso | Rol con `restaurants.manage` |
| [`DELETE /restaurant-floors/{id}`](#delete-restaurant-floorsid) | Desactivar un piso (baja lógica), moviendo sus mesas si hace falta | Rol con `restaurants.manage` |

#### `GET` /restaurant-floors

Listar pisos.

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

**HTTP `200`** · `data` contiene { items: [RestaurantFloorResponseDto](#restaurantfloorresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /restaurant-floors

Crear un piso de un restaurante.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateRestaurantFloorDto](#createrestaurantfloordto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Primer piso"` |
| `sortOrder` | number | Opcional | Por defecto: `0`. Ej.: `0` |

##### Respuesta

**HTTP `201`** · `data` contiene [RestaurantFloorResponseDto](#restaurantfloorresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /restaurant-floors/{id}

Obtener un piso por id.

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

**HTTP `200`** · `data` contiene [RestaurantFloorResponseDto](#restaurantfloorresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Piso no encontrado

#### `PATCH` /restaurant-floors/{id}

Actualizar un piso.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateRestaurantFloorDto](#updaterestaurantfloordto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Primer piso"` |
| `sortOrder` | number | Opcional | Por defecto: `0`. Ej.: `0` |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [RestaurantFloorResponseDto](#restaurantfloorresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Piso no encontrado

#### `DELETE` /restaurant-floors/{id}

Desactivar un piso (baja lógica), moviendo sus mesas si hace falta.

No se borra: queda inactivo para conservar el historial. Con mesas operativas exige moveTablesTo (otro piso activo de la misma sede): todas sus mesas pasan a ese piso en la misma transacción. Sin moveTablesTo y con mesas operativas → 422 FLOOR_HAS_TABLES.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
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
| `moveTablesTo` | string | Opcional | Piso que recibe las mesas. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [IdResponseDto](#idresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Piso no encontrado

### Mesas y QR

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /dining-tables/{id}/qr-code`](#post-dining-tablesidqr-code) | Generar o regenerar el QR de la mesa | Rol con `restaurants.manage` |
| [`DELETE /dining-tables/{id}/qr-code`](#delete-dining-tablesidqr-code) | Revocar el QR de la mesa (queda sin QR válido) | Rol con `restaurants.manage` |
| [`GET /dining-tables`](#get-dining-tables) | Listar mesas | Membresía |
| [`POST /dining-tables`](#post-dining-tables) | Crear una mesa en un piso | Rol con `restaurants.manage` |
| [`GET /dining-tables/{id}`](#get-dining-tablesid) | Obtener una mesa por id | Membresía |
| [`PATCH /dining-tables/{id}`](#patch-dining-tablesid) | Actualizar una mesa (incluye estados) | Rol con `restaurants.manage` |
| [`DELETE /dining-tables/{id}`](#delete-dining-tablesid) | Desactivar una mesa (baja lógica) | Rol con `restaurants.manage` |

#### `POST` /dining-tables/{id}/qr-code

Generar o regenerar el QR de la mesa.

Emite un token nuevo e incrementa la versión; el QR anterior deja de funcionar. El token solo se devuelve en esta respuesta.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([GenerateQrDto](#generateqrdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `assetUrl` | string | Opcional | Ubicación de la imagen si se guarda en almacenamiento externo. Si se genera bajo demanda, omitir. Ej.: `"https://storage.example.com/qr/mesa-1.png"` |

##### Respuesta

**HTTP `201`** · `data` contiene [GeneratedQrResponseDto](#generatedqrresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /dining-tables/{id}/qr-code

Revocar el QR de la mesa (queda sin QR válido).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [DiningTableResponseDto](#diningtableresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /dining-tables

Listar mesas.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `restaurantId` en query (sede).
> 2. `floorId` en query (ID del recurso).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | Opcional |  |
| `floorId` | string | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [DiningTableResponseDto](#diningtableresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /dining-tables

Crear una mesa en un piso.

Nace con su QR (salvo generateQr=false): qrToken y qrUrl solo vienen en esta respuesta. El código es único en la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `floorId` en cuerpo (ID del recurso).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateDiningTableDto](#creatediningtabledto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `floorId` | string | **Sí** | Piso de la mesa; el restaurante se toma del piso. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | **Sí** | Único dentro del restaurante. Ej.: `"M01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number | Opcional | Ej.: `4` |
| `positionX` | number | Opcional | Posición en el plano del piso. Ej.: `120.5` |
| `positionY` | number | Opcional | Ej.: `80` |
| `generateQr` | boolean | Opcional | Genera el QR de la mesa al crearla (el token solo viene en esta respuesta) Por defecto: `true`. |

##### Respuesta

**HTTP `201`** · `data` contiene [CreatedDiningTableResponseDto](#createddiningtableresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /dining-tables/{id}

Obtener una mesa por id.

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

**HTTP `200`** · `data` contiene [DiningTableResponseDto](#diningtableresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Mesa no encontrada

#### `PATCH` /dining-tables/{id}

Actualizar una mesa (incluye estados).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateDiningTableDto](#updatediningtabledto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `floorId` | string | Opcional | Piso de la mesa; el restaurante se toma del piso. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | Opcional | Único dentro del restaurante. Ej.: `"M01"` |
| `name` | string | Opcional | Ej.: `"Mesa 1"` |
| `capacity` | number | Opcional | Ej.: `4` |
| `positionX` | number | Opcional | Posición en el plano del piso. Ej.: `120.5` |
| `positionY` | number | Opcional | Ej.: `80` |
| `operationalStatus` | `ACTIVE` \| `INACTIVE` \| `MAINTENANCE` | Opcional |  |
| `serviceStatus` | `AVAILABLE` \| `RESERVED` \| `CLEANING` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [DiningTableResponseDto](#diningtableresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Mesa no encontrada

#### `DELETE` /dining-tables/{id}

Desactivar una mesa (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `restaurants.manage`.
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
- `404`: Mesa no encontrada

### Empleados

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /employees`](#get-employees) | Listar empleados | Rol con `staff.read` |
| [`POST /employees`](#post-employees) | Registrar un empleado (con o sin acceso al sistema) | Rol con `staff.manage` |
| [`GET /employees/{id}`](#get-employeesid) | Obtener un empleado por id | Rol con `staff.read` |
| [`PATCH /employees/{id}`](#patch-employeesid) | Actualizar un empleado | Rol con `staff.manage` |
| [`DELETE /employees/{id}`](#delete-employeesid) | Desactivar un empleado (baja lógica) | Rol con `staff.manage` |

#### `GET` /employees

Listar empleados.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.read`.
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

**HTTP `200`** · `data` contiene { items: [EmployeeResponseDto](#employeeresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /employees

Registrar un empleado (con o sin acceso al sistema).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateEmployeeDto](#createemployeedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `userId` | string | Opcional | Usuario con acceso al sistema. Omitir si el empleado no tiene acceso. |
| `employeeCode` | string | **Sí** | Único dentro de la organización. Ej.: `"EMP-001"` |
| `documentNumber` | string | Opcional | Ej.: `"70123456"` |
| `jobPositionId` | string | Opcional | Puesto vigente (de la misma organización y activo). El área se obtiene del puesto. |
| `hiredAt` | string | Opcional | Ej.: `"2026-01-15"` |
| `terminatedAt` | string | Opcional | Ej.: `"2026-12-31"` |

##### Respuesta

**HTTP `201`** · `data` contiene [EmployeeResponseDto](#employeeresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /employees/{id}

Obtener un empleado por id.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.read`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [EmployeeResponseDto](#employeeresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Empleado no encontrado

#### `PATCH` /employees/{id}

Actualizar un empleado.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateEmployeeDto](#updateemployeedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `userId` | string | Opcional | Usuario con acceso al sistema. Omitir si el empleado no tiene acceso. |
| `employeeCode` | string | Opcional | Único dentro de la organización. Ej.: `"EMP-001"` |
| `documentNumber` | string | Opcional | Ej.: `"70123456"` |
| `jobPositionId` | string | Opcional | Puesto vigente (de la misma organización y activo). El área se obtiene del puesto. |
| `hiredAt` | string | Opcional | Ej.: `"2026-01-15"` |
| `terminatedAt` | string | Opcional | Ej.: `"2026-12-31"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `TERMINATED` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [EmployeeResponseDto](#employeeresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Empleado no encontrado

#### `DELETE` /employees/{id}

Desactivar un empleado (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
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
- `404`: Empleado no encontrado

### Áreas de trabajo

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /work-areas`](#get-work-areas) | Listar áreas laborales | Membresía |
| [`POST /work-areas`](#post-work-areas) | Crear un área laboral | Rol con `staff.manage` |
| [`GET /work-areas/{id}`](#get-work-areasid) | Obtener un área laboral | Membresía |
| [`PATCH /work-areas/{id}`](#patch-work-areasid) | Editar, activar o desactivar un área laboral | Rol con `staff.manage` |
| [`DELETE /work-areas/{id}`](#delete-work-areasid) | Desactivar un área laboral (baja lógica) | Rol con `staff.manage` |

#### `GET` /work-areas

Listar áreas laborales.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `organizationId` en query (organización).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [WorkAreaResponseDto](#workarearesponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /work-areas

Crear un área laboral.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateWorkAreaDto](#createworkareadto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Único por organización (sin distinguir mayúsculas) Ej.: `"Cocina"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [WorkAreaResponseDto](#workarearesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /work-areas/{id}

Obtener un área laboral.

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

**HTTP `200`** · `data` contiene [WorkAreaResponseDto](#workarearesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Área no encontrada

#### `PATCH` /work-areas/{id}

Editar, activar o desactivar un área laboral.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateWorkAreaDto](#updateworkareadto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Único por organización (sin distinguir mayúsculas) Ej.: `"Cocina"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

##### Respuesta

**HTTP `200`** · `data` contiene [WorkAreaResponseDto](#workarearesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /work-areas/{id}

Desactivar un área laboral (baja lógica).

No se borra: puestos y empleados pueden seguir apuntando a ella.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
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

### Puestos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /job-positions`](#get-job-positions) | Listar puestos | Membresía |
| [`POST /job-positions`](#post-job-positions) | Crear un puesto dentro de un área | Rol con `staff.manage` |
| [`GET /job-positions/{id}`](#get-job-positionsid) | Obtener un puesto | Membresía |
| [`PATCH /job-positions/{id}`](#patch-job-positionsid) | Editar, mover de área, activar o desactivar un puesto | Rol con `staff.manage` |
| [`DELETE /job-positions/{id}`](#delete-job-positionsid) | Desactivar un puesto (baja lógica) | Rol con `staff.manage` |

#### `GET` /job-positions

Listar puestos.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `organizationId` en query (organización).
> 2. `workAreaId` en query (ID del recurso).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `workAreaId` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [JobPositionResponseDto](#jobpositionresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /job-positions

Crear un puesto dentro de un área.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `workAreaId` en cuerpo (ID del recurso).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateJobPositionDto](#createjobpositiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `workAreaId` | string | **Sí** | Área del puesto; la organización se toma del área. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Único por área (sin distinguir mayúsculas) Ej.: `"Cocinero"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [JobPositionResponseDto](#jobpositionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /job-positions/{id}

Obtener un puesto.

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

**HTTP `200`** · `data` contiene [JobPositionResponseDto](#jobpositionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Puesto no encontrado

#### `PATCH` /job-positions/{id}

Editar, mover de área, activar o desactivar un puesto.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateJobPositionDto](#updatejobpositiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `workAreaId` | string | Opcional | Área del puesto; la organización se toma del área. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | Opcional | Único por área (sin distinguir mayúsculas) Ej.: `"Cocinero"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

##### Respuesta

**HTTP `200`** · `data` contiene [JobPositionResponseDto](#jobpositionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /job-positions/{id}

Desactivar un puesto (baja lógica).

No se borra ni afecta a los empleados que ya lo tienen; solo deja de poder asignarse.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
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

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `DINING_TABLE_NOT_FOUND` | 404 | No existe la mesa con id "…" |
| `DUPLICATE_DINING_TABLE_CODE` | 409 | La sede ya tiene una mesa con el código "…" |
| `DUPLICATE_EMPLOYEE_CODE` | 409 | La organización ya tiene un empleado con el código "…" |
| `DUPLICATE_JOB_POSITION_NAME` | 409 | El área ya tiene un puesto llamado "…" |
| `DUPLICATE_RESTAURANT_CODE` | 409 | La organización ya tiene un restaurante con el código "…" |
| `DUPLICATE_RESTAURANT_FLOOR_NAME` | 409 | La sede ya tiene un piso llamado "…" |
| `DUPLICATE_RESTAURANT_SLUG` | 409 | Ya existe un restaurante con el slug "…" |
| `DUPLICATE_TAX_IDENTIFIER` | 409 | Ya existe una organización con el identificador fiscal "…" |
| `DUPLICATE_WORK_AREA_NAME` | 409 | La organización ya tiene un área llamada "…" |
| `EMPLOYEE_FROM_ANOTHER_ORGANIZATION` | 400 | El empleado es de otra organización |
| `EMPLOYEE_LINKED_TO_ANOTHER_USER` | 409 | Ese empleado ya está vinculado a otro usuario |
| `EMPLOYEE_NOT_FOUND` | 404 | No existe el empleado con id "…" |
| `FLOOR_FROM_ANOTHER_RESTAURANT` | 400 | El piso no pertenece a la sede de la mesa |
| `FLOOR_HAS_TABLES` | 422 | El piso tiene … mesa(s) operativa(s): indica a qué piso moverlas (moveTablesTo) |
| `INACTIVE_DINING_TABLE` | 422 | La mesa "…" no está activa |
| `INACTIVE_JOB_POSITION` | 422 | El puesto está inactivo; no se puede asignar a un empleado |
| `INACTIVE_WORK_AREA` | 422 | El área está inactiva; no se le pueden agregar puestos |
| `INVALID_FLOOR_MOVE` | 400 | No se pueden mover las mesas: … |
| `JOB_POSITION_FROM_ANOTHER_ORGANIZATION` | 400 | El puesto pertenece a otra organización que el empleado |
| `JOB_POSITION_NOT_FOUND` | 404 | No existe el puesto con id "…" |
| `ORGANIZATION_NOT_FOUND` | 404 | No existe la organización con id "…" |
| `RESTAURANT_FLOOR_NOT_FOUND` | 404 | No existe el piso con id "…" |
| `RESTAURANT_NOT_FOUND` | 404 | No existe el restaurante "…" |
| `USER_ALREADY_EMPLOYEE` | 409 | Ese usuario ya está vinculado a otro empleado de la organización |
| `USER_REFERENCE_NOT_FOUND` | 404 | No existe el usuario con id "…" |
| `WORK_AREA_FROM_ANOTHER_ORGANIZATION` | 400 | El área pertenece a otra organización |
| `WORK_AREA_NOT_FOUND` | 404 | No existe el área con id "…" |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### CreatedDiningTableResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `floorId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"M01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number \| null | Opcional |  |
| `operationalStatus` | `ACTIVE` \| `INACTIVE` \| `MAINTENANCE` | **Sí** |  |
| `serviceStatus` | `AVAILABLE` \| `RESERVED` \| `CLEANING` | **Sí** |  |
| `positionX` | number \| null | Opcional |  |
| `positionY` | number \| null | Opcional |  |
| `qr` | [DiningTableQrDto](#diningtableqrdto) | **Sí** | Nunca incluye el token ni su hash. |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
| `qrToken` | string \| null | Opcional | Token del QR recién generado (null con generateQr=false). Solo viene aquí. |
| `qrUrl` | string \| null | Opcional | URL a codificar en la imagen del QR. Ej.: `"https://app.acmr.pe/t/<qrToken>"` |

### CreateDiningTableDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `floorId` | string | **Sí** | Piso de la mesa; el restaurante se toma del piso. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | **Sí** | Único dentro del restaurante. Ej.: `"M01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number | Opcional | Ej.: `4` |
| `positionX` | number | Opcional | Posición en el plano del piso. Ej.: `120.5` |
| `positionY` | number | Opcional | Ej.: `80` |
| `generateQr` | boolean | Opcional | Genera el QR de la mesa al crearla (el token solo viene en esta respuesta) Por defecto: `true`. |

### CreateEmployeeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `userId` | string | Opcional | Usuario con acceso al sistema. Omitir si el empleado no tiene acceso. |
| `employeeCode` | string | **Sí** | Único dentro de la organización. Ej.: `"EMP-001"` |
| `documentNumber` | string | Opcional | Ej.: `"70123456"` |
| `jobPositionId` | string | Opcional | Puesto vigente (de la misma organización y activo). El área se obtiene del puesto. |
| `hiredAt` | string | Opcional | Ej.: `"2026-01-15"` |
| `terminatedAt` | string | Opcional | Ej.: `"2026-12-31"` |

### CreateJobPositionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `workAreaId` | string | **Sí** | Área del puesto; la organización se toma del área. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Único por área (sin distinguir mayúsculas) Ej.: `"Cocinero"` |
| `description` | string | Opcional |  |

### CreateOrganizationDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | (mín. 2 caracteres) Ej.: `"Grupo Sabores"` |
| `legalName` | string | Opcional | Ej.: `"Grupo Sabores S.A.C."` |
| `taxIdentifier` | string | Opcional | RUC u otro identificador fiscal. Ej.: `"20601234567"` |
| `currencyCode` | string | Opcional | Por defecto: `"PEN"`. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto: `"America/Lima"`. Ej.: `"America/Lima"` |

### CreateRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | (mín. 2 caracteres) Ej.: `"Sabores Miraflores"` |
| `code` | string | Opcional | Único dentro de la organización. Se genera a partir del slug si no se envía. Ej.: `"MIRAFLORES"` |
| `slug` | string | Opcional | Se genera a partir del nombre si no se envía. Ej.: `"sabores-miraflores"` |
| `description` | string | Opcional |  |
| `address` | string | Opcional | Ej.: `"Av. Larco 123, Miraflores"` |
| `phone` | string | Opcional | Ej.: `"+51 1 234 5678"` |
| `email` | string | Opcional | Ej.: `"miraflores@sabores.pe"` |
| `latitude` | number | Opcional | Ej.: `-12.1211` |
| `longitude` | number | Opcional | Ej.: `-77.0297` |
| `currencyCode` | string | Opcional | Por defecto, la de la organización. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto, la de la organización. Ej.: `"America/Lima"` |
| `floorsCount` | number | Opcional | Pisos vacíos con los que arranca el plano ("Piso 1", "Piso 2"...) Por defecto: `0`. (mín. 0, máx. 20) |

### CreateRestaurantFloorDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Ej.: `"Primer piso"` |
| `sortOrder` | number | Opcional | Por defecto: `0`. Ej.: `0` |

### CreateWorkAreaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | **Sí** | Único por organización (sin distinguir mayúsculas) Ej.: `"Cocina"` |
| `description` | string | Opcional |  |

### DiningTableQrDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `active` | boolean | **Sí** | Hay un QR vigente para la mesa. |
| `version` | number \| null | Opcional | Aumenta en cada regeneración. |
| `generatedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `assetUrl` | string \| null | Opcional | Imagen del QR, si se almacena afuera. |

### DiningTableResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `floorId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"M01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number \| null | Opcional |  |
| `operationalStatus` | `ACTIVE` \| `INACTIVE` \| `MAINTENANCE` | **Sí** |  |
| `serviceStatus` | `AVAILABLE` \| `RESERVED` \| `CLEANING` | **Sí** |  |
| `positionX` | number \| null | Opcional |  |
| `positionY` | number \| null | Opcional |  |
| `qr` | [DiningTableQrDto](#diningtableqrdto) | **Sí** | Nunca incluye el token ni su hash. |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### EmployeeResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `userId` | string \| null | Opcional |  |
| `employeeCode` | string | **Sí** | Ej.: `"EMP-001"` |
| `documentNumber` | string \| null | Opcional |  |
| `jobPositionId` | string \| null | Opcional |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `TERMINATED` | **Sí** |  |
| `hiredAt` | string \| null | Opcional | Ej.: `"2026-01-15"` |
| `terminatedAt` | string \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### GeneratedQrResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `table` | [DiningTableResponseDto](#diningtableresponsedto) | **Sí** |  |
| `qrToken` | string | **Sí** | Token del QR. Solo se devuelve aquí: en la base queda únicamente su SHA-256. |
| `qrUrl` | string | **Sí** | URL a codificar en la imagen del QR. Ej.: `"https://app.acmr.pe/t/<qrToken>"` |

### GenerateQrDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `assetUrl` | string | Opcional | Ubicación de la imagen si se guarda en almacenamiento externo. Si se genera bajo demanda, omitir. Ej.: `"https://storage.example.com/qr/mesa-1.png"` |

### IdResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

### JobPositionResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `workAreaId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Cocinero"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### OrganizationResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Grupo Sabores"` |
| `legalName` | string \| null | Opcional |  |
| `taxIdentifier` | string \| null | Opcional |  |
| `currencyCode` | string | **Sí** | Ej.: `"PEN"` |
| `timezone` | string | **Sí** | Ej.: `"America/Lima"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### RestaurantFloorResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Primer piso"` |
| `sortOrder` | number | **Sí** |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### RestaurantResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"MIRAFLORES"` |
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
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### UpdateDiningTableDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `floorId` | string | Opcional | Piso de la mesa; el restaurante se toma del piso. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | Opcional | Único dentro del restaurante. Ej.: `"M01"` |
| `name` | string | Opcional | Ej.: `"Mesa 1"` |
| `capacity` | number | Opcional | Ej.: `4` |
| `positionX` | number | Opcional | Posición en el plano del piso. Ej.: `120.5` |
| `positionY` | number | Opcional | Ej.: `80` |
| `operationalStatus` | `ACTIVE` \| `INACTIVE` \| `MAINTENANCE` | Opcional |  |
| `serviceStatus` | `AVAILABLE` \| `RESERVED` \| `CLEANING` | Opcional |  |

### UpdateEmployeeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `userId` | string | Opcional | Usuario con acceso al sistema. Omitir si el empleado no tiene acceso. |
| `employeeCode` | string | Opcional | Único dentro de la organización. Ej.: `"EMP-001"` |
| `documentNumber` | string | Opcional | Ej.: `"70123456"` |
| `jobPositionId` | string | Opcional | Puesto vigente (de la misma organización y activo). El área se obtiene del puesto. |
| `hiredAt` | string | Opcional | Ej.: `"2026-01-15"` |
| `terminatedAt` | string | Opcional | Ej.: `"2026-12-31"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `TERMINATED` | Opcional |  |

### UpdateJobPositionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `workAreaId` | string | Opcional | Área del puesto; la organización se toma del área. Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `name` | string | Opcional | Único por área (sin distinguir mayúsculas) Ej.: `"Cocinero"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

### UpdateOrganizationDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | (mín. 2 caracteres) Ej.: `"Grupo Sabores"` |
| `legalName` | string | Opcional | Ej.: `"Grupo Sabores S.A.C."` |
| `taxIdentifier` | string | Opcional | RUC u otro identificador fiscal. Ej.: `"20601234567"` |
| `currencyCode` | string | Opcional | Por defecto: `"PEN"`. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto: `"America/Lima"`. Ej.: `"America/Lima"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | Opcional |  |

### UpdateRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | (mín. 2 caracteres) Ej.: `"Sabores Miraflores"` |
| `description` | string | Opcional |  |
| `address` | string | Opcional | Ej.: `"Av. Larco 123, Miraflores"` |
| `phone` | string | Opcional | Ej.: `"+51 1 234 5678"` |
| `email` | string | Opcional | Ej.: `"miraflores@sabores.pe"` |
| `latitude` | number | Opcional | Ej.: `-12.1211` |
| `longitude` | number | Opcional | Ej.: `-77.0297` |
| `currencyCode` | string | Opcional | Por defecto, la de la organización. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto, la de la organización. Ej.: `"America/Lima"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `SUSPENDED` | Opcional |  |

### UpdateRestaurantFloorDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Primer piso"` |
| `sortOrder` | number | Opcional | Por defecto: `0`. Ej.: `0` |
| `isActive` | boolean | Opcional |  |

### UpdateWorkAreaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Único por organización (sin distinguir mayúsculas) Ej.: `"Cocina"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional | false = desactivar, true = reactivar. |

### WorkAreaResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Cocina"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
