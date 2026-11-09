import type { INestApplication } from '@nestjs/common';
import type { HttpRequest, HttpResponseInit } from '@azure/functions';
import inject from 'light-my-request';
import type { DispatchFunc } from 'light-my-request';
import { createApp } from '../bootstrap.js';
import { ErrorLogRetentionTask } from '../observability/infrastructure/scheduling/error-log-retention.task.js';

/**
 * One Nest application per instance, created on the first invocation and
 * reused while the instance lives (cold start only once). A failed start
 * is not cached, so the next invocation tries again.
 */
let application: Promise<INestApplication> | undefined;

export function nestApp(): Promise<INestApplication> {
  application ??= createApp()
    .then(async (app) => {
      await app.init();
      return app;
    })
    .catch((error: unknown) => {
      application = undefined;
      throw error;
    });
  return application;
}

/**
 * Runs an Azure Functions HTTP request through Express in memory: same
 * routes, guards, pipes and error format as the local server, no socket.
 */
export async function handleHttp(
  request: HttpRequest,
): Promise<HttpResponseInit> {
  const app = await nestApp();
  const express = app.getHttpAdapter().getInstance() as DispatchFunc;
  const url = new URL(request.url);
  const body = Buffer.from(await request.arrayBuffer());
  const response = await inject(express, {
    method: request.method as 'GET',
    url: `${url.pathname}${url.search}`,
    headers: Object.fromEntries(request.headers.entries()),
    payload: body.length > 0 ? body : undefined,
    remoteAddress: request.headers
      .get('x-forwarded-for')
      ?.split(',')[0]
      ?.trim(),
  });
  const headers = new Headers();
  for (const [name, value] of Object.entries(response.headers)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) {
        headers.append(name, String(item));
      }
    }
  }
  return { status: response.statusCode, headers, body: response.rawPayload };
}

/** Daily cleanup of error_logs (timer trigger; see ErrorLogRetentionTask). */
export async function purgeErrorLogs(): Promise<void> {
  const app = await nestApp();
  await app.get(ErrorLogRetentionTask).purge();
}
