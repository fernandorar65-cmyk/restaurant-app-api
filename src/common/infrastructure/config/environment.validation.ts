import {
  REQUIRED_STORAGE_VARIABLES,
  STORAGE_PROVIDERS,
  type StorageProvider,
} from './storage-config.js';

const REQUIRED_SECRETS = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const;

/** Values published in .env.example; never acceptable outside local dev. */
const EXAMPLE_SECRETS = new Set(['dev-access-secret', 'dev-refresh-secret']);

const MIN_PRODUCTION_SECRET_LENGTH = 32;

const LOG_LEVELS = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];
const LOG_FORMATS = ['text', 'json'];

/**
 * Runs once at startup (ConfigModule `validate`): the app refuses to boot
 * without its JWT secrets instead of silently signing tokens with a default.
 */
export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const isProduction = config.NODE_ENV === 'production';
  const errors: string[] = [];

  for (const key of REQUIRED_SECRETS) {
    const value = config[key];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${key} es obligatorio`);
      continue;
    }
    if (isProduction && EXAMPLE_SECRETS.has(value)) {
      errors.push(`${key} no puede usar el valor de ejemplo en producción`);
    }
    if (isProduction && value.length < MIN_PRODUCTION_SECRET_LENGTH) {
      errors.push(
        `${key} debe tener al menos ${MIN_PRODUCTION_SECRET_LENGTH} caracteres en producción`,
      );
    }
  }
  if (
    config.JWT_ACCESS_SECRET &&
    config.JWT_ACCESS_SECRET === config.JWT_REFRESH_SECRET
  ) {
    errors.push('JWT_ACCESS_SECRET y JWT_REFRESH_SECRET deben ser distintos');
  }

  if (
    config.LOG_LEVEL !== undefined &&
    !LOG_LEVELS.includes(config.LOG_LEVEL as string)
  ) {
    errors.push(`LOG_LEVEL debe ser uno de: ${LOG_LEVELS.join(', ')}`);
  }
  if (
    config.LOG_FORMAT !== undefined &&
    !LOG_FORMATS.includes(config.LOG_FORMAT as string)
  ) {
    errors.push(`LOG_FORMAT debe ser uno de: ${LOG_FORMATS.join(', ')}`);
  }

  const poolMax = config.DB_POOL_MAX;
  if (
    poolMax !== undefined &&
    !(Number.isInteger(Number(poolMax)) && Number(poolMax) >= 1)
  ) {
    errors.push('DB_POOL_MAX debe ser un entero mayor o igual a 1');
  }
  const provider = config.DB_PROVIDER;
  if (
    provider !== undefined &&
    provider !== 'postgres' &&
    provider !== 'azure-table'
  ) {
    errors.push('DB_PROVIDER debe ser postgres o azure-table');
  }
  if (provider === 'azure-table' && !config.AZURE_TABLES_CONNECTION_STRING) {
    errors.push(
      'AZURE_TABLES_CONNECTION_STRING es obligatorio con DB_PROVIDER=azure-table',
    );
  }
  const tablePrefix = config.AZURE_TABLES_PREFIX;
  if (
    tablePrefix !== undefined &&
    (typeof tablePrefix !== 'string' ||
      !/^([A-Za-z][A-Za-z0-9]{0,19})?$/.test(tablePrefix))
  ) {
    errors.push(
      'AZURE_TABLES_PREFIX debe empezar con letra y tener solo letras y números (máx. 20)',
    );
  }
  const queryTimeout = config.DB_QUERY_TIMEOUT_MS;
  if (
    queryTimeout !== undefined &&
    !(Number.isInteger(Number(queryTimeout)) && Number(queryTimeout) >= 1000)
  ) {
    errors.push('DB_QUERY_TIMEOUT_MS debe ser un entero mayor o igual a 1000');
  }
  for (const flag of ['DB_SSL', 'SWAGGER_ENABLED']) {
    const value = config[flag];
    if (value !== undefined && value !== 'true' && value !== 'false') {
      errors.push(`${flag} debe ser true o false`);
    }
  }

  const retentionDays = config.ERROR_LOG_RETENTION_DAYS;
  if (
    retentionDays !== undefined &&
    !(Number.isInteger(Number(retentionDays)) && Number(retentionDays) >= 1)
  ) {
    errors.push(
      'ERROR_LOG_RETENTION_DAYS debe ser un entero mayor o igual a 1',
    );
  }

  // Empty: uploads answer 503 until the provider is configured.
  const storage = config.STORAGE_PROVIDER;
  if (storage !== undefined && storage !== '') {
    if (!STORAGE_PROVIDERS.includes(storage as StorageProvider)) {
      errors.push(
        `STORAGE_PROVIDER debe ser uno de: ${STORAGE_PROVIDERS.join(', ')} (o vacío)`,
      );
    } else {
      const provider = storage as StorageProvider;
      for (const key of REQUIRED_STORAGE_VARIABLES[provider]) {
        if (typeof config[key] !== 'string' || config[key].trim() === '') {
          errors.push(`${key} es obligatorio con STORAGE_PROVIDER=${provider}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Configuración inválida:\n- ${errors.join('\n- ')}`);
  }
  return config;
}
