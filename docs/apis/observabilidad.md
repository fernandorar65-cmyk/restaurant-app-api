# Observabilidad

Permite a la plataforma consultar errores registrados y ofrece una comprobación pública del estado de la API.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**3 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Errores registrados](#errores-registrados) (2)
- [Estado de la API](#estado-de-la-api) (1)

### Errores registrados

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /platform/error-logs`](#get-platformerror-logs) | Listar errores registrados (más recientes primero) | Admin. de plataforma |
| [`GET /platform/error-logs/{id}`](#get-platformerror-logsid) | Obtener un error con su stack trace | Admin. de plataforma |

#### `GET` /platform/error-logs

Listar errores registrados (más recientes primero).

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `level` | `error` \| `fatal` | Opcional |  |
| `requestId` | string | Opcional | Header X-Request-Id. |
| `errorCode` | string | Opcional | Ej.: `"INTERNAL_ERROR"` |
| `userId` | string | Opcional |  |
| `from` | string | Opcional | UTC. Ej.: `"2026-10-01"` |
| `to` | string | Opcional | UTC. Ej.: `"2026-10-31"` |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [ErrorLogResponseDto](#errorlogresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR

#### `GET` /platform/error-logs/{id}

Obtener un error con su stack trace.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [ErrorLogResponseDto](#errorlogresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Solo administradores de ACMR
- `404`: Registro no encontrado

### Estado de la API

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /`](#get-) | Health check: la API está arriba | Público |

#### `GET` /

Health check: la API está arriba.

> **Acceso** · Público.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene string

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `ERROR_LOG_NOT_FOUND` | 404 | No existe el registro de error con id "…" |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### ErrorLogResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `level` | `error` \| `fatal` | **Sí** |  |
| `source` | string \| null | Opcional | Ej.: `"HttpExceptionFilter"` |
| `message` | string | **Sí** | Ej.: `"POST /products → INTERNAL_ERROR"` |
| `stack` | string \| null | Opcional |  |
| `requestId` | string \| null | Opcional | Mismo valor que el header X-Request-Id de la respuesta. |
| `method` | string \| null | Opcional | Ej.: `"POST"` |
| `path` | string \| null | Opcional | Ej.: `"/products"` |
| `statusCode` | number \| null | Opcional | Ej.: `500` |
| `errorCode` | string \| null | Opcional | Ej.: `"INTERNAL_ERROR"` |
| `userId` | string \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |
