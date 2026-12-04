/**
 * Runs `task` at most once per `intervalMs` per key, and never twice concurrently for the
 * same key. Calls inside the window (or while a run is in flight) are skipped and resolve
 * immediately. Used for opportunistic DB sweeps that would otherwise run on every request.
 */
const lastRunAt = new Map<string, number>();
const running = new Set<string>();

export async function runThrottled(
  key: string,
  intervalMs: number,
  task: () => Promise<void>,
): Promise<void> {
  const now = Date.now();
  if (running.has(key)) return;
  const last = lastRunAt.get(key);
  if (last !== undefined && now - last < intervalMs) return;

  lastRunAt.set(key, now);
  running.add(key);
  try {
    await task();
  } finally {
    running.delete(key);
  }

  // Keep the map bounded: drop entries whose window has passed.
  if (lastRunAt.size > 5_000) {
    for (const [k, t] of lastRunAt) {
      if (Date.now() - t >= intervalMs) lastRunAt.delete(k);
    }
  }
}
