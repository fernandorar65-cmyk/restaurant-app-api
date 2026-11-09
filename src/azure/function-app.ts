import { app } from '@azure/functions';
import { AppModule } from '../app.module.js';
import { endpointRoutes } from './endpoint-routes.js';
import { handleHttp, purgeErrorLogs } from './http-bridge.js';

/**
 * Azure Functions entry point (package.json "main"). Every Nest endpoint is
 * its own HTTP function (own route, methods and metrics in the portal),
 * generated from the controllers, so a new endpoint needs nothing here.
 * host.json clears the default "api" route prefix: paths stay the same as
 * locally (/products/{id}, /api/v1/attentions...).
 *
 * All of them share the one Nest application of the instance, which does
 * the real routing, guards and validation. There is no catch-all: the host
 * doesn't rank it below the specific routes, so it would take them over.
 * A path that is no endpoint gets the host's own 404.
 */
// The host reserves "/" (its home page, or an empty 204 with
// AzureWebJobsDisableHomepage=true): the root health check stays local only.
for (const endpoint of endpointRoutes(AppModule).filter(
  (route) => route.route !== '',
)) {
  app.http(endpoint.name, {
    methods: endpoint.methods,
    authLevel: 'anonymous',
    route: endpoint.route,
    handler: handleHttp,
  });
}

// Swagger UI (/docs and its assets) and the OpenAPI document (/docs-json).
if (process.env.SWAGGER_ENABLED !== 'false') {
  app.http('Docs_ui', {
    methods: ['GET', 'HEAD'],
    authLevel: 'anonymous',
    route: 'docs/{*path}',
    handler: handleHttp,
  });
  app.http('Docs_json', {
    methods: ['GET', 'HEAD'],
    authLevel: 'anonymous',
    route: 'docs-json',
    handler: handleHttp,
  });
}

// Every day at 03:00 UTC.
app.timer('errorLogRetention', {
  schedule: '0 0 3 * * *',
  handler: purgeErrorLogs,
});
