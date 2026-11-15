# Despliegue en Azure Functions (pago por consumo)

**Cada endpoint es su propia función HTTP** (214 hoy; 217 funciones en total), con su ruta y sus métodos, y aparece por separado en el portal con sus ejecuciones, errores y tiempos. Por ejemplo, `GET /products/:id` es la función `Products_findOne`, con ruta `products/{id}` y métodos GET y HEAD. El nombre sigue el formato `<Controlador>_<método>`. Además están `Docs_ui` y `Docs_json` (Swagger, solo si `SWAGGER_ENABLED` no es `false`) y el timer `errorLogRetention`.

La lista se genera al arrancar a partir de los decoradores de los controladores (`src/azure/endpoint-routes.ts`), así que **un endpoint nuevo se publica como función sin tocar nada**.

Todas las funciones de una instancia comparten una sola aplicación Nest, que hace el ruteo real, los guards y la validación: las respuestas son idénticas a las del servidor local.

### Cómo rutea el host (y por qué el generador hace lo que hace)

Lo comprobamos con el host real (Core Tools v4):

- **Prueba las rutas en orden alfabético de nombre de función y se queda con la primera que coincide.** No prefiere los segmentos fijos sobre los parámetros, ni deja una ruta genérica `{*path}` para el final. Por eso:
  - No hay función genérica de respaldo: se quedaba con todas las peticiones.
  - Cuando un parámetro choca con un segmento fijo de otro endpoint, el parámetro lo excluye. Por ejemplo, `daily-closures/{id:regex(^(?!(?:preview)$))}` deja `daily-closures/preview` a su propia función. El generador lo calcula solo.
- **Deshabilita una función si su ruta y uno de sus métodos repiten los de otra** ("The route specified conflicts..."). Por eso solo la primera función de cada ruta atiende `OPTIONS`, el preflight de CORS, y dos endpoints que solo difieren en el nombre del parámetro hacen fallar el arranque con un error que nombra a ambos.
- **Reserva `/`** para su página de inicio (o un 204 vacío con `AzureWebJobsDisableHomepage=true`): el health check de `GET /` solo existe en el servidor local.
- **Una ruta que no es de ningún endpoint** recibe el 404 del host, sin el formato de error de la API. Los 404 de recursos inexistentes (`/products/<id que no existe>`) sí pasan por Nest y tienen el formato habitual.

`test/azure/function-app.e2e-spec.ts` verifica todo esto: que cada ruta que sirve Express tenga su función, que ninguna petición coincida con dos funciones y que no se repita una ruta con el mismo método.

Las rutas no cambian: `host.json` quita el prefijo `/api` que Azure agrega por defecto, así que `/products` y `/api/v1/attentions` siguen siendo las mismas.

| Pieza | Archivo |
| --- | --- |
| Arranque compartido (logger, CORS, validación, Swagger) | `src/bootstrap.ts` |
| Servidor local (`npm run start:dev`) | `src/main.ts` |
| Puente Functions → Nest (una instancia de Nest por proceso) | `src/azure/http-bridge.ts` |
| Lista de endpoints → funciones (leída de los controladores) | `src/azure/endpoint-routes.ts` |
| Registro de funciones (una por endpoint + Swagger + timer `errorLogRetention`) | `src/azure/function-app.ts` (compilado a `dist/azure/function-app.js`, el `main` del `package.json`) |
| Configuración del host | `host.json` |
| Qué no se sube | `.funcignore` |
| Variables para correr con `func start` | `local.settings.example.json` → copiar a `local.settings.json` |

La limpieza diaria de `error_logs` ya no usa `setInterval` dentro de Functions: la hace el timer `errorLogRetention` todos los días a las **03:00 UTC**. En el servidor local sigue igual que antes.

> **Beta sin Postgres:** con `DB_PROVIDER=azure-table` la API guarda todo en Azure Table Storage (puede ser la misma storage account de la Function App) y no hacen falta el servidor de Postgres, PgBouncer ni las migraciones. Ver [azure-table-storage.md](azure-table-storage.md). Lo que sigue describe el despliegue con Postgres, el recomendado para producción.

## 1. Recursos a crear

Plan recomendado: **Flex Consumption**. Es el plan de pago por uso actual; el "Consumption" clásico de Linux ya es legado.

| Recurso | Para qué | Notas |
| --- | --- | --- |
| Resource group | Agrupar todo | Una región para todo, por ejemplo `eastus2` o `brazilsouth`. |
| Storage account | Lo exige Functions (paquete de despliegue, estado de los timers) | Standard LRS. También sirve para las imágenes (Blob). |
| Function App, plan Flex Consumption | La API | Runtime **Node 22**, memoria por instancia de 2048 MB (o 512 MB si buscas el costo mínimo). |
| Azure Database for PostgreSQL, Flexible Server | La base | Burstable B1ms alcanza para empezar. **Activar PgBouncer.** |
| Application Insights | Logs y trazas | Se crea junto con la Function App. |

### Con la CLI (`az`)

```bash
RG=rg-restaurant-api
LOC=eastus2
STORAGE=strestaurantapi$RANDOM      # solo minúsculas y números, único global
APP=restaurant-api-func              # único global: <APP>.azurewebsites.net
PG=restaurant-api-pg                 # único global
PG_ADMIN=restoadmin
PG_PASSWORD='<una contraseña fuerte>'

az group create -n $RG -l $LOC

az storage account create -n $STORAGE -g $RG -l $LOC --sku Standard_LRS

az functionapp create -n $APP -g $RG \
  --storage-account $STORAGE \
  --flexconsumption-location $LOC \
  --runtime node --runtime-version 22

az postgres flexible-server create -n $PG -g $RG -l $LOC \
  --tier Burstable --sku-name Standard_B1ms --storage-size 32 \
  --version 16 --admin-user $PG_ADMIN --admin-password "$PG_PASSWORD" \
  --public-access 0.0.0.0          # permite el tráfico desde servicios de Azure

az postgres flexible-server db create -g $RG -s $PG -d restaurant_api

# PgBouncer: las funciones escalan en muchas instancias y cada una abre conexiones.
az postgres flexible-server parameter set -g $RG -s $PG \
  --name pgbouncer.enabled --value true
```

> `--public-access 0.0.0.0` abre el firewall solo a servicios de Azure: Flex Consumption sin VNet no tiene IP fija. Si luego quieres cerrarlo del todo, integra la Function App a una VNet y usa acceso privado al Postgres.

## 2. Variables de la Function App

Van en *Function App → Settings → Environment variables* o con `az functionapp config appsettings set -n $APP -g $RG --settings CLAVE=valor ...`.

| Variable | Valor en Azure | Por qué |
| --- | --- | --- |
| `NODE_ENV` | `production` | Logs en JSON, sin trazas de desarrollo. |
| `AzureWebJobsDisableHomepage` | `true` | `/` responde 204 vacío en vez de la página de bienvenida de Azure. |
| `DB_HOST` | `<PG>.postgres.database.azure.com` | |
| `DB_PORT` | `6432` | Puerto de **PgBouncer**, no el 5432. |
| `DB_USERNAME` / `DB_PASSWORD` | el admin creado (o un usuario propio de la app) | |
| `DB_DATABASE` | `restaurant_api` | |
| `DB_SSL` | `true` | Azure exige TLS. |
| `DB_POOL_MAX` | `2` | Conexiones por instancia. Con muchas instancias, un pool grande agota el Postgres. |
| `DB_QUERY_TIMEOUT_MS` | `30000` (opcional) | Una consulta que tarde más falla en vez de colgar la función. Protege de conexiones que Azure cortó en silencio mientras la instancia estaba congelada. |
| `DB_SYNCHRONIZE` | `false` | El esquema lo manejan las migraciones. |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | secretos largos y aleatorios, distintos entre sí | `openssl rand -base64 48`. Mejor aún: referencias a Key Vault. |
| `PUBLIC_APP_URL` | URL pública del front del comensal | Los QR apuntan a `<PUBLIC_APP_URL>/t/<token>`. |
| `SWAGGER_ENABLED` | `false` en producción (o `true` en un ambiente de pruebas) | Generar Swagger recorre todas las rutas y alarga el arranque en frío. |
| `LOG_LEVEL` | `log` | |
| `ERROR_LOG_RETENTION_DAYS` | `30` | Lo usa el timer diario. |
| `INVENTORY_AUTO_CONSUMPTION` | `false` | Igual que hoy. |
| `STORAGE_PROVIDER` | `azure` | Imágenes en Blob Storage. |
| `AZURE_STORAGE_CONNECTION_STRING` | connection string de la storage account | |
| `AZURE_STORAGE_CONTAINER` | por ejemplo `images` | El contenedor debe permitir lectura pública (o ir detrás de un CDN). |
| `AZURE_STORAGE_PUBLIC_BASE_URL` | opcional: dominio del CDN | |

`FUNCTIONS_WORKER_RUNTIME` y `AzureWebJobsStorage` los configura Azure al crear la app. No hace falta `PORT`.

**CORS:** déjalo vacío en el portal (*API → CORS*). La API responde CORS por su cuenta (cada ruta tiene una función que atiende su `OPTIONS`); si también lo configuras en Azure, la plataforma intercepta los preflights antes de que lleguen a Nest.

## 3. Migraciones

Las funciones **no corren migraciones** al arrancar. Hay que correrlas antes de cada despliegue que las incluya, desde tu máquina o desde CI, **contra el puerto directo 5432**: el DDL no debe pasar por PgBouncer.

```bash
# Desde tu máquina: agrega antes tu IP al firewall del Postgres
az postgres flexible-server firewall-rule create -g $RG -n $PG \
  --rule-name mi-ip --start-ip-address <tu IP> --end-ip-address <tu IP>

DB_HOST=$PG.postgres.database.azure.com DB_PORT=5432 DB_SSL=true \
DB_USERNAME=$PG_ADMIN DB_PASSWORD="$PG_PASSWORD" DB_DATABASE=restaurant_api \
npm run migration:run
```

Los datos base (catálogos, permisos, roles del sistema) se siguen sembrando al arrancar la app, igual que en local. Son idempotentes, pero se ejecutan en cada arranque en frío.

## 4. Desplegar

Se compila en local o en CI y se sube el paquete ya armado: `dist/`, `node_modules` de producción, `host.json` y `package.json`. El código TypeScript (`src/`) no se sube (`.funcignore`).

### Manual (zip)

```bash
npm run package:azure                     # arma azure-deploy.zip (~40 MB) sin tocar tu node_modules
az functionapp deployment source config-zip -g $RG -n $APP --src azure-deploy.zip
```

`scripts/package-azure.sh` compila, instala solo las dependencias de producción en una carpeta temporal y comprime `dist`, `node_modules`, `host.json` y `package.json`. Las dependencias de producción son JavaScript puro, así que el zip armado en macOS sirve para el Linux de Azure.

No uses `func azure functionapp publish` sin más: haría un build remoto, y `src/` no se sube (`.funcignore`).

### GitHub Actions

1. Descarga el *publish profile* de la Function App (*Overview → Get publish profile*) y guárdalo como secreto `AZURE_FUNCTIONAPP_PUBLISH_PROFILE`.
2. Crea `.github/workflows/deploy-functions.yml`:

```yaml
name: Deploy Azure Functions
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - run: npm prune --omit=dev
      - uses: Azure/functions-action@v1
        with:
          app-name: restaurant-api-func
          package: .
          publish-profile: ${{ secrets.AZURE_FUNCTIONAPP_PUBLISH_PROFILE }}
          sku: flexconsumption
```

Los e2e necesitan Postgres; si los quieres en CI, agrégale al job un `services: postgres`.

### Comprobar

```bash
curl https://$APP.azurewebsites.net/api/v1/restaurants/<id>/menu   # una ruta pública
az functionapp function list -g $RG -n $APP -o table                # una por endpoint, más Docs_* y "errorLogRetention"
```

Los logs llegan a Application Insights (*Logs → traces* y *exceptions*). Los errores también se siguen guardando en la tabla `error_logs`.

## 5. Correr en local con el host de Functions

Necesitas Postgres arriba (`docker compose up -d postgres`), igual que con `npm run start:dev`. No hace falta instalar nada global: Core Tools y Azurite (el emulador de Storage que usa el timer) se pueden correr con `npx`.

```bash
cp local.settings.example.json local.settings.json   # una sola vez; ajusta DB_* si tu .env difiere

# Terminal 1: emulador de Storage
npx -y azurite --silent --location .azurite

# Terminal 2: compila y levanta el host en http://localhost:7071
npm run build
npx -y azure-functions-core-tools@4 start
```

Si prefieres instalarlos: `brew tap azure/functions && brew install azure-functions-core-tools@4` y `npm i -g azurite`; con eso `npm run start:func` hace build + `func start`.

Al arrancar, el host lista cada función con su ruta (`Products_findOne: [GET,HEAD,OPTIONS] http://localhost:7071/products/{id}`). Busca en la salida `is in error`: no debería aparecer ninguna. Cada petición queda registrada con la función que la atendió (`Executed 'Functions.Products_findOne' (Succeeded...)`).

```bash
curl http://localhost:7071/api/v1/restaurants?limit=1      # Storefront_findAll
open http://localhost:7071/docs                            # Swagger (Docs_ui)
```

La primera petición tarda unos segundos (arranca Nest y siembra los datos base); las siguientes van directo.

## 6. Costos y rendimiento

- **Function App (Flex Consumption):** se paga por ejecuciones y por GB-segundo de memoria mientras atiende. Tiene una cuota gratuita mensual que cubre bastante tráfico de una app en arranque. Sin tráfico, cuesta prácticamente cero.
- **Postgres Flexible Server:** es el costo fijo principal. Corre las 24 horas aunque la API no reciba tráfico. B1ms es el escalón más barato que sirve; en ambientes de desarrollo puedes detenerlo cuando no lo uses (`az postgres flexible-server stop`).
- **Storage + Application Insights:** centavos con poco volumen. Pon un límite diario de ingesta en Application Insights para evitar sorpresas.
- **Arranque en frío:** la primera petición tras un rato sin tráfico levanta Nest, conecta a la base y siembra los datos base, unos segundos. Para reducirlo: `SWAGGER_ENABLED=false` y, si hace falta, **instancias siempre listas** (*always ready*) en Flex Consumption. Esas sí tienen un costo fijo.
- Verifica los precios vigentes de tu región en la [calculadora de Azure](https://azure.microsoft.com/pricing/calculator/).

## 7. Qué no cambió

- `npm run start:dev` y `npm run start:prod` siguen levantando el servidor HTTP normal (`src/main.ts`).
- El contrato de la API (rutas, envelope, errores, Swagger) es el mismo en ambos modos.
