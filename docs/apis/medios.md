# Medios e imágenes

Recibe archivos de imagen autorizados para una sede y devuelve la URL de almacenamiento.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**1 operación** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Imágenes](#imágenes) (1)

### Imágenes

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /uploads/images`](#post-uploadsimages) | Subir una imagen de la sede (productos, carta) | Rol con `catalog.manage` |

#### `POST` /uploads/images

Subir una imagen de la sede (productos, carta).

multipart/form-data con el campo "file". Tipos: image/jpeg, image/png, image/webp, image/avif; máximo 5 MB. Devuelve la URL pública para guardarla en el registro. 503 si el almacenamiento no está configurado (STORAGE_PROVIDER).

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `catalog.manage`.
>
> **Alcance** · `restaurantId` en query (sede).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `restaurantId` | string | **Sí** |  |

**Cuerpo · `multipart/form-data`**

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `file` | archivo binario | **Sí** |  |

##### Respuesta

**HTTP `201`** · `data` contiene [UploadedFileResponseDto](#uploadedfileresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `EMPTY_IMAGE` | 400 | Envía la imagen en el campo "file" |
| `FILE_STORAGE_NOT_CONFIGURED` | 503 | La subida de archivos no está configurada en este entorno |
| `IMAGE_TOO_LARGE` | 400 | La imagen supera el máximo de … MB |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante con id "…" |
| `UNSUPPORTED_IMAGE_TYPE` | 400 | (mensaje con datos del caso) |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### UploadedFileResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `key` | string | **Sí** | Ej.: `"restaurants/1f0c.../images/9a7b....webp"` |
| `url` | string | **Sí** | URL pública para guardar en el registro (p. ej. imageUrl del producto) Ej.: `"https://cdn.acmr.pe/restaurants/1f0c.../images/9a7b....webp"` |
