import type { HttpMethod } from '@azure/functions';
import { RequestMethod, type DynamicModule, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants.js';

/** One Nest endpoint as an Azure Functions HTTP function. */
export interface EndpointRoute {
  /** Function name shown in the portal: `<Controller>_<handler>`. */
  name: string;
  /**
   * The endpoint's method (GET also answers HEAD). The first endpoint of
   * each route also answers OPTIONS, the CORS preflight.
   */
  methods: HttpMethod[];
  /**
   * Azure route template: `products/{id}` for Nest's `products/:id`. A
   * parameter that could swallow a fixed segment of another endpoint
   * excludes it: `daily-closures/{id:regex(^(?!(?:preview)$))}`.
   */
  route: string;
}

const AZURE_METHODS: Partial<Record<RequestMethod, HttpMethod[]>> = {
  // Express answers HEAD with the GET handler.
  [RequestMethod.GET]: ['GET', 'HEAD'],
  [RequestMethod.POST]: ['POST'],
  [RequestMethod.PUT]: ['PUT'],
  [RequestMethod.PATCH]: ['PATCH'],
  [RequestMethod.DELETE]: ['DELETE'],
};

const FUNCTION_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,126}$/;

interface RawRoute {
  name: string;
  methods: HttpMethod[];
  segments: string[];
}

/**
 * Every endpoint of the Nest module graph, read from the decorators (no
 * application or database needed).
 *
 * The Functions host tries the routes in the order of the function names
 * and takes the first match, without favouring fixed segments over
 * parameters. So no two routes may match the same request: parameters
 * exclude the fixed segments they collide with, and endpoints that differ
 * only in parameter names are rejected.
 */
export function endpointRoutes(rootModule: Type): EndpointRoute[] {
  const raw: RawRoute[] = [];
  const shapes = new Map<string, string>();
  for (const controller of controllersOf(rootModule)) {
    const prefixes = asArray(Reflect.getMetadata(PATH_METADATA, controller));
    for (const [handler, method] of handlersOf(controller)) {
      const methods = AZURE_METHODS[method.requestMethod];
      if (!methods) {
        throw new Error(
          `${controller.name}.${handler}: HTTP method not mapped to Azure Functions`,
        );
      }
      for (const prefix of prefixes) {
        for (const path of method.paths) {
          const segments = toSegments(prefix, path);
          const name = uniqueName(
            `${controller.name.replace(/Controller$/, '')}_${handler}`,
            raw,
          );
          for (const verb of methods) {
            const shape = `${verb} /${segments.map((s) => (isParameter(s) ? '{}' : s)).join('/')}`;
            const owner = shapes.get(shape);
            if (owner) {
              throw new Error(
                `${name} and ${owner} answer the same route: ${shape}`,
              );
            }
            shapes.set(shape, name);
          }
          raw.push({ name, methods, segments });
        }
      }
    }
  }
  // The host rejects two functions with the same route and a shared method,
  // so only the first endpoint of each route answers its preflight.
  const preflightTaken = new Set<string>();
  return raw.map((route) => {
    const template = route.segments
      .map((segment, index) =>
        isParameter(segment)
          ? constrained(segment, collidingLiterals(route, index, raw))
          : segment,
      )
      .join('/');
    const answersPreflight = !preflightTaken.has(template);
    preflightTaken.add(template);
    return {
      name: route.name,
      methods: answersPreflight
        ? [...route.methods, 'OPTIONS']
        : [...route.methods],
      route: template,
    };
  });
}

/** `products` + `:id/qr-code` → `['products', '{id}', 'qr-code']`. */
function toSegments(prefix: string, path: string): string[] {
  const segments = [prefix, path]
    .flatMap((part) => part.split('/'))
    .filter((segment) => segment !== '');
  if (segments.some((segment) => /[*?(){}]/.test(segment))) {
    throw new Error(
      `Route /${segments.join('/')} can't be mapped to Azure Functions (wildcards and optional parameters are not supported)`,
    );
  }
  return segments.map((segment) => segment.replace(/^:(\w+)$/, '{$1}'));
}

function isParameter(segment: string): boolean {
  return segment.startsWith('{');
}

/**
 * Fixed segments of other endpoints (sharing a method) that a request for
 * them would also match this parameter at `index`.
 */
function collidingLiterals(
  route: RawRoute,
  index: number,
  routes: RawRoute[],
): string[] {
  const literals = new Set<string>();
  for (const other of routes) {
    const literal = other.segments[index];
    if (
      other === route ||
      other.segments.length !== route.segments.length ||
      isParameter(literal) ||
      !other.methods.some((method) => route.methods.includes(method))
    ) {
      continue;
    }
    const overlaps = route.segments.every(
      (segment, i) =>
        i === index ||
        segment === other.segments[i] ||
        isParameter(segment) ||
        isParameter(other.segments[i]),
    );
    if (overlaps) {
      literals.add(literal);
    }
  }
  return [...literals].sort();
}

function constrained(parameter: string, excluded: string[]): string {
  if (excluded.length === 0) {
    return parameter;
  }
  const alternatives = excluded
    .map((literal) => literal.replace(/[.^$|?*+()[\]{}\\]/g, '\\$&'))
    .join('|');
  return `${parameter.slice(0, -1)}:regex(^(?!(?:${alternatives})$))}`;
}

function uniqueName(base: string, taken: RawRoute[]): string {
  let name = base;
  for (let n = 2; taken.some((route) => route.name === name); n++) {
    name = `${base}_${n}`;
  }
  if (!FUNCTION_NAME.test(name)) {
    throw new Error(`Invalid Azure function name: ${name}`);
  }
  return name;
}

function controllersOf(rootModule: Type): Type[] {
  const visited = new Set<unknown>();
  const controllers = new Set<Type>();
  const visit = (entry: unknown): void => {
    if (!entry || entry instanceof Promise || visited.has(entry)) {
      return;
    }
    visited.add(entry);
    if (typeof entry === 'object' && 'forwardRef' in entry) {
      visit((entry as { forwardRef: () => unknown }).forwardRef());
      return;
    }
    const dynamic =
      typeof entry === 'object' ? (entry as DynamicModule) : undefined;
    const moduleClass = dynamic ? dynamic.module : (entry as Type);
    for (const controller of [
      ...asArray<Type>(
        Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, moduleClass),
      ),
      ...(dynamic?.controllers ?? []),
    ]) {
      controllers.add(controller);
    }
    for (const imported of [
      ...asArray<unknown>(
        Reflect.getMetadata(MODULE_METADATA.IMPORTS, moduleClass),
      ),
      ...(dynamic?.imports ?? []),
    ]) {
      visit(imported);
    }
  };
  visit(rootModule);
  return [...controllers];
}

function handlersOf(
  controller: Type,
): [string, { requestMethod: RequestMethod; paths: string[] }][] {
  const handlers = new Map<
    string,
    { requestMethod: RequestMethod; paths: string[] }
  >();
  for (
    let prototype: object | null = controller.prototype as object;
    prototype && prototype !== Object.prototype;
    prototype = Object.getPrototypeOf(prototype) as object | null
  ) {
    for (const key of Object.getOwnPropertyNames(prototype)) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, key);
      const handler: unknown = descriptor?.value;
      if (
        key === 'constructor' ||
        handlers.has(key) ||
        typeof handler !== 'function'
      ) {
        continue;
      }
      const requestMethod = Reflect.getMetadata(METHOD_METADATA, handler) as
        RequestMethod | undefined;
      const paths = Reflect.getMetadata(PATH_METADATA, handler) as
        string | string[] | undefined;
      if (requestMethod !== undefined && paths !== undefined) {
        handlers.set(key, { requestMethod, paths: asArray(paths) });
      }
    }
  }
  return [...handlers];
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}
