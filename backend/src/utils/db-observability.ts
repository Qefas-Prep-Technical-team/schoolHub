import { AsyncLocalStorage } from "async_hooks";

/**
 * Lightweight query observability, fed by the Prisma hook in config/database.ts.
 *
 * - Slow queries: any query slower than DB_SLOW_QUERY_MS (default 200) is logged with model,
 *   action and duration.
 * - Pool pressure: Prisma does not expose pool wait time directly. When a query starts while
 *   this instance already has >= connection_limit queries in flight, it must queue for a
 *   connection; if it then takes longer than DB_POOL_WAIT_WARN_MS (default 500) we log a
 *   (rate-limited) warning. Sustained warnings mean the pool, not Postgres, is the bottleneck.
 * - Development only: per-request query counts (see requestQueryCounter / logRequestQueryCount).
 */

const SLOW_QUERY_MS = Number(process.env.DB_SLOW_QUERY_MS) || 200;
const POOL_WAIT_WARN_MS = Number(process.env.DB_POOL_WAIT_WARN_MS) || 500;
const POOL_WARN_INTERVAL_MS = 5_000;

let connectionLimit: number | null = null;
let inFlight = 0;
let lastPoolWarnAt = 0;
let suppressedPoolWarnings = 0;

export function setObservedConnectionLimit(limit: number | null): void {
  connectionLimit = limit;
}

interface RequestQueryStats {
  total: number;
  authQueries: number | null;
}

const requestStore = new AsyncLocalStorage<RequestQueryStats>();

/** Call when a query starts; returns the number of queries already in flight. */
export function beginQuery(): number {
  const before = inFlight;
  inFlight++;
  const stats = requestStore.getStore();
  if (stats) stats.total++;
  return before;
}

/** Call when a query settles (success or failure). */
export function endQuery(
  model: string | undefined,
  operation: string,
  durationMs: number,
  inFlightAtStart: number,
): void {
  inFlight = Math.max(0, inFlight - 1);
  const name = `${model ?? "raw"}.${operation}`;

  if (durationMs > SLOW_QUERY_MS) {
    console.warn(`[DB slow] ${name} took ${Math.round(durationMs)}ms (in flight at start: ${inFlightAtStart})`);
  }

  if (connectionLimit && inFlightAtStart >= connectionLimit && durationMs > POOL_WAIT_WARN_MS) {
    const now = Date.now();
    if (now - lastPoolWarnAt >= POOL_WARN_INTERVAL_MS) {
      console.warn(
        `[DB pool] ${name} queued behind ${inFlightAtStart} in-flight queries ` +
          `(connection_limit=${connectionLimit}) and took ${Math.round(durationMs)}ms` +
          (suppressedPoolWarnings ? ` (+${suppressedPoolWarnings} similar since last warning)` : ""),
      );
      lastPoolWarnAt = now;
      suppressedPoolWarnings = 0;
    } else {
      suppressedPoolWarnings++;
    }
  }
}

/** Development: run the rest of the request inside a query-counting context. */
export function runWithQueryCounter(next: () => void): void {
  requestStore.run({ total: 0, authQueries: null }, next);
}

/** Development: called by the auth middleware when it finishes, to split auth vs handler queries. */
export function markAuthQueriesDone(): void {
  const stats = requestStore.getStore();
  if (stats && stats.authQueries === null) stats.authQueries = stats.total;
}

export function getRequestQueryStats(): RequestQueryStats | undefined {
  return requestStore.getStore();
}
