import { PrismaClient, Prisma } from "@prisma/client";
import { CACHED_MODELS, invalidateForModel } from "../utils/platform-cache";
import { invalidateAllAuthCache, invalidateUserAuthCache } from "../utils/session-cache";
import { beginQuery, endQuery, setObservedConnectionLimit } from "../utils/db-observability";

declare global {
  // allow global var for dev hot-reload (Next/ts-node/etc.)
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

/**
 * Prisma's client-side pool is configured from DATABASE_URL query params:
 *   connection_limit  - max connections this instance opens to Supavisor
 *   pool_timeout      - seconds a query waits for a free pooled connection before P2024
 * Values in the URL always win. If absent, DB_CONNECTION_LIMIT / DB_POOL_TIMEOUT env vars
 * are used; if those are absent too, Prisma's own defaults apply (nothing is hardcoded here).
 * Recommended: connection_limit=20 for one instance, ~12 each for two (Supavisor queues
 * them onto its 15 real Postgres connections).
 */
const ENV_CONNECTION_LIMIT = process.env.DB_CONNECTION_LIMIT;
const ENV_POOL_TIMEOUT = process.env.DB_POOL_TIMEOUT;

/**
 * Ensures the runtime connection string targets the transaction pooler correctly.
 * Explicit values already in the URL are never overridden; only missing params are added.
 */
export function buildRuntimeDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const url = new URL(raw);
    if (url.port === "6543") {
      if (!url.searchParams.has("pgbouncer")) url.searchParams.set("pgbouncer", "true");
      if (!url.searchParams.has("connection_limit") && ENV_CONNECTION_LIMIT) {
        url.searchParams.set("connection_limit", ENV_CONNECTION_LIMIT);
      }
      if (!url.searchParams.has("pool_timeout") && ENV_POOL_TIMEOUT) {
        url.searchParams.set("pool_timeout", ENV_POOL_TIMEOUT);
      }
    } else if (process.env.NODE_ENV === "production") {
      console.warn(
        "[DB] DATABASE_URL is not using the Supavisor transaction pooler (port 6543). " +
          "Use the pooled URL at runtime and keep DIRECT_URL for migrations only.",
      );
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const runtimeDatabaseUrl = buildRuntimeDatabaseUrl(process.env.DATABASE_URL);

/** Effective pool settings parsed from the runtime URL (null = Prisma default). */
export const poolConfig = (() => {
  try {
    const url = new URL(runtimeDatabaseUrl || "");
    const num = (k: string) => {
      const v = url.searchParams.get(k);
      return v && !Number.isNaN(Number(v)) ? Number(v) : null;
    };
    return {
      host: url.hostname,
      port: url.port,
      pgbouncer: url.searchParams.get("pgbouncer") === "true",
      connectionLimit: num("connection_limit"),
      poolTimeoutSeconds: num("pool_timeout"),
    };
  } catch {
    return { host: "?", port: "?", pgbouncer: false, connectionLimit: null, poolTimeoutSeconds: null };
  }
})();

setObservedConnectionLimit(poolConfig.connectionLimit);

/** Logs the effective pool settings (never the credentials). */
export function logPoolConfig(): void {
  const { host, port, pgbouncer, connectionLimit, poolTimeoutSeconds } = poolConfig;
  console.log(
    `[DB] Pool config: host=${host}:${port} pgbouncer=${pgbouncer} ` +
      `connection_limit=${connectionLimit ?? "prisma default (2 x CPUs + 1)"} ` +
      `pool_timeout=${poolTimeoutSeconds ?? "prisma default (10)"}s`,
  );
}

// One PrismaClient per process. Cached on globalThis so hot-reload (ts-node-dev)
// and any accidental double import reuse the same pool instead of opening a new one.
const basePrisma: PrismaClient =
  global.prisma ??
  (new PrismaClient({
    ...(runtimeDatabaseUrl ? { datasources: { db: { url: runtimeDatabaseUrl } } } : {}),
    // Never returned by ordinary exam queries: the supervised-exam code secret is read only by
    // modules/exam-hall/hall-cache.ts (raw SQL), so no API response can include it by accident.
    omit: { exam: { accessCodeSecret: true } },
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "info", "warn", "error"]
        : ["error"],
    // The global omit changes the client's generic type; keep the plain PrismaClient type used everywhere.
  }) as unknown as PrismaClient);

global.prisma = basePrisma;

const WRITE_OPERATIONS = new Set([
  "create",
  "createMany",
  "createManyAndReturn",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

// Models whose writes can revoke a cached auth result (see utils/session-cache.ts).
// Creates are skipped: a new token or user cannot make a cached *positive* result wrong.
const AUTH_MODELS = new Set(["RefreshToken", "Admin", "Teacher", "Student", "Parent"]);
const AUTH_INVALIDATING_OPERATIONS = new Set([
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

/** User ids named directly in a write's `where` (userId for refresh_tokens, id for user tables). */
function userIdsFromWhere(model: string, where: unknown): string[] | null {
  const w = (where ?? {}) as Record<string, unknown>;
  const field = model === "RefreshToken" ? w.userId : w.id;
  if (typeof field === "string") return [field];
  const inList = (field as { in?: unknown } | undefined)?.in;
  if (Array.isArray(inList) && inList.every((v) => typeof v === "string")) return inList as string[];
  return null;
}

/** True when a bulk write reports it changed no rows, so no cached auth result can be stale. */
function bulkWriteChangedNothing(result: unknown): boolean {
  if (Array.isArray(result)) return result.length === 0; // updateManyAndReturn
  const count = (result as { count?: unknown } | null | undefined)?.count;
  return typeof count === "number" && count === 0; // updateMany / deleteMany
}

function invalidateAuthForWrite(model: string, args: unknown, result: unknown): void {
  // Bulk writes without a user id (e.g. stale-pointer cleanup) would otherwise clear the whole
  // auth cache on every call even when they match no rows.
  if (bulkWriteChangedNothing(result)) return;
  const ids =
    userIdsFromWhere(model, (args as { where?: unknown } | undefined)?.where) ??
    (() => {
      const row = result as Record<string, unknown> | null | undefined;
      const id = model === "RefreshToken" ? row?.userId : row?.id;
      return typeof id === "string" ? [id] : null;
    })();
  const run = () => (ids ? ids.forEach(invalidateUserAuthCache) : invalidateAllAuthCache());
  run();
  // Inside an interactive transaction the write is not committed yet; a lookup in that window
  // could re-cache the old state, so invalidate once more after the transaction has finished.
  setTimeout(run, 6_000).unref();
}

// Invalidate the in-memory caches on every write to a cached model.
// Reference data is invalidated both before and after the write so a concurrent read cannot re-cache old data.
const prisma = basePrisma.$extends({
  name: "platform-cache-invalidation",
  query: {
    // Top-level hook: sees model queries and raw SQL ($queryRaw etc., where model is undefined).
    async $allOperations({ model, operation, args, query }) {
      const startedAt = performance.now();
      const inFlightAtStart = beginQuery();
      try {
        if (!model) return await query(args);

        if (AUTH_MODELS.has(model) && AUTH_INVALIDATING_OPERATIONS.has(operation)) {
          const result = await query(args);
          invalidateAuthForWrite(model, args, result);
          return result;
        }
        if (!CACHED_MODELS.has(model) || !WRITE_OPERATIONS.has(operation)) {
          return await query(args);
        }
        invalidateForModel(model);
        try {
          return await query(args);
        } finally {
          invalidateForModel(model);
        }
      } finally {
        endQuery(model, operation, performance.now() - startedAt, inFlightAtStart);
      }
    },
  },
  // A query-only extension keeps the PrismaClient runtime API (minus $on/$use, which are
  // only called on basePrisma). Cast so existing Prisma.TransactionClient signatures still type-check.
}) as unknown as PrismaClient;

// Single-flight reconnect promise: guarantees only one reconnect is ever in flight
let reconnectPromise: Promise<void> | null = null;
let consecutiveConnectionErrors = 0;

/**
 * Returns true if a database reconnect is currently in progress.
 */
export function isReconnecting(): boolean {
  return reconnectPromise !== null;
}

/**
 * Single-flight reconnect handler.
 * If a reconnect is already running, callers await the same promise instead of starting another.
 * Catches disconnect errors so engine tear-down does not abort reconnect, then connects with no short timeout.
 */
export async function performReconnect(): Promise<void> {
  if (reconnectPromise) return reconnectPromise;

  reconnectPromise = (async () => {
    try {
      console.warn("[DB] Performing single-flight database reconnection...");
      await prisma.$disconnect().catch((discErr) => {
        console.warn("[DB] prisma.$disconnect() caught error during reconnect:", discErr);
      });
      await prisma.$connect();
      console.log("[DB] ✅ Database reconnected successfully.");
      consecutiveConnectionErrors = 0;
    } catch (connErr) {
      console.error("[DB] ❌ Reconnect attempt failed:", connErr);
      throw connErr;
    } finally {
      reconnectPromise = null;
    }
  })();

  return reconnectPromise;
}

// Listen to Prisma's error events for observability
basePrisma.$on("error" as never, (err: unknown) => {
  console.error("[DB Event] Prisma engine error encountered:", err);
});

/**
 * Identifies whether an error is a genuine connection/network issue.
 * Explicitly excludes validation, unique constraints, and business logic errors.
 */
export function isPrismaConnectionError(error: unknown): boolean {
  if (!error) return false;

  // Initialization errors (e.g. engine binary crash, startup failure)
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }

  // Known Request Errors with connection-specific codes
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // P1001: Can't reach database server
    // P1002: The database server was reached but timed out
    // P1008: Operations timed out
    // P1017: Server has closed the connection
    if (["P1001", "P1002", "P1008", "P1017"].includes(error.code)) {
      return true;
    }
  }

  // Unknown Request Errors (e.g. socket drops mid-query)
  if (error instanceof Prisma.PrismaClientUnknownRequestError) {
    return true;
  }

  const errObj = error as Record<string, unknown>;
  const errName = typeof errObj.name === "string" ? errObj.name : "";
  if (
    errName === "PrismaClientInitializationError" ||
    errName === "PrismaClientUnknownRequestError"
  ) {
    return true;
  }

  const errorMessage =
    error instanceof Error ? error.message : typeof error === "string" ? error : JSON.stringify(error);

  const connectionKeywords = [
    "Engine is not yet connected",
    "Server has closed the connection",
    "Can't reach database server",
    "too many connections",
    "Connection terminated unexpectedly",
    "terminating connection",
    "Connection lost",
    "socket has been closed",
    "ECONNRESET",
    "ETIMEDOUT",
    "EHOSTUNREACH",
    "ENETUNREACH"
  ];

  return connectionKeywords.some((keyword) =>
    errorMessage.toLowerCase().includes(keyword.toLowerCase())
  );
}

/** Prisma error codes worth one quick retry: the connection itself dropped or could not be opened. */
const TRANSIENT_CONNECTION_CODES = new Set(["P1001", "P1002", "P1017"]);

/** True only for transient connection failures (P1001, P1002, P1017). */
export function isTransientConnectionError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    TRANSIENT_CONNECTION_CODES.has(error.code)
  );
}

/** True when Prisma could not get a connection from its client-side pool in time (P2024). */
export function isPoolTimeoutError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code === "P2024";
  return (error as { code?: unknown } | null)?.code === "P2024";
}

const MAX_RETRY_ATTEMPTS = 2;

/**
 * Runs a Prisma operation, retrying ONCE on a transient connection error (P1001/P1002/P1017)
 * after a short jittered backoff. Everything else, including pool timeouts (P2024), fails fast:
 * retrying while the pool is saturated only holds a slot longer and makes the queue worse.
 * Prisma reopens dropped connections lazily, so no pool-wide disconnect/reconnect is done here.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  label = "prisma operation",
  maxAttempts = MAX_RETRY_ATTEMPTS,
): Promise<T> {
  const attempts = Math.min(Math.max(1, maxAttempts), MAX_RETRY_ATTEMPTS);

  for (let attempt = 1; ; attempt++) {
    try {
      const result = await operation();
      consecutiveConnectionErrors = 0;
      return result;
    } catch (error) {
      if (!isTransientConnectionError(error) || attempt >= attempts) {
        if (isTransientConnectionError(error)) consecutiveConnectionErrors++;
        throw error;
      }

      consecutiveConnectionErrors++;
      const backoffMs = 100 + Math.floor(Math.random() * 150);
      console.warn(
        `[DB] Transient connection error on "${label}" (${(error as { code?: string }).code}); retrying once in ${backoffMs}ms`,
      );
      await new Promise((res) => setTimeout(res, backoffMs));
    }
  }
}

export default prisma;

