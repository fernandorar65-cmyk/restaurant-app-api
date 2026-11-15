# Azure Table Storage (beta)

La API puede guardar sus datos en **Azure Table Storage** en lugar de PostgreSQL. Es una **beta para pruebas**: Postgres sigue siendo el proveedor por defecto y el recomendado para producción.

```bash
DB_PROVIDER=azure-table
AZURE_TABLES_CONNECTION_STRING=<connection string de la storage account>   # local: UseDevelopmentStorage=true
AZURE_TABLES_PREFIX=                                                      # opcional, p. ej. "dev" o "qa"
```

No hay migraciones: al arrancar, la app crea las tablas que falten (una por entidad, más `zzuniques` y `zzlocks`). Los datos base (permisos, estados, catálogos) se siembran solos, igual que con Postgres.

## Cómo funciona

Azure Table es un almacén clave-valor: no tiene esquema, joins, transacciones entre tablas, restricciones únicas ni claves foráneas. El motor de `src/common/infrastructure/persistence/azure-table/` **simula la base relacional** a partir de las mismas entidades de TypeORM que generan el esquema de Postgres:

| Regla relacional | Cómo se cumple en Azure Table |
| --- | --- |
| Tablas y columnas | Una tabla de Azure por entidad (`order_items` → `<prefijo>orderitems`), una fila por registro y una propiedad por columna, con su nombre de base de datos (`order_id`, `created_at`…). |
| Clave primaria | `RowKey` = la clave primaria (las compuestas, unidas). Todo en una sola partición. |
| Claves foráneas | Al insertar o actualizar se verifica que la fila referenciada exista. Al borrar se aplica lo que dice la FK: `CASCADE`, `SET NULL` o rechazo (`RESTRICT`/`NO ACTION`), planificando la cascada completa como Postgres. |
| Únicos (también parciales y `citext`) | Una fila "guarda" por valor en `zzuniques`, creada de forma atómica: dos altas simultáneas del mismo valor no pueden ganar las dos. |
| Errores | Los mismos códigos de Postgres (`23505`, `23503`…) y nombres de restricción, así que la API responde igual (`409 DUPLICATE_RECORD`, errores de dominio…). |
| Transacciones | Unidad de trabajo: cada escritura queda en un diario y, si algo falla, se deshace en orden inverso. |
| `SELECT … FOR UPDATE` | Bloqueos de fila en `zzlocks` (válidos entre instancias de Functions, con vencimiento de 30 s). |
| Concurrencia | Cada actualización usa el `ETag` de la fila: si otro la cambió en el medio, falla en vez de pisarla. |
| Consultas, joins y reportes | Las igualdades simples se filtran en Azure (OData); el resto (operadores, relaciones, orden, paginación, sumas y agrupaciones de los reportes) se resuelve en memoria. |

La mayoría de los repositorios funcionan **sin cambios** (el motor imita la API de repositorios de TypeORM). Los que usaban SQL propio de Postgres tienen una variante `Table…Repository` en `src/<contexto>/infrastructure/persistence/azure-table/`, elegida con `byProvider(...)` en el módulo.

## Limitaciones (por qué es beta)

- **Sin aislamiento:** mientras una transacción corre, otros pueden ver sus escrituras a medias. Si el proceso se cae en el medio de una transacción, lo ya escrito queda escrito (no hay recuperación al reiniciar).
- **Rendimiento:** filtrar por algo distinto de la clave recorre la tabla; los reportes leen y suman en memoria. Bien para volúmenes de prueba, no para años de datos.
- **Sin `CHECK`:** las reglas `CHECK` del esquema no se aplican; las validaciones del dominio sí.
- **Sin migraciones:** un cambio de esquema no transforma los datos existentes.
- **Datos aparte:** cambiar de proveedor no migra datos; cada uno tiene los suyos.

## Probar en local

```bash
npx -y azurite --silent --skipApiVersionCheck --location .azurite   # emulador (tablas en :10002)
DB_PROVIDER=azure-table AZURE_TABLES_CONNECTION_STRING=UseDevelopmentStorage=true npm run start:dev
DB_PROVIDER=azure-table AZURE_TABLES_CONNECTION_STRING=UseDevelopmentStorage=true npm run seed:basic
npm run test:e2e:azure-table     # la misma suite e2e sobre Azure Table
```

`--skipApiVersionCheck` hace falta si la versión de Azurite es anterior a la del SDK.

En modo Azure Table se saltan las suites propias de Postgres (migraciones, modelo de tablas, `query_timeout`) y dos tests que usan SQL directo. `test/database/azure-table-engine.e2e-spec.ts` prueba las reglas relacionales del motor.

## En Azure

Se puede usar la misma storage account que ya exige la Function App. Con `AZURE_TABLES_PREFIX` distinto por ambiente se comparten sin mezclarse. No hace falta el servidor de Postgres, así que el costo fijo de la base desaparece: Table Storage cobra por GB guardado y por operación.
