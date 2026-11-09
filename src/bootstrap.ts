import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configureHttpApp } from './common/infrastructure/http/configure-http-app.js';
import { createOpenApiDocument } from './common/infrastructure/http/openapi.js';
import {
  AppLogger,
  logLevelsFrom,
} from './common/infrastructure/logging/app-logger.js';
import { requestLoggingMiddleware } from './common/infrastructure/logging/request-logging.middleware.js';
import { ErrorLogsService } from './observability/application/error-logs/error-logs.service.js';

/**
 * The HTTP application as every host runs it (local server in main.ts,
 * Azure Functions in azure/function-app.ts): logger, request log, CORS,
 * validation and error format, and /docs unless SWAGGER_ENABLED=false.
 */
export async function createApp(): Promise<INestApplication> {
  // Show startup logs immediately, including failures before AppLogger is ready.
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const isProduction = config.get<string>('NODE_ENV') === 'production';
  const logger = new AppLogger({
    json:
      config.get<string>('LOG_FORMAT', isProduction ? 'json' : 'text') ===
      'json',
    logLevels: logLevelsFrom(config.get<string>('LOG_LEVEL')),
  });
  // From here on, every error logged is also stored in error_logs.
  logger.attachErrorSink(app.get(ErrorLogsService));
  app.useLogger(logger);
  app.use(requestLoggingMiddleware);

  app.enableCors({
    origin: true,
  });

  configureHttpApp(app);

  // Building the document walks every route: skippable where cold starts matter.
  if (config.get<string>('SWAGGER_ENABLED', 'true') !== 'false') {
    SwaggerModule.setup('docs', app, createOpenApiDocument(app));
  }
  return app;
}
