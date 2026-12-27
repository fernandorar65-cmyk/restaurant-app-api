# Atención, pedidos y cocina

Identifica la mesa, registra pedidos del comensal y del personal, sigue la preparación y entrega, y mantiene la cuenta y el historial de visitas.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**35 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Historial del comensal](#historial-del-comensal) (1)
- [QR de la mesa](#qr-de-la-mesa) (1)
- [Pedidos, seguimiento y cuenta](#pedidos-seguimiento-y-cuenta) (6)
- [Plano del salón](#plano-del-salón) (1)
- [Estados y tipos de servicio](#estados-y-tipos-de-servicio) (9)
- [Atenciones (mesas y pedidos)](#atenciones-mesas-y-pedidos) (12)
- [Platos (cocina)](#platos-cocina) (5)

### Historial del comensal

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /api/v1/customer/me/attentions`](#get-apiv1customermeattentions) | Mis visitas | Sesión |

#### `GET` /api/v1/customer/me/attentions

Mis visitas.

Atenciones en las que participó el comensal con sesión (las de invitado no se ligan a la cuenta), de la más reciente a la más antigua, con la sede, los productos cobrables, el total y el saldo.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [AttentionVisitResponseDto](#attentionvisitresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

### QR de la mesa

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /api/v1/tables/qr/{token}`](#get-apiv1tablesqrtoken) | Resuelve el QR: local, mesa y atención activa (si hay) | Público |

#### `GET` /api/v1/tables/qr/{token}

Resuelve el QR: local, mesa y atención activa (si hay).

QR desconocido o revocado → 404 QR_INVALID. Sede inactiva → 404. Mesa inactiva o en mantenimiento → 422. La mesa se ocupa recién con el primer pedido para consumir en el local (POST /api/v1/attentions).

> **Acceso** · Público.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `token` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [TableQrResolveResponseDto](#tableqrresolveresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

### Pedidos, seguimiento y cuenta

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /api/v1/attentions`](#post-apiv1attentions) | Primera orden del comensal | Público · sesión opcional |
| [`POST /api/v1/attentions/{id}/orders`](#post-apiv1attentionsidorders) | Enviar otra orden | Participante |
| [`DELETE /api/v1/attentions/{id}/items/{itemId}`](#delete-apiv1attentionsiditemsitemid) | Cancelar un plato propio que aún no se prepara | Participante |
| [`GET /api/v1/attentions/{id}`](#get-apiv1attentionsid) | Atención con sus órdenes y el estado de cada plato | Participante |
| [`GET /api/v1/attentions/{id}/bill`](#get-apiv1attentionsidbill) | Cuenta: ítems cobrables, total, pagado y saldo | Participante |
| [`POST /api/v1/attentions/{id}/request-bill`](#post-apiv1attentionsidrequest-bill) | Pedir la cuenta | Participante |

#### `POST` /api/v1/attentions

Primera orden del comensal.

En mesa (DINE_IN) se une a la atención activa de la mesa o la abre. Un invitado nuevo recibe guestToken en la respuesta.

> **Acceso** · Público con sesión opcional. Acepta Bearer o `X-Guest-Token`. Un invitado nuevo puede enviar el primer pedido sin credenciales.

##### Solicitud

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

**Cuerpo · JSON** ([StartCustomerAttentionDto](#startcustomerattentiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |
| `serviceTypeId` | string | Opcional | Tipo de servicio de la sede (GET /service-types). Alternativa a fulfillmentMode. |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | Opcional | Usa el primer tipo de servicio activo de la sede con esta modalidad. |
| `qrToken` | string | Opcional | Token del QR de la mesa. Requerido si el tipo de servicio exige mesa. |
| `restaurantId` | string | Opcional | Requerido sin mesa ni serviceTypeId. |
| `displayName` | string | Opcional | Cómo verán al comensal en la mesa. Ej.: `"Ana"` |
| `fulfillment` | [FulfillmentDto](#fulfillmentdto) | Opcional | Requerido en PICKUP / DELIVERY. |

##### Respuesta

**HTTP `201`** · `data` contiene [AttentionDetailResponseDto](#attentiondetailresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/attentions/{id}/orders

Enviar otra orden.

Idempotente por requestId; si la cuenta estaba pedida vuelve a OPEN.

> **Acceso** · Requiere ser participante de la atención. Envía Bearer o `X-Guest-Token`. Sin una identidad participante, responde `403 ATTENTION_ACCESS_DENIED`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

**Cuerpo · JSON** ([SubmitOrderDto](#submitorderdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |

##### Respuesta

**HTTP `201`** · `data` contiene [OrderResponseDto](#orderresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

#### `DELETE` /api/v1/attentions/{id}/items/{itemId}

Cancelar un plato propio que aún no se prepara.

> **Acceso** · Requiere ser participante de la atención. Envía Bearer o `X-Guest-Token`. Sin una identidad participante, responde `403 ATTENTION_ACCESS_DENIED`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `itemId` | string (uuid) | **Sí** |  |

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

Sin cuerpo.

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

#### `GET` /api/v1/attentions/{id}

Atención con sus órdenes y el estado de cada plato.

> **Acceso** · Requiere ser participante de la atención. Envía Bearer o `X-Guest-Token`. Sin una identidad participante, responde `403 ATTENTION_ACCESS_DENIED`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionDetailResponseDto](#attentiondetailresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

#### `GET` /api/v1/attentions/{id}/bill

Cuenta: ítems cobrables, total, pagado y saldo.

> **Acceso** · Requiere ser participante de la atención. Envía Bearer o `X-Guest-Token`. Sin una identidad participante, responde `403 ATTENTION_ACCESS_DENIED`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionBillResponseDto](#attentionbillresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

#### `POST` /api/v1/attentions/{id}/request-bill

Pedir la cuenta.

> **Acceso** · Requiere ser participante de la atención. Envía Bearer o `X-Guest-Token`. Sin una identidad participante, responde `403 ATTENTION_ACCESS_DENIED`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Encabezados**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `X-Guest-Token` | string | Opcional | UUID del invitado. |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionResponseDto](#attentionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `404`: El recurso no existe

### Plano del salón

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /floor-plan`](#get-floor-plan) | Plano de la sala: pisos, mesas con su ocupación y KPIs | Membresía |

#### `GET` /floor-plan

Plano de la sala: pisos, mesas con su ocupación y KPIs.

Cada mesa trae su atención activa (total, pagado y saldo). Pensado para consultarse seguido: solo lee atenciones activas.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [FloorPlanResponseDto](#floorplanresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Restaurante no encontrado

### Estados y tipos de servicio

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /attention-statuses`](#get-attention-statuses) | Estados comerciales de atención de una sede (activos e inactivos) | Membresía |
| [`POST /attention-statuses`](#post-attention-statuses) | Crear un estado de atención propio de la sede | Rol con `settings.manage` |
| [`PATCH /attention-statuses/{id}`](#patch-attention-statusesid) | Renombrar, ordenar, marcar inicial o desactivar un estado de atención | Rol con `settings.manage` |
| [`GET /order-statuses`](#get-order-statuses) | Estados operativos de órdenes y platos de una sede | Membresía |
| [`POST /order-statuses`](#post-order-statuses) | Crear un estado operativo propio de la sede (p. ej. "En horno") | Rol con `settings.manage` |
| [`PATCH /order-statuses/{id}`](#patch-order-statusesid) | Renombrar, ordenar, marcar inicial o desactivar un estado operativo | Rol con `settings.manage` |
| [`GET /service-types`](#get-service-types) | Tipos de servicio de una sede (activos e inactivos) | Membresía |
| [`POST /service-types`](#post-service-types) | Crear un tipo de servicio de la sede | Rol con `settings.manage` |
| [`PATCH /service-types/{id}`](#patch-service-typesid) | Configurar, ordenar o retirar un tipo de servicio | Rol con `settings.manage` |

#### `GET` /attention-statuses

Estados comerciales de atención de una sede (activos e inactivos).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /attention-statuses

Crear un estado de atención propio de la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateAttentionStatusDto](#createattentionstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `restaurantId` | string | **Sí** | Sede dueña del estado. |
| `code` | string | **Sí** | Ej.: `"ESPERANDO_PAGO"` |
| `name` | string | **Sí** | Ej.: `"Esperando pago"` |
| `sortOrder` | number | **Sí** | Ej.: `25` |
| `canonicalState` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** | Lo que el backend hace con este estado; no se puede cambiar. |

##### Respuesta

**HTTP `201`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `PATCH` /attention-statuses/{id}

Renombrar, ordenar, marcar inicial o desactivar un estado de atención.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateWorkflowStatusDto](#updateworkflowstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `code` | string | Opcional | Único por sede. Ej.: `"EN_HORNO"` |
| `name` | string | Opcional | Ej.: `"En horno"` |
| `sortOrder` | number | Opcional | Ej.: `35` |
| `isActive` | boolean | Opcional | false lo desactiva (los registros que lo usan lo conservan). No aplica al estado inicial ni al último activo de su estado canónico. |

##### Respuesta

**HTTP `200`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Estado no encontrado

#### `GET` /order-statuses

Estados operativos de órdenes y platos de una sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /order-statuses

Crear un estado operativo propio de la sede (p. ej. "En horno").

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateOrderStatusDto](#createorderstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `restaurantId` | string | **Sí** | Sede dueña del estado. |
| `code` | string | **Sí** | Ej.: `"EN_HORNO"` |
| `name` | string | **Sí** | Ej.: `"En horno"` |
| `sortOrder` | number | **Sí** | Ej.: `35` |
| `canonicalState` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** | Lo que el backend hace con este estado; no se puede cambiar. |

##### Respuesta

**HTTP `201`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `PATCH` /order-statuses/{id}

Renombrar, ordenar, marcar inicial o desactivar un estado operativo.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateWorkflowStatusDto](#updateworkflowstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `code` | string | Opcional | Único por sede. Ej.: `"EN_HORNO"` |
| `name` | string | Opcional | Ej.: `"En horno"` |
| `sortOrder` | number | Opcional | Ej.: `35` |
| `isActive` | boolean | Opcional | false lo desactiva (los registros que lo usan lo conservan). No aplica al estado inicial ni al último activo de su estado canónico. |

##### Respuesta

**HTTP `200`** · `data` contiene [WorkflowStatusResponseDto](#workflowstatusresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Estado no encontrado

#### `GET` /service-types

Tipos de servicio de una sede (activos e inactivos).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ServiceTypeResponseDto](#servicetyperesponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /service-types

Crear un tipo de servicio de la sede.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateServiceTypeDto](#createservicetypedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requiresTable` | boolean | Opcional | Solo DINE_IN. |
| `requiresCustomerAddress` | boolean | Opcional | Solo DELIVERY. |
| `minimumOrderAmount` | number | Opcional | Ej.: `30` |
| `deliveryFee` | number | Opcional | Ej.: `7.5` |
| `restaurantId` | string | **Sí** | Sede que ofrece el tipo de servicio. |
| `code` | string | **Sí** | Ej.: `"DELIVERY_PROPIO"` |
| `name` | string | **Sí** | Ej.: `"Delivery propio"` |
| `sortOrder` | number | **Sí** | Ej.: `30` |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** | Reglas que aplica el backend; no se puede cambiar. |

##### Respuesta

**HTTP `201`** · `data` contiene [ServiceTypeResponseDto](#servicetyperesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `PATCH` /service-types/{id}

Configurar, ordenar o retirar un tipo de servicio.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `settings.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateServiceTypeDto](#updateservicetypedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requiresTable` | boolean | Opcional | Solo DINE_IN. |
| `requiresCustomerAddress` | boolean | Opcional | Solo DELIVERY. |
| `minimumOrderAmount` | number | Opcional | Ej.: `30` |
| `deliveryFee` | number | Opcional | Ej.: `7.5` |
| `code` | string | Opcional | Único por sede. Ej.: `"DELIVERY_PROPIO"` |
| `name` | string | Opcional | Ej.: `"Delivery propio"` |
| `sortOrder` | number | Opcional | Ej.: `30` |
| `isActive` | boolean | Opcional | false lo retira; las atenciones que lo usaron lo conservan. |

##### Respuesta

**HTTP `200`** · `data` contiene [ServiceTypeResponseDto](#servicetyperesponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Tipo de servicio no encontrado

### Atenciones (mesas y pedidos)

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /attentions`](#get-attentions) | Atenciones de la sede con sus platos (tablero, cocina, historial) | Membresía |
| [`POST /attentions`](#post-attentions) | Abrir una atención (mesa, recojo o delivery) | Rol con `attentions.manage` |
| [`GET /attentions/{id}`](#get-attentionsid) | Detalle: participantes, órdenes y estado de cada plato | Membresía |
| [`POST /attentions/{id}/orders`](#post-attentionsidorders) | Registrar una orden tomada por el mozo | Rol con `attentions.manage` |
| [`GET /attentions/{id}/timeline`](#get-attentionsidtimeline) | Historial de la atención y de sus platos, del más antiguo al más reciente | Membresía |
| [`GET /attentions/{id}/bill`](#get-attentionsidbill) | Cuenta: ítems cobrables, total, pagado y saldo | Membresía |
| [`POST /attentions/{id}/request-bill`](#post-attentionsidrequest-bill) | Marcar que se pidió la cuenta | Rol con `attentions.manage` |
| [`POST /attentions/{id}/close`](#post-attentionsidclose) | Cerrar la atención (solo con saldo cero) | Rol con `attentions.manage` |
| [`POST /attentions/{id}/cancel`](#post-attentionsidcancel) | Cancelar la atención (no permitido si tiene pagos) | Rol con `attentions.manage` |
| [`PATCH /attentions/{id}/fulfillment/status`](#patch-attentionsidfulfillmentstatus) | Avanzar el recojo/delivery por su flujo de estados | Rol con `attentions.manage` |
| [`POST /attentions/orders/{orderId}/confirm`](#post-attentionsordersorderidconfirm) | Confirmar una orden recibida | Rol con `attentions.manage` |
| [`POST /attentions/orders/{orderId}/cancel`](#post-attentionsordersorderidcancel) | Cancelar una orden completa | Rol con `attentions.manage` |

#### `GET` /attentions

Atenciones de la sede con sus platos (tablero, cocina, historial).

De la más reciente a la más antigua. active=true: solo OPEN / BILL_REQUESTED (tablero en vivo). from / to: fecha comercial de apertura en la zona horaria de la sede (historial).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | Opcional |  |
| `active` | boolean | Opcional |  |
| `from` | string | Opcional | Ej.: `"2026-11-01"` |
| `to` | string | Opcional | Ej.: `"2026-11-08"` |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [AttentionWithItemsResponseDto](#attentionwithitemsresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /attentions

Abrir una atención (mesa, recojo o delivery).

Una mesa solo puede tener una atención activa (OPEN o BILL_REQUESTED).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `diningTableId` en cuerpo (ID del recurso).
> 2. `serviceTypeId` en cuerpo (ID del recurso).
> 3. `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([OpenAttentionDto](#openattentiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `serviceTypeId` | string | Opcional | Tipo de servicio de la sede (GET /service-types). Alternativa a fulfillmentMode. |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | Opcional | Usa el primer tipo de servicio activo de la sede con esta modalidad. |
| `diningTableId` | string | Opcional | Requerido si el tipo de servicio exige mesa. |
| `restaurantId` | string | Opcional | Requerido sin mesa ni serviceTypeId. |
| `customerUserId` | string | Opcional | Comensal registrado titular de la cuenta. |
| `fulfillment` | [FulfillmentDto](#fulfillmentdto) | Opcional | Requerido en PICKUP / DELIVERY. |

##### Respuesta

**HTTP `201`** · `data` contiene [AttentionResponseDto](#attentionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /attentions/{id}

Detalle: participantes, órdenes y estado de cada plato.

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

**HTTP `200`** · `data` contiene [AttentionDetailResponseDto](#attentiondetailresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Atención no encontrada

#### `POST` /attentions/{id}/orders

Registrar una orden tomada por el mozo.

Nace confirmada (CONFIRMED): el mozo ya la revisó, así que no pasa por la confirmación de las órdenes del comensal; sus platos quedan en SUBMITTED esperando a cocina. Queda a nombre del usuario de la sesión salvo submittedByUserId. Idempotente por requestId; si la cuenta estaba pedida vuelve a OPEN.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([WaiterOrderDto](#waiterorderdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |
| `submittedByUserId` | string | Opcional | Mozo que registra la orden. |

##### Respuesta

**HTTP `201`** · `data` contiene [OrderResponseDto](#orderresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /attentions/{id}/timeline

Historial de la atención y de sus platos, del más antiguo al más reciente.

Apertura, órdenes enviadas y confirmadas, cada cambio de estado de cada plato (con quién y por qué), pedido de cuenta, cierre o cancelación. Solo se conoce el último pedido de cuenta.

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

**HTTP `200`** · `data` contiene [TimelineEventResponseDto](#timelineeventresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Atención no encontrada

#### `GET` /attentions/{id}/bill

Cuenta: ítems cobrables, total, pagado y saldo.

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

**HTTP `200`** · `data` contiene [AttentionBillResponseDto](#attentionbillresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /attentions/{id}/request-bill

Marcar que se pidió la cuenta.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionResponseDto](#attentionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /attentions/{id}/close

Cerrar la atención (solo con saldo cero).

Si ya estaba cerrada la devuelve tal cual (200, sin cambios). Una cancelada no se cierra (422).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionResponseDto](#attentionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /attentions/{id}/cancel

Cancelar la atención (no permitido si tiene pagos).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([CancelAttentionDto](#cancelattentiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `reason` | string | **Sí** | Ej.: `"El cliente se retiró"` |

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionResponseDto](#attentionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PATCH` /attentions/{id}/fulfillment/status

Avanzar el recojo/delivery por su flujo de estados.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ChangeFulfillmentStatusDto](#changefulfillmentstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `status` | `PENDING` \| `CONFIRMED` \| `PREPARING` \| `READY` \| `OUT_FOR_DELIVERY` \| `COMPLETED` \| `CANCELLED` | **Sí** | PENDING→CONFIRMED→PREPARING→READY→(PICKUP: COMPLETED \| DELIVERY: OUT_FOR_DELIVERY→COMPLETED); CANCELLED desde cualquier estado no final. |
| `estimatedReadyAt` | string (fecha-hora ISO) | Opcional | Hora estimada de listo (útil al confirmar) |

##### Respuesta

**HTTP `200`** · `data` contiene [FulfillmentResponseDto](#fulfillmentresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /attentions/orders/{orderId}/confirm

Confirmar una orden recibida.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `orderId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `orderId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [OrderResponseDto](#orderresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /attentions/orders/{orderId}/cancel

Cancelar una orden completa.

Solo si ningún producto se sirvió. Cancela sus productos pendientes; la atención y sus otras órdenes no cambian.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `attentions.manage`.
>
> **Alcance** · `orderId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `orderId` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([CancelOrderDto](#cancelorderdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `reason` | string | **Sí** | Ej.: `"La mesa cambió de pedido"` |

##### Respuesta

**HTTP `200`** · `data` contiene [OrderResponseDto](#orderresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Platos (cocina)

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /order-items`](#get-order-items) | Platos de un restaurante (tablero de cocina) | Membresía |
| [`GET /order-items/{id}`](#get-order-itemsid) | Obtener un plato | Membresía |
| [`POST /order-items/status`](#post-order-itemsstatus) | Cambiar el estado de varios platos a la vez | Rol con `kitchen.manage` |
| [`PATCH /order-items/{id}/status`](#patch-order-itemsidstatus) | Cambiar el estado de un plato | Rol con `kitchen.manage` |
| [`GET /order-items/{id}/history`](#get-order-itemsidhistory) | Historial de estados del plato | Membresía |

#### `GET` /order-items

Platos de un restaurante (tablero de cocina).

Por defecto solo platos de atenciones activas (OPEN / BILL_REQUESTED). includeClosed=true incluye también las cerradas y canceladas.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `status` | string[] | Opcional | Uno o varios estados canónicos separados por coma, ej. SUBMITTED,IN_PREPARATION. |
| `includeClosed` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [OrderItemResponseDto](#orderitemresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /order-items/{id}

Obtener un plato.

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

**HTTP `200`** · `data` contiene [OrderItemResponseDto](#orderitemresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Plato no encontrado

#### `POST` /order-items/status

Cambiar el estado de varios platos a la vez.

"Confirmar todo" / "Marcar listos". Cada plato cambia por separado con las mismas reglas que PATCH :id/status: uno que no puede cambiar (transición no permitida, versión distinta, de otra sede) va a failed con su errorCode y los demás siguen. Queda a nombre del usuario de la sesión.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `kitchen.manage`.
>
> **Alcance** · `restaurantId` en cuerpo (sede).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([BulkChangeOrderItemStatusDto](#bulkchangeorderitemstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Sede de todos los platos. |
| `items` | [BulkStatusItemDto](#bulkstatusitemdto)[] | **Sí** |  |
| `statusId` | string | Opcional | Estado de la sede. Alternativa a status. |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | Opcional |  |
| `reason` | string | Opcional | Obligatorio para REJECTED. |

##### Respuesta

**HTTP `200`** · `data` contiene [BulkStatusChangeResponseDto](#bulkstatuschangeresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `PATCH` /order-items/{id}/status

Cambiar el estado de un plato.

Destino por statusId (estado de la sede) o status (estado canónico). Flujo canónico: SUBMITTED→IN_PREPARATION/REJECTED/CANCELLED, IN_PREPARATION→READY/CANCELLED, READY→SERVED/CANCELLED; dentro de un estado no final se puede pasar entre los estados propios de la sede. Cada cambio queda en el historial.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `kitchen.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ChangeOrderItemStatusDto](#changeorderitemstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `statusId` | string | Opcional | Estado de la sede (GET /order-statuses). Alternativa a status. |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | Opcional | Usa el primer estado activo de la sede con este estado canónico. |
| `version` | number | Opcional | Versión leída del ítem. Si otro empleado lo cambió antes, responde 409 en lugar de sobrescribir. |
| `reason` | string | Opcional | Obligatorio para REJECTED. |
| `changedByUserId` | string | Opcional | Quién hizo el cambio, para el historial. |

##### Respuesta

**HTTP `200`** · `data` contiene [OrderItemResponseDto](#orderitemresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe
- `409`: Transición no permitida o el plato fue modificado por otro empleado

#### `GET` /order-items/{id}/history

Historial de estados del plato.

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

**HTTP `200`** · `data` contiene [OrderItemHistoryResponseDto](#orderitemhistoryresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `ACTIVE_ATTENTION_ALREADY_EXISTS` | 409 | La mesa "…" ya tiene una atención activa |
| `ATTENTION_ACCESS_DENIED` | 403 | No eres participante de esta atención |
| `ATTENTION_HAS_PAYMENTS` | 422 | La atención tiene pagos; primero deben reembolsarse para cancelarla |
| `ATTENTION_NOT_ACTIVE` | 422 | La atención está en estado …; ya no admite cambios |
| `ATTENTION_NOT_FOUND` | 404 | No existe la atención con id "…" |
| `DINING_TABLE_REFERENCE_NOT_FOUND` | 404 | No existe la mesa con id "…" |
| `DUPLICATE_ORDER_REQUEST` | 409 | Ya se envió una orden con el requestId "…" |
| `DUPLICATE_SERVICE_TYPE_CODE` | 409 | La sede ya tiene un tipo de servicio con el código "…" |
| `DUPLICATE_WORKFLOW_STATUS_CODE` | 409 | La sede ya tiene un estado con el código "…" |
| `EMPTY_ORDER` | 400 | La orden debe tener al menos un producto |
| `FULFILLMENT_NOT_FOUND` | 404 | La atención "…" no tiene datos de recojo/delivery |
| `INVALID_FULFILLMENT_TRANSITION` | 409 | Un … no puede pasar de "…" a "…" |
| `INVALID_ORDER_ITEM_TRANSITION` | 409 | Un plato no puede pasar de "…" a "…" |
| `INVALID_SERVICE_SETUP` | 400 | No existe un estado activo con id "…" en esta sede |
| `ITEM_ALREADY_IN_PREPARATION` | 422 | El plato ya está en preparación y no se puede cancelar |
| `ORDER_ALREADY_FINISHED` | 422 | (mensaje con datos del caso) |
| `ORDER_ITEM_HAS_PAYMENTS` | 422 | El producto ya tiene pagos asignados y no se puede cancelar ni rechazar |
| `ORDER_ITEM_NOT_FOUND` | 404 | No existe el plato con id "…" |
| `ORDER_NOT_FOUND` | 404 | No existe la orden con id "…" |
| `ORDER_NOT_SUBMITTED` | 422 | Solo se pueden confirmar órdenes en estado SUBMITTED |
| `OUTSTANDING_BALANCE` | 422 | La atención todavía tiene un saldo pendiente de … |
| `PRODUCT_NOT_ORDERABLE` | 422 | El producto "…" no se puede pedir: … |
| `QR_INVALID` | 404 | El QR no es válido o fue revocado |
| `REJECTION_REASON_REQUIRED` | 400 | Se requiere un motivo para rechazar un plato |
| `REQUIRED_WORKFLOW_STATUS` | 422 | No existe el tipo de servicio "…" en esta sede |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante con id "…" |
| `SERVICE_MODE_DISABLED` | 422 | La sede no acepta pedidos … |
| `STALE_ORDER_ITEM_VERSION` | 409 | El plato "…" fue modificado por otra persona; vuelve a cargarlo e inténtalo de nuevo |
| `STATUS_NOT_CONFIGURED` | 422 | La sede no tiene un estado activo … (…) |
| `TABLE_HAS_ACTIVE_ATTENTION` | 422 | La mesa tiene una atención activa: ciérrala o cancélala antes de retirarla |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### AttentionBillResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string | **Sí** |  |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** |  |
| `items` | [BillItemResponseDto](#billitemresponsedto)[] | **Sí** | Solo ítems cobrables (sin rechazados ni cancelados), con lo pagado de cada uno. |
| `subtotal` | number | **Sí** |  |
| `deliveryFee` | number | **Sí** |  |
| `total` | number | **Sí** |  |
| `paid` | number | **Sí** | Pagos confirmados menos reembolsos. |
| `balance` | number | **Sí** |  |
| `payments` | [BillPaymentResponseDto](#billpaymentresponsedto)[] | **Sí** | Todos los pagos de la atención (cualquier estado), del más antiguo al más reciente. |

### AttentionDetailResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `diningTableId` | string \| null | Opcional |  |
| `customerUserId` | string \| null | Opcional |  |
| `attentionNumber` | string | **Sí** | Ej.: `"A-7KX2QF"` |
| `serviceTypeId` | string | **Sí** |  |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** | Estado de la sede (nombre y color en GET /attention-statuses) |
| `billRequestedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `openedAt` | string (fecha-hora ISO) | **Sí** |  |
| `closedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancelledAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancellationReason` | string \| null | Opcional |  |
| `version` | number | **Sí** |  |
| `participants` | [ParticipantResponseDto](#participantresponsedto)[] | **Sí** |  |
| `orders` | [OrderResponseDto](#orderresponsedto)[] | **Sí** | Rondas con sus platos y el estado de cada uno. |
| `fulfillment` | [FulfillmentResponseDto](#fulfillmentresponsedto) \| null | Opcional |  |
| `guestToken` | string | Opcional | Solo al registrar a un invitado: guárdalo y envíalo como X-Guest-Token. |

### AttentionResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `diningTableId` | string \| null | Opcional |  |
| `customerUserId` | string \| null | Opcional |  |
| `attentionNumber` | string | **Sí** | Ej.: `"A-7KX2QF"` |
| `serviceTypeId` | string | **Sí** |  |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** | Estado de la sede (nombre y color en GET /attention-statuses) |
| `billRequestedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `openedAt` | string (fecha-hora ISO) | **Sí** |  |
| `closedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancelledAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancellationReason` | string \| null | Opcional |  |
| `version` | number | **Sí** |  |

### AttentionVisitResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attention` | [AttentionResponseDto](#attentionresponsedto) | **Sí** |  |
| `restaurant` | [VisitRestaurantDto](#visitrestaurantdto) \| null | Opcional |  |
| `items` | [OrderItemResponseDto](#orderitemresponsedto)[] | **Sí** | Productos cobrables de la visita. |
| `total` | number | **Sí** |  |
| `paid` | number | **Sí** |  |
| `balance` | number | **Sí** |  |

### AttentionWithItemsResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `diningTableId` | string \| null | Opcional |  |
| `customerUserId` | string \| null | Opcional |  |
| `attentionNumber` | string | **Sí** | Ej.: `"A-7KX2QF"` |
| `serviceTypeId` | string | **Sí** |  |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** | Estado de la sede (nombre y color en GET /attention-statuses) |
| `billRequestedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `openedAt` | string (fecha-hora ISO) | **Sí** |  |
| `closedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancelledAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `cancellationReason` | string \| null | Opcional |  |
| `version` | number | **Sí** |  |
| `items` | [OrderItemResponseDto](#orderitemresponsedto)[] | **Sí** | Todos los platos de la atención, del más antiguo al más reciente. |

### BillItemResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `orderId` | string | **Sí** |  |
| `productId` | string | **Sí** |  |
| `requestedByParticipantId` | string \| null | Opcional |  |
| `productName` | string | **Sí** | Nombre del producto al momento del pedido. |
| `unitPrice` | number | **Sí** | Precio al momento del pedido. |
| `quantity` | number | **Sí** |  |
| `subtotal` | number | **Sí** |  |
| `customerNote` | string \| null | Opcional |  |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** | Estado de la sede (nombre y color en GET /order-statuses) |
| `rejectionReason` | string \| null | Opcional |  |
| `version` | number | **Sí** | Enviar en el cambio de estado (concurrencia optimista) |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
| `paid` | number | **Sí** | Cubierto por pagos confirmados. |
| `balance` | number | **Sí** | Pendiente de este producto (subtotal - pagado) |

### BillPaymentResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `paymentMethod` | string | **Sí** | Ej.: `"CASH"` |
| `amount` | number | **Sí** |  |
| `status` | string | **Sí** | Estado del pago (PENDING, PAID, FAILED...) Ej.: `"PAID"` |
| `paidAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |

### BulkChangeOrderItemStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** | Sede de todos los platos. |
| `items` | [BulkStatusItemDto](#bulkstatusitemdto)[] | **Sí** |  |
| `statusId` | string | Opcional | Estado de la sede. Alternativa a status. |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | Opcional |  |
| `reason` | string | Opcional | Obligatorio para REJECTED. |

### BulkStatusChangeResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `updated` | [OrderItemResponseDto](#orderitemresponsedto)[] | **Sí** |  |
| `failed` | [BulkStatusFailureDto](#bulkstatusfailuredto)[] | **Sí** |  |

### BulkStatusFailureDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `errorCode` | string | **Sí** | Ej.: `"STALE_ORDER_ITEM_VERSION"` |
| `message` | string | **Sí** |  |

### BulkStatusItemDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `version` | number | Opcional | Versión leída del plato; si cambió, ese plato falla con 409 y los demás siguen. |

### CancelAttentionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `reason` | string | **Sí** | Ej.: `"El cliente se retiró"` |

### CancelOrderDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `reason` | string | **Sí** | Ej.: `"La mesa cambió de pedido"` |

### ChangeFulfillmentStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `status` | `PENDING` \| `CONFIRMED` \| `PREPARING` \| `READY` \| `OUT_FOR_DELIVERY` \| `COMPLETED` \| `CANCELLED` | **Sí** | PENDING→CONFIRMED→PREPARING→READY→(PICKUP: COMPLETED \| DELIVERY: OUT_FOR_DELIVERY→COMPLETED); CANCELLED desde cualquier estado no final. |
| `estimatedReadyAt` | string (fecha-hora ISO) | Opcional | Hora estimada de listo (útil al confirmar) |

### ChangeOrderItemStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `statusId` | string | Opcional | Estado de la sede (GET /order-statuses). Alternativa a status. |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | Opcional | Usa el primer estado activo de la sede con este estado canónico. |
| `version` | number | Opcional | Versión leída del ítem. Si otro empleado lo cambió antes, responde 409 en lugar de sobrescribir. |
| `reason` | string | Opcional | Obligatorio para REJECTED. |
| `changedByUserId` | string | Opcional | Quién hizo el cambio, para el historial. |

### CreateAttentionStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `restaurantId` | string | **Sí** | Sede dueña del estado. |
| `code` | string | **Sí** | Ej.: `"ESPERANDO_PAGO"` |
| `name` | string | **Sí** | Ej.: `"Esperando pago"` |
| `sortOrder` | number | **Sí** | Ej.: `25` |
| `canonicalState` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** | Lo que el backend hace con este estado; no se puede cambiar. |

### CreateOrderStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `restaurantId` | string | **Sí** | Sede dueña del estado. |
| `code` | string | **Sí** | Ej.: `"EN_HORNO"` |
| `name` | string | **Sí** | Ej.: `"En horno"` |
| `sortOrder` | number | **Sí** | Ej.: `35` |
| `canonicalState` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** | Lo que el backend hace con este estado; no se puede cambiar. |

### CreateServiceTypeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requiresTable` | boolean | Opcional | Solo DINE_IN. |
| `requiresCustomerAddress` | boolean | Opcional | Solo DELIVERY. |
| `minimumOrderAmount` | number | Opcional | Ej.: `30` |
| `deliveryFee` | number | Opcional | Ej.: `7.5` |
| `restaurantId` | string | **Sí** | Sede que ofrece el tipo de servicio. |
| `code` | string | **Sí** | Ej.: `"DELIVERY_PROPIO"` |
| `name` | string | **Sí** | Ej.: `"Delivery propio"` |
| `sortOrder` | number | **Sí** | Ej.: `30` |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** | Reglas que aplica el backend; no se puede cambiar. |

### FloorPlanFloorDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Terraza"` |
| `sortOrder` | number | **Sí** |  |
| `isActive` | boolean | **Sí** |  |

### FloorPlanKpisDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `tables` | number | **Sí** | Mesas operativas. |
| `availableTables` | number | **Sí** |  |
| `occupiedTables` | number | **Sí** |  |
| `occupiedCapacity` | number | **Sí** | Suma de la capacidad de las mesas ocupadas. |
| `activeAttentions` | number | **Sí** | Atenciones activas, incluidas recojo y delivery. |
| `billRequested` | number | **Sí** |  |
| `balance` | number | **Sí** | Saldo por cobrar de las atenciones activas. |

### FloorPlanResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |
| `floors` | [FloorPlanFloorDto](#floorplanfloordto)[] | **Sí** |  |
| `tables` | [FloorPlanTableDto](#floorplantabledto)[] | **Sí** |  |
| `kpis` | [FloorPlanKpisDto](#floorplankpisdto) | **Sí** |  |

### FloorPlanTableDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `floorId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"M-01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number \| null | Opcional |  |
| `operationalStatus` | string | **Sí** | Ej.: `"ACTIVE"` |
| `serviceStatus` | string | **Sí** | Ej.: `"AVAILABLE"` |
| `qr` | [TableQrStateDto](#tableqrstatedto) | **Sí** |  |
| `positionX` | number \| null | Opcional |  |
| `positionY` | number \| null | Opcional |  |
| `occupancy` | `AVAILABLE` \| `OCCUPIED` \| `BILL_REQUESTED` \| `UNAVAILABLE` | **Sí** | Ocupada = tiene una atención activa; no se guarda en la mesa. |
| `activeAttention` | [TableAttentionDto](#tableattentiondto) \| null | Opcional |  |

### FulfillmentDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `customerName` | string | **Sí** | Ej.: `"Ana Torres"` |
| `customerPhone` | string | **Sí** | Ej.: `"+51 999 999 999"` |
| `scheduledAt` | string (fecha-hora ISO) | Opcional | Hora programada de recojo/entrega. |
| `deliveryAddress` | string | Opcional | Requerido en DELIVERY. Ej.: `"Av. Larco 123, Miraflores"` |
| `deliveryReference` | string | Opcional | Ej.: `"Puerta verde, 3er piso"` |
| `latitude` | number | Opcional |  |
| `longitude` | number | Opcional |  |
| `eatAtRestaurant` | boolean | Opcional | PICKUP: comerá en el local. |

### FulfillmentResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `type` | `PICKUP` \| `DELIVERY` | **Sí** |  |
| `status` | `PENDING` \| `CONFIRMED` \| `PREPARING` \| `READY` \| `OUT_FOR_DELIVERY` \| `COMPLETED` \| `CANCELLED` | **Sí** |  |
| `customerName` | string | **Sí** |  |
| `customerPhone` | string | **Sí** |  |
| `scheduledAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `deliveryAddress` | string \| null | Opcional |  |
| `deliveryReference` | string \| null | Opcional |  |
| `deliveryFee` | number | **Sí** |  |
| `estimatedReadyAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `deliveredAt` | string (fecha-hora ISO) \| null | Opcional |  |

### OpenAttentionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `serviceTypeId` | string | Opcional | Tipo de servicio de la sede (GET /service-types). Alternativa a fulfillmentMode. |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | Opcional | Usa el primer tipo de servicio activo de la sede con esta modalidad. |
| `diningTableId` | string | Opcional | Requerido si el tipo de servicio exige mesa. |
| `restaurantId` | string | Opcional | Requerido sin mesa ni serviceTypeId. |
| `customerUserId` | string | Opcional | Comensal registrado titular de la cuenta. |
| `fulfillment` | [FulfillmentDto](#fulfillmentdto) | Opcional | Requerido en PICKUP / DELIVERY. |

### OrderItemHistoryResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `previousStatus` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` \| null | Opcional |  |
| `previousStatusId` | string \| null | Opcional |  |
| `newStatus` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** |  |
| `newStatusId` | string | **Sí** |  |
| `changedByUserId` | string \| null | Opcional |  |
| `reason` | string \| null | Opcional |  |
| `changedAt` | string (fecha-hora ISO) | **Sí** |  |
| `versionBefore` | number \| null | Opcional |  |

### OrderItemResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `orderId` | string | **Sí** |  |
| `productId` | string | **Sí** |  |
| `requestedByParticipantId` | string \| null | Opcional |  |
| `productName` | string | **Sí** | Nombre del producto al momento del pedido. |
| `unitPrice` | number | **Sí** | Precio al momento del pedido. |
| `quantity` | number | **Sí** |  |
| `subtotal` | number | **Sí** |  |
| `customerNote` | string \| null | Opcional |  |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** | Estado de la sede (nombre y color en GET /order-statuses) |
| `rejectionReason` | string \| null | Opcional |  |
| `version` | number | **Sí** | Enviar en el cambio de estado (concurrencia optimista) |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### OrderLineDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `productId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `quantity` | number | **Sí** | (mín. 1) Ej.: `2` |
| `customerNote` | string | Opcional | Ej.: `"Sin cebolla"` |

### OrderResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `attentionId` | string | **Sí** |  |
| `requestId` | string | **Sí** |  |
| `source` | `CUSTOMER` \| `WAITER` | **Sí** |  |
| `submittedByUserId` | string \| null | Opcional |  |
| `submittedByParticipantId` | string \| null | Opcional |  |
| `status` | `SUBMITTED` \| `CONFIRMED` \| `IN_PREPARATION` \| `READY` \| `SERVED` \| `REJECTED` \| `CANCELLED` | **Sí** | Estado canónico. |
| `statusId` | string | **Sí** |  |
| `submittedAt` | string (fecha-hora ISO) | **Sí** |  |
| `confirmedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `items` | [OrderItemResponseDto](#orderitemresponsedto)[] | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### ParticipantResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `userId` | string \| null | Opcional |  |
| `displayName` | string \| null | Opcional |  |
| `joinedAt` | string (fecha-hora ISO) | **Sí** |  |

### ServiceTypeResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `code` | string | **Sí** |  |
| `name` | string | **Sí** |  |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | **Sí** |  |
| `requiresTable` | boolean | **Sí** |  |
| `requiresCustomerAddress` | boolean | **Sí** |  |
| `minimumOrderAmount` | number | **Sí** |  |
| `deliveryFee` | number | **Sí** |  |
| `sortOrder` | number | **Sí** |  |
| `isActive` | boolean | **Sí** |  |

### StartCustomerAttentionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |
| `serviceTypeId` | string | Opcional | Tipo de servicio de la sede (GET /service-types). Alternativa a fulfillmentMode. |
| `fulfillmentMode` | `DINE_IN` \| `PICKUP` \| `DELIVERY` | Opcional | Usa el primer tipo de servicio activo de la sede con esta modalidad. |
| `qrToken` | string | Opcional | Token del QR de la mesa. Requerido si el tipo de servicio exige mesa. |
| `restaurantId` | string | Opcional | Requerido sin mesa ni serviceTypeId. |
| `displayName` | string | Opcional | Cómo verán al comensal en la mesa. Ej.: `"Ana"` |
| `fulfillment` | [FulfillmentDto](#fulfillmentdto) | Opcional | Requerido en PICKUP / DELIVERY. |

### SubmitOrderDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |

### TableAttentionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `attentionNumber` | string | **Sí** | Ej.: `"A-0042"` |
| `status` | `OPEN` \| `BILL_REQUESTED` \| `CLOSED` \| `CANCELLED` | **Sí** |  |
| `statusId` | string | **Sí** |  |
| `openedAt` | string (fecha-hora ISO) | **Sí** |  |
| `billRequestedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `total` | number | **Sí** |  |
| `paid` | number | **Sí** |  |
| `balance` | number | **Sí** |  |

### TableQrResolveResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurant` | [TableQrRestaurantDto](#tableqrrestaurantdto) | **Sí** |  |
| `table` | [TableQrTableDto](#tableqrtabledto) | **Sí** |  |
| `activeAttention` | [AttentionResponseDto](#attentionresponsedto) \| null | Opcional |  |

### TableQrRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `slug` | string | **Sí** |  |
| `name` | string | **Sí** |  |

### TableQrStateDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `active` | boolean | **Sí** | Tiene un QR vigente. |

### TableQrTableDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"M01"` |
| `name` | string | **Sí** | Ej.: `"Mesa 1"` |
| `capacity` | number \| null | Opcional | Ej.: `4` |
| `floorId` | string | **Sí** |  |

### TimelineEventResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `type` | `ATTENTION_OPENED` \| `ORDER_SUBMITTED` \| `ORDER_CONFIRMED` \| `ITEM_STATUS_CHANGED` \| `BILL_REQUESTED` \| `ATTENTION_CLOSED` \| `ATTENTION_CANCELLED` | **Sí** |  |
| `at` | string (fecha-hora ISO) | **Sí** |  |
| `orderId` | string \| null | Opcional |  |
| `orderItemId` | string \| null | Opcional |  |
| `productName` | string \| null | Opcional | Ej.: `"Lomo saltado"` |
| `previousStatus` | string \| null | Opcional | Estado canónico anterior del plato. |
| `newStatus` | string \| null | Opcional | Estado canónico nuevo del plato. |
| `newStatusId` | string \| null | Opcional | Estado de la sede (nombre y color en GET /order-statuses) |
| `userId` | string \| null | Opcional | Quién envió la orden o cambió el plato. |
| `reason` | string \| null | Opcional |  |

### UpdateServiceTypeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requiresTable` | boolean | Opcional | Solo DINE_IN. |
| `requiresCustomerAddress` | boolean | Opcional | Solo DELIVERY. |
| `minimumOrderAmount` | number | Opcional | Ej.: `30` |
| `deliveryFee` | number | Opcional | Ej.: `7.5` |
| `code` | string | Opcional | Único por sede. Ej.: `"DELIVERY_PROPIO"` |
| `name` | string | Opcional | Ej.: `"Delivery propio"` |
| `sortOrder` | number | Opcional | Ej.: `30` |
| `isActive` | boolean | Opcional | false lo retira; las atenciones que lo usaron lo conservan. |

### UpdateWorkflowStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `color` | string \| null | Opcional | Ej.: `"#D97706"` |
| `isInitial` | boolean | Opcional | true lo vuelve el estado inicial (el anterior deja de serlo) |
| `code` | string | Opcional | Único por sede. Ej.: `"EN_HORNO"` |
| `name` | string | Opcional | Ej.: `"En horno"` |
| `sortOrder` | number | Opcional | Ej.: `35` |
| `isActive` | boolean | Opcional | false lo desactiva (los registros que lo usan lo conservan). No aplica al estado inicial ni al último activo de su estado canónico. |

### VisitRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** | Ej.: `"Sabores Miraflores"` |
| `slug` | string | **Sí** | Ej.: `"sabores-miraflores"` |

### WaiterOrderDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `requestId` | string | **Sí** | UUID generado por el cliente para esta orden. Reenviarlo no duplica productos. Ej.: `"0b6f8c1e-3c1a-4b8e-9d6a-2f1e7c9a5b10"` |
| `items` | [OrderLineDto](#orderlinedto)[] | **Sí** |  |
| `submittedByUserId` | string | Opcional | Mozo que registra la orden. |

### WorkflowStatusResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `code` | string | **Sí** |  |
| `name` | string | **Sí** |  |
| `canonicalState` | string | **Sí** | Estado canónico con el que opera el backend. |
| `color` | string \| null | Opcional |  |
| `sortOrder` | number | **Sí** |  |
| `isInitial` | boolean | **Sí** |  |
| `isFinal` | boolean | **Sí** |  |
| `isActive` | boolean | **Sí** |  |
