# Pagos

Permite al personal registrar cobros y consultar saldos. Incluye la administración de estados y eventos de proveedores para la plataforma.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**13 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Pagos](#pagos) (6)
- [Catálogos de pagos](#catálogos-de-pagos) (7)

### Pagos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /payments`](#get-payments) | Listar pagos de una atención o de una sede | Rol con `payments.read` |
| [`POST /payments`](#post-payments) | Registrar un pago (toda la cuenta, un monto libre o productos elegidos) | Rol con `payments.manage` |
| [`GET /payments/balance/{attentionId}`](#get-paymentsbalanceattentionid) | Saldo de una atención por producto | Rol con `payments.read` |
| [`GET /payments/{id}`](#get-paymentsid) | Obtener un pago con sus asignaciones | Rol con `payments.read` |
| [`POST /payments/{id}/cancel`](#post-paymentsidcancel) | Cancelar un intento de pago pendiente o en proceso | Rol con `payments.manage` |
| [`PATCH /payments/{id}/status`](#patch-paymentsidstatus) | Cambiar a mano el estado de un pago pendiente o en proceso | Rol con `payments.manage` |

#### `GET` /payments

Listar pagos de una atención o de una sede.

Del más reciente al más antiguo. from / to: fechas comerciales en la zona horaria de la sede; un pago confirmado cuenta el día en que se pagó y uno pendiente o fallido el día en que se registró.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.read`.
>
> **Alcance** · Envía al menos uno de estos identificadores. El servidor toma el primero presente en este orden.
>
> 1. `attentionId` en query (ID del recurso).
> 2. `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string | Opcional |  |
| `restaurantId` | string | Opcional |  |
| `status` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | Opcional |  |
| `from` | string | Opcional | Ej.: `"2026-11-01"` |
| `to` | string | Opcional | Ej.: `"2026-11-08"` |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [PaymentResponseDto](#paymentresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /payments

Registrar un pago (toda la cuenta, un monto libre o productos elegidos).

El servidor calcula o valida cada monto contra el saldo pendiente; nunca confía en montos del cliente. Sin `provider` el pago queda PAID. Idempotente por requestId: 201 la primera vez, 200 al repetirlo.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.manage`.
>
> **Alcance** · `attentionId` en cuerpo (ID del recurso).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RegisterPaymentDto](#registerpaymentdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string | **Sí** | Atención que se cobra (activa) |
| `requestId` | string | **Sí** | UUID generado por el cliente. Reenviarlo devuelve el mismo pago. |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | **Sí** |  |
| `allocationMode` | `ITEMS` \| `FULL` \| `AMOUNT` | **Sí** | FULL: todo el saldo. AMOUNT: un monto libre (se reparte automáticamente). ITEMS: productos y montos elegidos. |
| `amount` | number | Opcional | Solo para AMOUNT. Ej.: `45` |
| `allocations` | [RequestedAllocationDto](#requestedallocationdto)[] | Opcional | Solo para ITEMS. |
| `payerUserId` | string | Opcional | Usuario que paga, si tiene cuenta. |
| `payerName` | string | Opcional | Ej.: `"Ana"` |
| `externalReference` | string | Opcional | Referencia manual, p. ej. número de operación Yape. |
| `notes` | string | Opcional |  |
| `provider` | [ProviderDataDto](#providerdatadto) | Opcional | Solo si interviene una pasarela; sin esto el pago queda PAID. |

##### Respuesta

**HTTP `201`** · `data` contiene [PaymentResponseDto](#paymentresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /payments/balance/{attentionId}

Saldo de una atención por producto.

Total, pagado, reservado por pagos pendientes y pendiente de cada producto y del costo de envío.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.read`.
>
> **Alcance** · `attentionId` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [AttentionBalanceDto](#attentionbalancedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `GET` /payments/{id}

Obtener un pago con sus asignaciones.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.read`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [PaymentResponseDto](#paymentresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Pago no encontrado

#### `POST` /payments/{id}/cancel

Cancelar un intento de pago pendiente o en proceso.

Libera el saldo que reservaba. Un pago confirmado no se cancela.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [PaymentResponseDto](#paymentresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `PATCH` /payments/{id}/status

Cambiar a mano el estado de un pago pendiente o en proceso.

PENDING / PROCESSING → PROCESSING, PAID, FAILED o CANCELLED (p. ej. el voucher del POS salió aprobado o rechazado). Confirmar exige que la atención siga activa; el monto ya estaba reservado, así que nunca supera el saldo. Repetir el estado actual no cambia nada. Sin reembolsos por ahora (422).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `payments.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([ChangePaymentStatusDto](#changepaymentstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `status` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** | PROCESSING, PAID, FAILED o CANCELLED. Los reembolsos (PARTIALLY_REFUNDED / REFUNDED) aún no están habilitados (422) |

##### Respuesta

**HTTP `200`** · `data` contiene [PaymentResponseDto](#paymentresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Catálogos de pagos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /platform/payment-statuses`](#get-platformpayment-statuses) | Catálogo de estados internos de pago | Admin. de plataforma |
| [`PATCH /platform/payment-statuses/{code}`](#patch-platformpayment-statusescode) | Cambiar el nombre visible o la descripción de un estado | Admin. de plataforma |
| [`GET /platform/payment-provider-status-mappings`](#get-platformpayment-provider-status-mappings) | Mapeos de estados de pasarela a estados internos | Admin. de plataforma |
| [`POST /platform/payment-provider-status-mappings`](#post-platformpayment-provider-status-mappings) | Incorporar un estado externo de una pasarela | Admin. de plataforma |
| [`PATCH /platform/payment-provider-status-mappings/{id}`](#patch-platformpayment-provider-status-mappingsid) | Activar, desactivar o cambiar el estado interno de un mapeo | Admin. de plataforma |
| [`POST /platform/payment-providers/{providerCode}/events`](#post-platformpayment-providersprovidercodeevents) | Registrar un evento de una pasarela (idempotente por eventId) | Admin. de plataforma |
| [`GET /platform/payment-provider-events`](#get-platformpayment-provider-events) | Auditoría de eventos recibidos de pasarelas | Admin. de plataforma |

#### `GET` /platform/payment-statuses

Catálogo de estados internos de pago.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [PaymentStatusResponseDto](#paymentstatusresponsedto)[]

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR

#### `PATCH` /platform/payment-statuses/{code}

Cambiar el nombre visible o la descripción de un estado.

El código y el efecto contable no se pueden cambiar.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** |  |

**Cuerpo · JSON** ([RenamePaymentStatusDto](#renamepaymentstatusdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Pagado"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [PaymentStatusResponseDto](#paymentstatusresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: El recurso no existe

#### `GET` /platform/payment-provider-status-mappings

Mapeos de estados de pasarela a estados internos.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `providerCode` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ProviderStatusMappingResponseDto](#providerstatusmappingresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR

#### `POST` /platform/payment-provider-status-mappings

Incorporar un estado externo de una pasarela.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateProviderStatusMappingDto](#createproviderstatusmappingdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `providerCode` | string | **Sí** | Ej.: `"mercado_pago"` |
| `externalStatus` | string | **Sí** | Estado tal como lo envía la pasarela. Ej.: `"approved"` |
| `paymentStatus` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** |  |

##### Respuesta

**HTTP `201`** · `data` contiene [ProviderStatusMappingResponseDto](#providerstatusmappingresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR

#### `PATCH` /platform/payment-provider-status-mappings/{id}

Activar, desactivar o cambiar el estado interno de un mapeo.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateProviderStatusMappingDto](#updateproviderstatusmappingdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `paymentStatus` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | Opcional |  |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [ProviderStatusMappingResponseDto](#providerstatusmappingresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: El recurso no existe

#### `POST` /platform/payment-providers/{providerCode}/events

Registrar un evento de una pasarela (idempotente por eventId).

Traduce el estado externo con los mapeos activos y actualiza el pago. Un evento repetido no se vuelve a aplicar (200 con duplicate=true). Los webhooks públicos con firma de cada pasarela se agregarán al integrar un proveedor.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `providerCode` | string | **Sí** |  |

**Cuerpo · JSON** ([ProviderEventDto](#providereventdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `eventId` | string | **Sí** | Identificador único del evento en la pasarela. |
| `eventType` | string | **Sí** | Ej.: `"payment.updated"` |
| `providerPaymentId` | string | Opcional | Id del pago en la pasarela (identifica el pago a actualizar) |
| `externalStatus` | string | Opcional | Ej.: `"approved"` |
| `payload` | object | Opcional | Payload original (los datos de tarjeta se eliminan) |

##### Respuesta

**HTTP `201`** · `data` contiene [ProviderEventResponseDto](#providereventresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: El recurso no existe

#### `GET` /platform/payment-provider-events

Auditoría de eventos recibidos de pasarelas.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `providerCode` | string | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ProviderEventResponseDto](#providereventresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `ALLOCATION_EXCEEDS_ITEM_BALANCE` | 422 | No se puede asignar … a …: su saldo pendiente es … |
| `ALLOCATION_TARGET_NOT_IN_ATTENTION` | 400 | … no pertenece a esta atención o no se cobra |
| `ATTENTION_NOT_PAYABLE` | 422 | No se pueden registrar pagos en una atención en estado … |
| `ATTENTION_REFERENCE_NOT_FOUND` | 404 | No existe la atención con id "…" |
| `DUPLICATE_ALLOCATION_TARGET` | 400 | … aparece más de una vez en el pago |
| `DUPLICATE_PAYMENT_REQUEST` | 409 | Ya se registró un pago con el requestId "…" |
| `DUPLICATE_PROVIDER_PAYMENT` | 409 | Ya existe un pago de … con el identificador "…" |
| `DUPLICATE_PROVIDER_STATUS_MAPPING` | 409 | El estado "…" de … ya tiene un mapeo |
| `INVALID_PAYMENT_AMOUNT` | 400 | (mensaje con datos del caso) |
| `INVALID_PAYMENT_TRANSITION` | 409 | El pago no puede pasar de … a … |
| `NOTHING_TO_PAY` | 422 | La atención no tiene saldo pendiente |
| `PAYMENT_EXCEEDS_BALANCE` | 422 | El monto … supera el saldo pendiente de … |
| `PAYMENT_NOT_CANCELLABLE` | 422 | Solo se pueden cancelar pagos pendientes o en proceso (estado actual: …) |
| `PAYMENT_NOT_FOUND` | 404 | No existe el pago con id "…" |
| `PAYMENT_STATUS_NOT_FOUND` | 404 | No existe el estado de pago "…" |
| `PROVIDER_STATUS_MAPPING_NOT_FOUND` | 404 | No existe el mapeo de estado con id "…" |
| `REFUNDS_NOT_ENABLED` | 422 | Los reembolsos aún no están habilitados |
| `UNMAPPED_PROVIDER_STATUS` | 422 | El estado "…" de … no tiene un estado interno asociado |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### AllocationResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `concept` | `ORDER_ITEM` \| `DELIVERY_FEE` | **Sí** |  |
| `orderItemId` | string \| null | Opcional |  |
| `fulfillmentId` | string \| null | Opcional | Solo DELIVERY_FEE. |
| `amount` | number | **Sí** |  |

### AttentionBalanceDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string | **Sí** |  |
| `currencyCode` | string | **Sí** |  |
| `total` | number | **Sí** |  |
| `paid` | number | **Sí** |  |
| `reserved` | number | **Sí** |  |
| `balance` | number | **Sí** | Pendiente de pago (total - pagado - reservado) |
| `lines` | [ChargeLineBalanceDto](#chargelinebalancedto)[] | **Sí** |  |

### ChangePaymentStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `status` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** | PROCESSING, PAID, FAILED o CANCELLED. Los reembolsos (PARTIALLY_REFUNDED / REFUNDED) aún no están habilitados (422) |

### ChargeLineBalanceDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `concept` | `ORDER_ITEM` \| `DELIVERY_FEE` | **Sí** |  |
| `orderItemId` | string \| null | Opcional |  |
| `label` | string | **Sí** | Ej.: `"\"Lomo saltado\""` |
| `total` | number | **Sí** |  |
| `paid` | number | **Sí** | Cubierto por pagos confirmados. |
| `reserved` | number | **Sí** | Reservado por pagos pendientes en una pasarela. |
| `balance` | number | **Sí** | Pendiente de pago (total - pagado - reservado) |

### CreateProviderStatusMappingDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `providerCode` | string | **Sí** | Ej.: `"mercado_pago"` |
| `externalStatus` | string | **Sí** | Estado tal como lo envía la pasarela. Ej.: `"approved"` |
| `paymentStatus` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### PaymentResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `attentionId` | string | **Sí** |  |
| `restaurantId` | string | **Sí** |  |
| `status` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** | Estado interno de ACMR. |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | **Sí** |  |
| `allocationMode` | `ITEMS` \| `FULL` \| `AMOUNT` | **Sí** |  |
| `amount` | number | **Sí** |  |
| `currencyCode` | string | **Sí** | Ej.: `"PEN"` |
| `payerUserId` | string \| null | Opcional |  |
| `payerName` | string \| null | Opcional |  |
| `externalReference` | string \| null | Opcional |  |
| `provider` | [ProviderResponseDto](#providerresponsedto) \| null | Opcional |  |
| `requestId` | string | **Sí** |  |
| `notes` | string \| null | Opcional |  |
| `paidAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `createdByUserId` | string \| null | Opcional | Usuario que registró el pago. |
| `allocations` | [AllocationResponseDto](#allocationresponsedto)[] | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### PaymentStatusResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** | Código estable e inmutable. |
| `name` | string | **Sí** |  |
| `description` | string \| null | Opcional |  |
| `isFinal` | boolean | **Sí** | Estado final: el pago ya no cambia. |
| `countsTowardBalance` | boolean | **Sí** | Si reduce el saldo de la atención. |
| `reservesBalance` | boolean | **Sí** | Si un intento sin confirmar bloquea su monto para evitar cobros duplicados. |
| `allowsRefund` | boolean | **Sí** |  |
| `isActive` | boolean | **Sí** |  |

### ProviderDataDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"mercado_pago"` |
| `paymentId` | string | Opcional | Identificador del pago en la pasarela. |
| `status` | string | Opcional | Estado original informado por la pasarela. Ej.: `"approved"` |

### ProviderEventDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `eventId` | string | **Sí** | Identificador único del evento en la pasarela. |
| `eventType` | string | **Sí** | Ej.: `"payment.updated"` |
| `providerPaymentId` | string | Opcional | Id del pago en la pasarela (identifica el pago a actualizar) |
| `externalStatus` | string | Opcional | Ej.: `"approved"` |
| `payload` | object | Opcional | Payload original (los datos de tarjeta se eliminan) |

### ProviderEventResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `providerCode` | string | **Sí** |  |
| `eventId` | string | **Sí** |  |
| `eventType` | string | **Sí** |  |
| `providerPaymentId` | string \| null | Opcional |  |
| `externalStatus` | string \| null | Opcional |  |
| `paymentId` | string \| null | Opcional |  |
| `payload` | object | **Sí** | Cuerpo del evento tal como llegó (sin datos de tarjeta) |
| `receivedAt` | string (fecha-hora ISO) | **Sí** |  |
| `processedAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `result` | `PROCESSED` \| `IGNORED` \| `FAILED` \| null | Opcional |  |
| `resultMessage` | string \| null | Opcional |  |
| `duplicate` | boolean | **Sí** | true si el evento ya se había recibido (no se volvió a aplicar) |

### ProviderResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** |  |
| `paymentId` | string \| null | Opcional |  |
| `status` | string \| null | Opcional | Último estado original de la pasarela. |

### ProviderStatusMappingResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `providerCode` | string | **Sí** |  |
| `externalStatus` | string | **Sí** |  |
| `paymentStatus` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | **Sí** |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### RegisterPaymentDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `attentionId` | string | **Sí** | Atención que se cobra (activa) |
| `requestId` | string | **Sí** | UUID generado por el cliente. Reenviarlo devuelve el mismo pago. |
| `paymentMethod` | `CASH` \| `CARD` \| `YAPE` \| `PLIN` \| `BANK_TRANSFER` \| `OTHER` | **Sí** |  |
| `allocationMode` | `ITEMS` \| `FULL` \| `AMOUNT` | **Sí** | FULL: todo el saldo. AMOUNT: un monto libre (se reparte automáticamente). ITEMS: productos y montos elegidos. |
| `amount` | number | Opcional | Solo para AMOUNT. Ej.: `45` |
| `allocations` | [RequestedAllocationDto](#requestedallocationdto)[] | Opcional | Solo para ITEMS. |
| `payerUserId` | string | Opcional | Usuario que paga, si tiene cuenta. |
| `payerName` | string | Opcional | Ej.: `"Ana"` |
| `externalReference` | string | Opcional | Referencia manual, p. ej. número de operación Yape. |
| `notes` | string | Opcional |  |
| `provider` | [ProviderDataDto](#providerdatadto) | Opcional | Solo si interviene una pasarela; sin esto el pago queda PAID. |

### RenamePaymentStatusDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Pagado"` |
| `description` | string | Opcional |  |

### RequestedAllocationDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `orderItemId` | string | Opcional | Producto a pagar; omitirlo para pagar el costo de envío. |
| `amount` | number | **Sí** | Ej.: `40` |

### UpdateProviderStatusMappingDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `paymentStatus` | `PENDING` \| `PROCESSING` \| `PAID` \| `FAILED` \| `CANCELLED` \| `PARTIALLY_REFUNDED` \| `REFUNDED` | Opcional |  |
| `isActive` | boolean | Opcional |  |
