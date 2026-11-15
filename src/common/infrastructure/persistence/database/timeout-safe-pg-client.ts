import pg from 'pg';

const QUERY_TIMEOUT_MESSAGE = 'Query read timeout';

/**
 * pg client that closes itself when a query hits `query_timeout`.
 *
 * pg only stops waiting on a timed-out query: the connection is still busy
 * (the server keeps running it) or dead (a socket Azure dropped while the
 * instance was frozen). TypeORM hands it back to the pool without the error,
 * so the next queries would queue behind it and time out too. Closing it
 * marks it as ending, and pg-pool discards ending clients on release: the
 * next query opens a fresh connection.
 */
export class TimeoutSafePgClient extends pg.Client {
  constructor(config?: string | pg.ClientConfig) {
    super(config);
    const query = this.query.bind(this) as (...args: unknown[]) => unknown;
    this.query = ((...args: unknown[]) => {
      const result = query(...args);
      if (result instanceof Promise) {
        // A side branch: the caller still gets the rejection.
        result.catch((error: unknown) => {
          if (
            error instanceof Error &&
            error.message === QUERY_TIMEOUT_MESSAGE
          ) {
            this.end().catch(() => undefined);
          }
        });
      }
      return result;
    }) as typeof this.query;
  }
}
