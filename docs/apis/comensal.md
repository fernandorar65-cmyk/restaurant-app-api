# Endpoints del comensal

Rutas que debe usar el consumidor. Todas empiezan con `/api/v1`.

| Ambiente | URL base |
| --- | --- |
| Local | `http://localhost:3000` |
| Demo en Azure | `https://restaurant-api-demo-huf9eucheyg3a9de.westus2-01.azurewebsites.net` |

Hay **15 operaciones** en este alcance.

## Acceso

| Tipo | Cómo se envía |
| --- | --- |
| Público | Sin token |
| Sesión | `Authorization: Bearer <accessToken>` |
| Sesión opcional | Sin token, o con `Authorization: Bearer <accessToken>` si el comensal ya inició sesión |

## Cuenta

| Método | Ruta | Acceso | Qué hace |
| --- | --- | --- | --- |
| `POST` | `/api/v1/customer/auth/register` | Público | Crea la cuenta y devuelve la sesión |
| `POST` | `/api/v1/customer/auth/login` | Público | Inicia sesión con email y contraseña |
| `POST` | `/api/v1/customer/auth/refresh` | Público | Renueva el access token |
| `POST` | `/api/v1/customer/auth/logout` | Sesión | Cierra la sesión |
| `POST` | `/api/v1/customer/auth/forgot-password` | Público | Envía el token para recuperar la contraseña |
| `POST` | `/api/v1/customer/auth/reset-password` | Público | Cambia la contraseña con ese token |
| `GET` | `/api/v1/customer/me` | Sesión | Perfil del comensal |
| `PATCH` | `/api/v1/customer/me` | Sesión | Actualiza datos, preferencias, alergias y cumpleaños |
| `PATCH` | `/api/v1/customer/me/password` | Sesión | Cambia la contraseña; pide la actual |
| `GET` | `/api/v1/customer/me/attentions` | Sesión | Historial de visitas de la cuenta |

## Carta, sede y pedido

| Método | Ruta | Acceso | Qué hace |
| --- | --- | --- | --- |
| `GET` | `/api/v1/restaurants` | Sesión opcional | Lista sedes. Con `latitude` y `longitude` opcionales, ordena o filtra las cercanas. Con sesión, incluye las recientes del usuario |
| `GET` | `/api/v1/restaurants/slug/{slug}` | Público | Busca la sede por su slug |
| `GET` | `/api/v1/restaurants/{id}/categories-menu` | Público | Devuelve las categorías de la carta vigente: fondos, bebidas, ceviches, postres y las demás de esa sede |
| `GET` | `/api/v1/restaurants/{id}/menu` | Público | Devuelve los platos de la carta vigente, con su detalle. Se pagina y se filtra con el parámetro de categoría |
| `POST` | `/api/v1/restaurants/{id}/pedido` | Sesión opcional | Guarda el pedido del comensal. El estado indica el paso: borrador o confirmado |

### `GET` `/api/v1/restaurants`

Parámetros opcionales:

| Parámetro | Uso |
| --- | --- |
| `latitude` | Latitud del comensal. Va junto con `longitude` |
| `longitude` | Longitud del comensal. Va junto con `latitude` |
| `page` | Página del listado |
| `limit` | Cantidad por página |

Sin coordenadas, lista las sedes activas. Con coordenadas, prioriza las cercanas. Si hay sesión, también puede devolver las sedes recientes de ese usuario.

### `GET` `/api/v1/restaurants/slug/{slug}`

Busca la sede por el slug de su URL pública. Si no existe o no está activa, responde `404`.

### `GET` `/api/v1/restaurants/{id}/categories-menu`

Devuelve solo las categorías o secciones de la carta vigente de esa sede, para armar el menú de navegación.

### `GET` `/api/v1/restaurants/{id}/menu`

Devuelve el detalle de los platos de la carta vigente.

| Parámetro | Uso |
| --- | --- |
| `category` | Categoría o sección a mostrar. Si no se envía, puede devolver la primera página de la carta |
| `page` | Página |
| `limit` | Cantidad de platos por página |

### `POST` `/api/v1/restaurants/{id}/pedido`

Guarda el pedido de esa sede.

| Campo | Uso |
| --- | --- |
| `status` | `DRAFT` si el pedido sigue en borrador. `CONFIRMED` si el comensal ya lo confirmó |
| `items` | Platos, cantidades y notas |

## Recorrido

1. Listar sedes con `GET /api/v1/restaurants`, usando ubicación si la app la tiene.
2. Abrir una sede por slug con `GET /api/v1/restaurants/slug/{slug}`.
3. Cargar las categorías con `GET /api/v1/restaurants/{id}/categories-menu`.
4. Cargar los platos de una categoría con `GET /api/v1/restaurants/{id}/menu?category=`.
5. Guardar el pedido con `POST /api/v1/restaurants/{id}/pedido`, primero en borrador y luego confirmado.
6. Con sesión, ver el historial en `GET /api/v1/customer/me/attentions`.
