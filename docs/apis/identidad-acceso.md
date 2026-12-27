# Identidad y acceso

Gestiona la sesión, el perfil y el acceso del comensal y del personal. Incluye membresías, roles y permisos de la organización.

[Índice general](referencia-endpoints.md) · [Convenciones de la API](referencia-endpoints.md#convenciones-de-la-api)

**42 operaciones** · [Errores](#errores-del-contexto) · [Modelos](#modelos-de-entrada-y-respuesta)

## Índice de rutas

- [Autenticación del comensal](#autenticación-del-comensal) (6)
- [Perfil del comensal](#perfil-del-comensal) (3)
- [Autenticación del dueño y del personal](#autenticación-del-dueño-y-del-personal) (6)
- [Mi cuenta y mis accesos](#mi-cuenta-y-mis-accesos) (4)
- [Usuarios](#usuarios) (5)
- [Usuarios de la organización (membresías)](#usuarios-de-la-organización-membresías) (5)
- [Roles](#roles) (8)
- [Permisos](#permisos) (5)

### Autenticación del comensal

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /api/v1/customer/auth/register`](#post-apiv1customerauthregister) | Crea la cuenta del comensal y devuelve la sesión | Público |
| [`POST /api/v1/customer/auth/login`](#post-apiv1customerauthlogin) | Inicia sesión con email y contraseña | Público |
| [`POST /api/v1/customer/auth/refresh`](#post-apiv1customerauthrefresh) | Renueva el access token con el refresh token | Público |
| [`POST /api/v1/customer/auth/logout`](#post-apiv1customerauthlogout) | Invalida el refresh token | Sesión |
| [`POST /api/v1/customer/auth/forgot-password`](#post-apiv1customerauthforgot-password) | Envía un token para restablecer la contraseña | Público |
| [`POST /api/v1/customer/auth/reset-password`](#post-apiv1customerauthreset-password) | Restablece la contraseña con el token recibido | Público |

#### `POST` /api/v1/customer/auth/register

Crea la cuenta del comensal y devuelve la sesión.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RegisterCustomerDto](#registercustomerdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@mail.com"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Torres"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `dietaryPreferences` | string | Opcional | Ej.: `"Vegetariana, sin maní"` |

##### Respuesta

**HTTP `201`** · `data` contiene [AuthResponseDto](#authresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/customer/auth/login

Inicia sesión con email y contraseña.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([LoginDto](#logindto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `password` | string | **Sí** | Ej.: `"S3cret-password"` |

##### Respuesta

**HTTP `200`** · `data` contiene [AuthResponseDto](#authresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/customer/auth/refresh

Renueva el access token con el refresh token.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RefreshDto](#refreshdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `refreshToken` | string | **Sí** | Ej.: `"<refresh token>"` |

##### Respuesta

**HTTP `200`** · `data` contiene [AuthTokensResponseDto](#authtokensresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/customer/auth/logout

Invalida el refresh token.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RefreshDto](#refreshdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `refreshToken` | string | **Sí** | Ej.: `"<refresh token>"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `POST` /api/v1/customer/auth/forgot-password

Envía un token para restablecer la contraseña.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ForgotPasswordDto](#forgotpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/customer/auth/reset-password

Restablece la contraseña con el token recibido.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ResetPasswordDto](#resetpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `token` | string | **Sí** | Ej.: `"<token from the email>"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

### Perfil del comensal

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /api/v1/customer/me`](#get-apiv1customerme) | Perfil del comensal | Sesión |
| [`PATCH /api/v1/customer/me`](#patch-apiv1customerme) | Actualiza datos personales, preferencias alimentarias, alergias, cumpleaños y consentimiento de marketing | Sesión |
| [`PATCH /api/v1/customer/me/password`](#patch-apiv1customermepassword) | Cambia la contraseña (pide la actual) | Sesión |

#### `GET` /api/v1/customer/me

Perfil del comensal.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [CustomerMeResponseDto](#customermeresponsedto)

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `PATCH` /api/v1/customer/me

Actualiza datos personales, preferencias alimentarias, alergias, cumpleaños y consentimiento de marketing.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([UpdateCustomerMeDto](#updatecustomermedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `dietaryPreferences` | string | Opcional | Ej.: `"Vegetariana, sin maní"` |
| `allergies` | string \| null | Opcional | Alergias del comensal (texto libre). null las borra. Ej.: `"Maní, mariscos"` |
| `birthDate` | string (YYYY-MM-DD) \| null | Opcional | Fecha de nacimiento (YYYY-MM-DD), no futura. Ej.: `"1994-05-21"` |
| `marketingOptIn` | boolean | Opcional | Acepta recibir promociones. |

##### Respuesta

**HTTP `200`** · `data` contiene [CustomerMeResponseDto](#customermeresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `PATCH` /api/v1/customer/me/password

Cambia la contraseña (pide la actual).

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ChangeOwnPasswordDto](#changeownpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `currentPassword` | string | **Sí** | Ej.: `"current-password"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

### Autenticación del dueño y del personal

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`POST /api/v1/owner/auth/register`](#post-apiv1ownerauthregister) | Alta del dueño: usuario + organización + rol OWNER + membresía (+ primera sede) | Público |
| [`POST /api/v1/owner/auth/login`](#post-apiv1ownerauthlogin) | Login del dueño y del personal | Público |
| [`POST /api/v1/owner/auth/refresh`](#post-apiv1ownerauthrefresh) | Rota el refresh token y emite un par nuevo | Público |
| [`POST /api/v1/owner/auth/logout`](#post-apiv1ownerauthlogout) | Invalida el refresh token | Sesión |
| [`POST /api/v1/owner/auth/forgot-password`](#post-apiv1ownerauthforgot-password) | Envía un token para restablecer la contraseña | Público |
| [`POST /api/v1/owner/auth/reset-password`](#post-apiv1ownerauthreset-password) | Restablece la contraseña con el token recibido | Público |

#### `POST` /api/v1/owner/auth/register

Alta del dueño: usuario + organización + rol OWNER + membresía (+ primera sede).

Todo en una sola transacción; si algo falla no queda nada creado.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RegisterOwnerDto](#registerownerdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"duena@sabores.pe"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Lucía"` |
| `lastName` | string | Opcional | Ej.: `"Ramos"` |
| `phone` | string | Opcional |  |
| `organization` | [OwnerOrganizationDto](#ownerorganizationdto) | **Sí** |  |
| `restaurant` | [OwnerRestaurantDto](#ownerrestaurantdto) | Opcional | Primera sede, si el onboarding ya la pide. |

##### Respuesta

**HTTP `201`** · `data` contiene [OwnerRegistrationResponseDto](#ownerregistrationresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/owner/auth/login

Login del dueño y del personal.

Además de la sesión trae el acceso por organización (rol, sedes y permisos) y los empleados vinculados, igual que GET /api/v1/owner/me/profile. Cuenta inactiva o bloqueada → 403 ACCOUNT_DISABLED.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([LoginDto](#logindto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `password` | string | **Sí** | Ej.: `"S3cret-password"` |

##### Respuesta

**HTTP `200`** · `data` contiene [StaffLoginResponseDto](#staffloginresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/owner/auth/refresh

Rota el refresh token y emite un par nuevo.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RefreshDto](#refreshdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `refreshToken` | string | **Sí** | Ej.: `"<refresh token>"` |

##### Respuesta

**HTTP `200`** · `data` contiene [AuthTokensResponseDto](#authtokensresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/owner/auth/logout

Invalida el refresh token.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([RefreshDto](#refreshdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `refreshToken` | string | **Sí** | Ej.: `"<refresh token>"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `POST` /api/v1/owner/auth/forgot-password

Envía un token para restablecer la contraseña.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ForgotPasswordDto](#forgotpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

#### `POST` /api/v1/owner/auth/reset-password

Restablece la contraseña con el token recibido.

> **Acceso** · Público.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ResetPasswordDto](#resetpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `token` | string | **Sí** | Ej.: `"<token from the email>"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)

### Mi cuenta y mis accesos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /api/v1/owner/me`](#get-apiv1ownerme) | Usuario autenticado | Sesión |
| [`PATCH /api/v1/owner/me`](#patch-apiv1ownerme) | Actualiza nombre, apellido y teléfono | Sesión |
| [`GET /api/v1/owner/me/profile`](#get-apiv1ownermeprofile) | Perfil del personal | Sesión |
| [`PATCH /api/v1/owner/me/password`](#patch-apiv1ownermepassword) | Cambia la contraseña (pide la actual) | Sesión |

#### `GET` /api/v1/owner/me

Usuario autenticado.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [UserResponseDto](#userresponsedto)

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `PATCH` /api/v1/owner/me

Actualiza nombre, apellido y teléfono.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([UpdateMeDto](#updatemedto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |

##### Respuesta

**HTTP `200`** · `data` contiene [UserResponseDto](#userresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `GET` /api/v1/owner/me/profile

Perfil del personal.

Datos del usuario, su acceso por organización (rol, sedes y permisos efectivos) y los empleados vinculados con su puesto y área.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros ni cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [StaffProfileResponseDto](#staffprofileresponsedto)

**Errores documentados**

- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `PATCH` /api/v1/owner/me/password

Cambia la contraseña (pide la actual).

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([ChangeOwnPasswordDto](#changeownpassworddto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `currentPassword` | string | **Sí** | Ej.: `"current-password"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

##### Respuesta

**HTTP `204`** · Sin contenido.

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

### Usuarios

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /users`](#get-users) | Listar usuarios | Admin. de plataforma |
| [`POST /users`](#post-users) | Crear un usuario | Sesión |
| [`GET /users/{id}`](#get-usersid) | Obtener un usuario por id | Admin. de plataforma |
| [`PATCH /users/{id}`](#patch-usersid) | Actualizar un usuario (datos, email, contraseña, estado) | Admin. de plataforma |
| [`DELETE /users/{id}`](#delete-usersid) | Desactivar un usuario (baja lógica) | Admin. de plataforma |

#### `GET` /users

Listar usuarios.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [UserResponseDto](#userresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /users

Crear un usuario.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateUserDto](#createuserdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `mustChangePassword` | boolean | Opcional | Obliga a cambiar la contraseña en el primer ingreso. Por defecto: `false`. |

##### Respuesta

**HTTP `201`** · `data` contiene [UserResponseDto](#userresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `GET` /users/{id}

Obtener un usuario por id.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [UserResponseDto](#userresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Usuario no encontrado

#### `PATCH` /users/{id}

Actualizar un usuario (datos, email, contraseña, estado).

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateUserDto](#updateuserdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | Opcional | Ej.: `"ana@restaurant.com"` |
| `password` | string | Opcional | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [UserResponseDto](#userresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Usuario no encontrado

#### `DELETE` /users/{id}

Desactivar un usuario (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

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
- `404`: Usuario no encontrado

### Usuarios de la organización (membresías)

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /memberships`](#get-memberships) | Usuarios de la organización (membresías) | Rol con `staff.read` |
| [`POST /memberships`](#post-memberships) | Vincular un usuario a una organización con un rol y sedes | Rol con `staff.manage` |
| [`GET /memberships/{id}`](#get-membershipsid) | Obtener una membresía por id | Rol con `staff.read` |
| [`PATCH /memberships/{id}`](#patch-membershipsid) | Cambiar el acceso de un usuario: rol, sedes, estado y empleado vinculado | Rol con `staff.manage` |
| [`DELETE /memberships/{id}`](#delete-membershipsid) | Desactivar una membresía (baja lógica) | Rol con `staff.manage` |

#### `GET` /memberships

Usuarios de la organización (membresías).

Cada membresía con su usuario (nombre, email, estado de la cuenta), su rol, sus sedes y el empleado vinculado.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.read`.
>
> **Alcance** · `organizationId` en query (organización).

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | Opcional |  |
| `userId` | string | Opcional |  |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [MembershipWithPeopleResponseDto](#membershipwithpeopleresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /memberships

Vincular un usuario a una organización con un rol y sedes.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateMembershipDto](#createmembershipdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `userId` | string | **Sí** | Usuario que se vincula a la organización. |
| `roleId` | string | **Sí** | Rol de la misma organización. |
| `allRestaurants` | boolean | Opcional | true = acceso a todas las sedes (actuales y futuras) Por defecto: `false`. |
| `restaurantIds` | string[] | Opcional | Sedes permitidas cuando allRestaurants es false. Lista vacía = sin acceso a sedes. |

##### Respuesta

**HTTP `201`** · `data` contiene [MembershipResponseDto](#membershipresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /memberships/{id}

Obtener una membresía por id.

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

**HTTP `200`** · `data` contiene [MembershipWithPeopleResponseDto](#membershipwithpeopleresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Membresía no encontrada

#### `PATCH` /memberships/{id}

Cambiar el acceso de un usuario: rol, sedes, estado y empleado vinculado.

Todo en una transacción. status SUSPENDED / INACTIVE le quita el acceso a esta organización (la cuenta sigue existiendo); employeeId vincula o desvincula su empleado.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateMembershipDto](#updatemembershipdto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `roleId` | string | Opcional | Rol de la misma organización. |
| `allRestaurants` | boolean | Opcional | true = acceso a todas las sedes (actuales y futuras) Por defecto: `false`. |
| `restaurantIds` | string[] | Opcional | Sedes permitidas cuando allRestaurants es false. Lista vacía = sin acceso a sedes. |
| `status` | `ACTIVE` \| `INACTIVE` \| `INVITED` \| `SUSPENDED` | Opcional |  |
| `employeeId` | string \| null | Opcional | Empleado de la organización vinculado al usuario (null lo desvincula). Un empleado por usuario: si tenía otro, se desvincula. Se guarda junto con el acceso. |

##### Respuesta

**HTTP `200`** · `data` contiene [MembershipWithPeopleResponseDto](#membershipwithpeopleresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Membresía no encontrada

#### `DELETE` /memberships/{id}

Desactivar una membresía (baja lógica).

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
- `404`: Membresía no encontrada

### Roles

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /roles`](#get-roles) | Listar roles | Rol con `staff.read` |
| [`POST /roles`](#post-roles) | Crear un rol de una organización | Rol con `staff.manage` |
| [`GET /roles/{id}`](#get-rolesid) | Obtener un rol por id | Rol con `staff.read` |
| [`PATCH /roles/{id}`](#patch-rolesid) | Actualizar un rol | Rol con `staff.manage` |
| [`DELETE /roles/{id}`](#delete-rolesid) | Desactivar un rol (baja lógica) | Rol con `staff.manage` |
| [`GET /roles/{id}/permissions`](#get-rolesidpermissions) | Permisos asignados al rol | Rol con `staff.read` |
| [`POST /roles/{id}/permissions`](#post-rolesidpermissions) | Asignar un permiso al rol | Rol con `staff.manage` |
| [`DELETE /roles/{id}/permissions/{permissionId}`](#delete-rolesidpermissionspermissionid) | Revocar un permiso del rol | Rol con `staff.manage` |

#### `GET` /roles

Listar roles.

Cada uno con sus permisos efectivos y memberCount (usuarios con ese rol).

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

**HTTP `200`** · `data` contiene { items: [RoleWithAccessResponseDto](#rolewithaccessresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `POST` /roles

Crear un rol de una organización.

Con permissions (códigos) se crean también sus permisos, en la misma transacción.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `organizationId` en cuerpo (organización).

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreateRoleDto](#createroledto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | **Sí** | Único dentro de la organización. Ej.: `"WAITER"` |
| `name` | string | **Sí** | Ej.: `"Mozo"` |
| `description` | string | Opcional | Ej.: `"Toma pedidos en sala"` |
| `permissions` | string[] | Opcional | Códigos de permisos activos; el rol queda exactamente con estos. Ej.: `["attentions.manage","kitchen.read"]` |

##### Respuesta

**HTTP `201`** · `data` contiene [RoleWithAccessResponseDto](#rolewithaccessresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /roles/{id}

Obtener un rol por id.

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

**HTTP `200`** · `data` contiene [RoleWithAccessResponseDto](#rolewithaccessresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Rol no encontrado

#### `PATCH` /roles/{id}

Actualizar un rol.

permissions, si viene, reemplaza los permisos del rol (OWNER no se edita: 422). Desactivarlo con usuarios asignados → 422 ROLE_IN_USE.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdateRoleDto](#updateroledto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Mozo"` |
| `description` | string | Opcional | Ej.: `"Toma pedidos en sala"` |
| `permissions` | string[] | Opcional | Códigos de permisos activos; el rol queda exactamente con estos. Ej.: `["attentions.manage","kitchen.read"]` |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [RoleWithAccessResponseDto](#rolewithaccessresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Rol no encontrado

#### `DELETE` /roles/{id}

Desactivar un rol (baja lógica).

No se borra: queda inactivo para conservar el historial. Con usuarios asignados → 422 ROLE_IN_USE.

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
- `404`: Rol no encontrado

#### `GET` /roles/{id}/permissions

Permisos asignados al rol.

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

**HTTP `200`** · `data` contiene [PermissionResponseDto](#permissionresponsedto)[]

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `POST` /roles/{id}/permissions

Asignar un permiso al rol.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([AssignPermissionDto](#assignpermissiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `permissionId` | string | **Sí** | Ej.: `"7c1e6f2a-2222-4b3a-9a1a-9f3b2c1d4e5f"` |

##### Respuesta

**HTTP `201`** · `data` contiene { roleId: string (uuid), permissionId: string (uuid) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

#### `DELETE` /roles/{id}/permissions/{permissionId}

Revocar un permiso del rol.

> **Acceso** · Requiere Bearer y membresía activa con acceso a la organización o sede. El rol de la membresía debe tener `staff.manage`.
>
> **Alcance** · `id` en ruta (ID del recurso).

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |
| `permissionId` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { roleId: string (uuid), permissionId: string (uuid) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: El recurso no existe

### Permisos

| Ruta | Uso | Acceso |
| --- | --- | --- |
| [`GET /permissions`](#get-permissions) | Listar permisos | Sesión |
| [`POST /permissions`](#post-permissions) | Crear un permiso | Admin. de plataforma |
| [`GET /permissions/{id}`](#get-permissionsid) | Obtener un permiso por id | Sesión |
| [`PATCH /permissions/{id}`](#patch-permissionsid) | Actualizar un permiso | Admin. de plataforma |
| [`DELETE /permissions/{id}`](#delete-permissionsid) | Desactivar un permiso (baja lógica) | Admin. de plataforma |

#### `GET` /permissions

Listar permisos.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

**Consulta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | Opcional | Ej.: `1` |
| `limit` | number | Opcional | Máximo 100. Ej.: `20` |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene { items: [PermissionResponseDto](#permissionresponsedto)[], meta: [PageMetaDto](#pagemetadto) }

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)

#### `POST` /permissions

Crear un permiso.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

Sin parámetros de ruta ni de consulta.

**Cuerpo · JSON** ([CreatePermissionDto](#createpermissiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"orders.manage"` |
| `name` | string | **Sí** | Ej.: `"Gestionar pedidos"` |
| `description` | string | Opcional |  |

##### Respuesta

**HTTP `201`** · `data` contiene [PermissionResponseDto](#permissionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)

#### `GET` /permissions/{id}

Obtener un permiso por id.

> **Acceso** · Requiere `Authorization: Bearer <accessToken>`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

Sin cuerpo.

##### Respuesta

**HTTP `200`** · `data` contiene [PermissionResponseDto](#permissionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `404`: Permiso no encontrado

#### `PATCH` /permissions/{id}

Actualizar un permiso.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

##### Solicitud

**Ruta**

| Nombre | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

**Cuerpo · JSON** ([UpdatePermissionDto](#updatepermissiondto))

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Gestionar pedidos"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |

##### Respuesta

**HTTP `200`** · `data` contiene [PermissionResponseDto](#permissionresponsedto)

**Errores documentados**

- `400`: Datos inválidos (VALIDATION_ERROR o una regla de forma del dominio)
- `401`: Sin sesión o token inválido (MISSING_ACCESS_TOKEN / INVALID_ACCESS_TOKEN)
- `403`: Sin acceso a esta organización o sede, o sin el permiso requerido (ACCESS_DENIED)
- `404`: Permiso no encontrado

#### `DELETE` /permissions/{id}

Desactivar un permiso (baja lógica).

No se borra: queda inactivo para conservar el historial.

> **Acceso** · Requiere Bearer y una cuenta con `isPlatformAdmin`.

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
- `404`: Permiso no encontrado

## Errores del contexto

Estos códigos complementan las respuestas HTTP listadas por operación. Los errores de autenticación y validación compartidos están en las [convenciones de la API](referencia-endpoints.md#errores-generales).

| errorCode | Status | Mensaje |
| --- | --- | --- |
| `ACCOUNT_DISABLED` | 403 | La cuenta está inactiva o bloqueada |
| `DUPLICATE_EMAIL` | 409 | Ya existe un usuario con el correo "…" |
| `DUPLICATE_MEMBERSHIP` | 409 | El usuario ya es miembro de esa organización |
| `DUPLICATE_PERMISSION_CODE` | 409 | El permiso "…" ya existe |
| `DUPLICATE_ROLE_CODE` | 409 | La organización ya tiene un rol con el código "…" |
| `DUPLICATE_ROLE_PERMISSION` | 409 | El rol ya tiene asignado ese permiso |
| `INVALID_CREDENTIALS` | 401 | Correo o contraseña incorrectos |
| `INVALID_PASSWORD_RESET_TOKEN` | 401 | Token de restablecimiento inválido o vencido |
| `INVALID_REFRESH_TOKEN` | 401 | Refresh token inválido o vencido |
| `MEMBERSHIP_NOT_FOUND` | 404 | No existe la membresía con id "…" |
| `ORGANIZATION_REFERENCE_NOT_FOUND` | 404 | No existe la organización con id "…" |
| `OWNER_PERMISSIONS_ARE_FIXED` | 422 | El rol OWNER tiene siempre todos los permisos: no se editan |
| `PERMISSION_NOT_FOUND` | 404 | No existe el permiso con id "…" |
| `PLATFORM_ADMIN_REQUIRED` | 403 | Esta operación es exclusiva de los administradores de ACMR |
| `RESTAURANT_FROM_ANOTHER_ORGANIZATION` | 400 | El restaurante "…" no pertenece a la organización de la membresía |
| `RESTAURANT_REFERENCE_NOT_FOUND` | 404 | No existe el restaurante con id "…" |
| `ROLE_FROM_ANOTHER_ORGANIZATION` | 400 | El rol no pertenece a la organización de la membresía |
| `ROLE_IN_USE` | 422 | El rol está asignado a … usuario(s): cámbiales el rol antes de desactivarlo |
| `ROLE_NOT_FOUND` | 404 | No existe el rol con id "…" |
| `ROLE_PERMISSION_NOT_FOUND` | 404 | El rol no tiene asignado ese permiso |
| `UNKNOWN_PERMISSIONS` | 400 | Permisos inexistentes o inactivos: … |
| `USER_NOT_FOUND` | 404 | No existe el usuario con id "…" |

## Modelos de entrada y respuesta

Las tablas muestran campos obligatorios, tipos, valores aceptados y reglas documentadas. En respuestas JSON, el modelo de la operación va en `data`. Un `204` no incluye cuerpo.

### AssignPermissionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `permissionId` | string | **Sí** | Ej.: `"7c1e6f2a-2222-4b3a-9a1a-9f3b2c1d4e5f"` |

### AuthResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `accessToken` | string | **Sí** |  |
| `refreshToken` | string | **Sí** |  |
| `user` | [UserResponseDto](#userresponsedto) | **Sí** |  |

### AuthTokensResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `accessToken` | string | **Sí** |  |
| `refreshToken` | string | **Sí** |  |

### ChangeOwnPasswordDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `currentPassword` | string | **Sí** | Ej.: `"current-password"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

### CreateMembershipDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `userId` | string | **Sí** | Usuario que se vincula a la organización. |
| `roleId` | string | **Sí** | Rol de la misma organización. |
| `allRestaurants` | boolean | Opcional | true = acceso a todas las sedes (actuales y futuras) Por defecto: `false`. |
| `restaurantIds` | string[] | Opcional | Sedes permitidas cuando allRestaurants es false. Lista vacía = sin acceso a sedes. |

### CreatePermissionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `code` | string | **Sí** | Ej.: `"orders.manage"` |
| `name` | string | **Sí** | Ej.: `"Gestionar pedidos"` |
| `description` | string | Opcional |  |

### CreateRoleDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `organizationId` | string | **Sí** | Ej.: `"424590bf-8d98-41c3-8ab9-e50440292401"` |
| `code` | string | **Sí** | Único dentro de la organización. Ej.: `"WAITER"` |
| `name` | string | **Sí** | Ej.: `"Mozo"` |
| `description` | string | Opcional | Ej.: `"Toma pedidos en sala"` |
| `permissions` | string[] | Opcional | Códigos de permisos activos; el rol queda exactamente con estos. Ej.: `["attentions.manage","kitchen.read"]` |

### CreateUserDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `mustChangePassword` | boolean | Opcional | Obliga a cambiar la contraseña en el primer ingreso. Por defecto: `false`. |

### CustomerMeResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string \| null | Opcional | Ej.: `"Pérez"` |
| `phone` | string \| null | Opcional |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` | **Sí** |  |
| `mustChangePassword` | boolean | **Sí** |  |
| `lastLoginAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
| `dietaryPreferences` | string \| null | Opcional |  |
| `allergies` | string \| null | Opcional | Ej.: `"Maní, mariscos"` |
| `birthDate` | string (YYYY-MM-DD) \| null | Opcional | Ej.: `"1994-05-21"` |
| `marketingOptIn` | boolean | **Sí** |  |

### ForgotPasswordDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |

### IdResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string (uuid) | **Sí** |  |

### LoginDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `password` | string | **Sí** | Ej.: `"S3cret-password"` |

### MemberRoleDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"CASHIER"` |
| `name` | string | **Sí** | Ej.: `"Cajero"` |

### MembershipResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `userId` | string | **Sí** |  |
| `roleId` | string | **Sí** |  |
| `allRestaurants` | boolean | **Sí** |  |
| `restaurantIds` | string[] | **Sí** |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `INVITED` \| `SUSPENDED` | **Sí** |  |
| `joinedAt` | string (fecha-hora ISO) | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### MembershipWithPeopleResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `userId` | string | **Sí** |  |
| `roleId` | string | **Sí** |  |
| `allRestaurants` | boolean | **Sí** |  |
| `restaurantIds` | string[] | **Sí** |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `INVITED` \| `SUSPENDED` | **Sí** |  |
| `joinedAt` | string (fecha-hora ISO) | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
| `user` | [MemberUserDto](#memberuserdto) | **Sí** |  |
| `role` | [MemberRoleDto](#memberroledto) | **Sí** |  |
| `employeeId` | string \| null | Opcional | Empleado de la organización vinculado al usuario. |

### MemberUserDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `email` | string | **Sí** |  |
| `firstName` | string | **Sí** |  |
| `lastName` | string \| null | Opcional |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` | **Sí** | Estado de la cuenta (global) |

### NamedRefDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** |  |

### OwnerOrganizationDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Grupo Sabores"` |
| `legalName` | string | Opcional | Ej.: `"Grupo Sabores S.A.C."` |
| `taxIdentifier` | string | Opcional | Ej.: `"20601234567"` |
| `currencyCode` | string | Opcional | Por defecto: `"PEN"`. Ej.: `"PEN"` |
| `timezone` | string | Opcional | Por defecto: `"America/Lima"`. Ej.: `"America/Lima"` |

### OwnerRegistrationResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `accessToken` | string | **Sí** |  |
| `refreshToken` | string | **Sí** |  |
| `user` | [UserResponseDto](#userresponsedto) | **Sí** |  |
| `organization` | [RegisteredOrganizationDto](#registeredorganizationdto) | **Sí** |  |
| `restaurant` | [RegisteredRestaurantDto](#registeredrestaurantdto) \| null | Opcional |  |
| `roleId` | string | **Sí** | Rol OWNER creado para la organización. |
| `membershipId` | string | **Sí** |  |
| `permissionCount` | number | **Sí** | Permisos asignados al rol OWNER. |

### OwnerRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | **Sí** | Ej.: `"Sabores Miraflores"` |
| `address` | string | Opcional | Ej.: `"Av. Larco 123, Miraflores"` |
| `phone` | string | Opcional |  |
| `email` | string | Opcional |  |

### PageMetaDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `page` | number | **Sí** | Ej.: `1` |
| `limit` | number | **Sí** | Ej.: `20` |
| `total` | number | **Sí** | Ej.: `42` |
| `totalPages` | number | **Sí** | Ej.: `3` |

### PermissionResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"orders.manage"` |
| `name` | string | **Sí** | Ej.: `"Gestionar pedidos"` |
| `description` | string \| null | Opcional |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |

### RefreshDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `refreshToken` | string | **Sí** | Ej.: `"<refresh token>"` |

### RegisterCustomerDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"ana@mail.com"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Torres"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `dietaryPreferences` | string | Opcional | Ej.: `"Vegetariana, sin maní"` |

### RegisteredOrganizationDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** |  |

### RegisteredRestaurantDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** |  |
| `slug` | string | **Sí** |  |

### RegisterOwnerDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | **Sí** | Ej.: `"duena@sabores.pe"` |
| `password` | string | **Sí** | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | **Sí** | Ej.: `"Lucía"` |
| `lastName` | string | Opcional | Ej.: `"Ramos"` |
| `phone` | string | Opcional |  |
| `organization` | [OwnerOrganizationDto](#ownerorganizationdto) | **Sí** |  |
| `restaurant` | [OwnerRestaurantDto](#ownerrestaurantdto) | Opcional | Primera sede, si el onboarding ya la pide. |

### ResetPasswordDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `token` | string | **Sí** | Ej.: `"<token from the email>"` |
| `newPassword` | string | **Sí** | (mín. 8 caracteres) Ej.: `"N3w-password"` |

### RoleRefDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `name` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"CASHIER"` |

### RoleWithAccessResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `code` | string | **Sí** | Ej.: `"WAITER"` |
| `name` | string | **Sí** | Ej.: `"Mozo"` |
| `description` | string \| null | Opcional |  |
| `isSystem` | boolean | **Sí** |  |
| `isActive` | boolean | **Sí** |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
| `permissions` | string[] | **Sí** | Permisos efectivos (OWNER siempre tiene todos) |
| `memberCount` | number | **Sí** | Usuarios con este rol (membresías activas) |

### StaffAccessResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `membershipId` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `organizationName` | string | **Sí** |  |
| `role` | [RoleRefDto](#rolerefdto) | **Sí** |  |
| `allRestaurants` | boolean | **Sí** | true = todas las sedes de la organización. |
| `restaurantIds` | string[] | **Sí** | Sedes permitidas si allRestaurants es false. |
| `permissions` | string[] | **Sí** | Ej.: `["attentions.manage","payments.read"]` |

### StaffEmploymentResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `employeeId` | string | **Sí** |  |
| `organizationId` | string | **Sí** |  |
| `organizationName` | string | **Sí** |  |
| `employeeCode` | string | **Sí** |  |
| `status` | string | **Sí** | Ej.: `"ACTIVE"` |
| `hiredAt` | string \| null | Opcional | Ej.: `"2026-01-15"` |
| `jobPosition` | [NamedRefDto](#namedrefdto) \| null | Opcional |  |
| `workArea` | [NamedRefDto](#namedrefdto) \| null | Opcional |  |

### StaffLoginResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `accessToken` | string | **Sí** |  |
| `refreshToken` | string | **Sí** |  |
| `user` | [UserResponseDto](#userresponsedto) | **Sí** |  |
| `isPlatformAdmin` | boolean | **Sí** |  |
| `access` | [StaffAccessResponseDto](#staffaccessresponsedto)[] | **Sí** | Membresías activas: rol, sedes y permisos por organización. |
| `employments` | [StaffEmploymentResponseDto](#staffemploymentresponsedto)[] | **Sí** |  |

### StaffProfileResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `user` | [UserResponseDto](#userresponsedto) | **Sí** |  |
| `isPlatformAdmin` | boolean | **Sí** |  |
| `access` | [StaffAccessResponseDto](#staffaccessresponsedto)[] | **Sí** | Membresías activas: rol, sedes y permisos por organización. |
| `employments` | [StaffEmploymentResponseDto](#staffemploymentresponsedto)[] | **Sí** | Empleados vinculados al usuario (puesto y área) |

### UpdateCustomerMeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `dietaryPreferences` | string | Opcional | Ej.: `"Vegetariana, sin maní"` |
| `allergies` | string \| null | Opcional | Alergias del comensal (texto libre). null las borra. Ej.: `"Maní, mariscos"` |
| `birthDate` | string (YYYY-MM-DD) \| null | Opcional | Fecha de nacimiento (YYYY-MM-DD), no futura. Ej.: `"1994-05-21"` |
| `marketingOptIn` | boolean | Opcional | Acepta recibir promociones. |

### UpdateMeDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |

### UpdateMembershipDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `roleId` | string | Opcional | Rol de la misma organización. |
| `allRestaurants` | boolean | Opcional | true = acceso a todas las sedes (actuales y futuras) Por defecto: `false`. |
| `restaurantIds` | string[] | Opcional | Sedes permitidas cuando allRestaurants es false. Lista vacía = sin acceso a sedes. |
| `status` | `ACTIVE` \| `INACTIVE` \| `INVITED` \| `SUSPENDED` | Opcional |  |
| `employeeId` | string \| null | Opcional | Empleado de la organización vinculado al usuario (null lo desvincula). Un empleado por usuario: si tenía otro, se desvincula. Se guarda junto con el acceso. |

### UpdatePermissionDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Gestionar pedidos"` |
| `description` | string | Opcional |  |
| `isActive` | boolean | Opcional |  |

### UpdateRoleDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `name` | string | Opcional | Ej.: `"Mozo"` |
| `description` | string | Opcional | Ej.: `"Toma pedidos en sala"` |
| `permissions` | string[] | Opcional | Códigos de permisos activos; el rol queda exactamente con estos. Ej.: `["attentions.manage","kitchen.read"]` |
| `isActive` | boolean | Opcional |  |

### UpdateUserDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `email` | string | Opcional | Ej.: `"ana@restaurant.com"` |
| `password` | string | Opcional | (mín. 8 caracteres) Ej.: `"S3cret-password"` |
| `firstName` | string | Opcional | Ej.: `"Ana"` |
| `lastName` | string | Opcional | Ej.: `"Pérez"` |
| `phone` | string | Opcional | Ej.: `"+51 999 999 999"` |
| `status` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` | Opcional |  |

### UserResponseDto

| Campo | Tipo | Requerido | Notas |
| --- | --- | --- | --- |
| `id` | string | **Sí** |  |
| `email` | string | **Sí** | Ej.: `"ana@restaurant.com"` |
| `firstName` | string | **Sí** | Ej.: `"Ana"` |
| `lastName` | string \| null | Opcional | Ej.: `"Pérez"` |
| `phone` | string \| null | Opcional |  |
| `status` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` | **Sí** |  |
| `mustChangePassword` | boolean | **Sí** |  |
| `lastLoginAt` | string (fecha-hora ISO) \| null | Opcional |  |
| `createdAt` | string (fecha-hora ISO) | **Sí** |  |
| `updatedAt` | string (fecha-hora ISO) | **Sí** |  |
