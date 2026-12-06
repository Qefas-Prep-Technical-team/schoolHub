import { hallApi, hallErrorOf, hallFetchConfig, HallAnswerItem } from "./hallApi";
import { recordServerTime, serverNowMs } from "./hallSession";

/**
 * Batched answer saves for Exam Hall Mode (docs/EXAM_HALL_MODE.md, 10.2).
 *
 * - Every answer is kept in localStorage first, so nothing is lost on refresh or a dead connection.
 * - The queue is flushed every 5 s, on demand (question/paper change), and on page hide, as one
 *   request with only the answers that changed.
 * - Failures back off exponentially with jitter, and respect Retry-After from a busy server.
 * - Each answer is stamped with server time (clientSavedAt) so answers made just before time ran
 *   out are still accepted during the server's grace window.
 */

export type QueueStatus = "idle" | "saving" | "offline" | "error" | "stopped";
export type StopReason = "DEVICE_MOVED" | "ALREADY_SUBMITTED" | "TIME_UP" | "SESSION_ENDED";

type Pending = HallAnswerItem & { clientSavedAt: string };
type Waiter = { questionId: string; answer: string; resolve: () => void; reject: (e: unknown) => void };

const FLUSH_INTERVAL_MS = 5_000;
const MAX_BATCH = 50;
const MAX_BACKOFF_MS = 60_000;

export class HallSaveQueue {
  private pending = new Map<string, Pending>();
  private waiters: Waiter[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private flushing: Promise<void> | null = null;
  private failures = 0;
  private nextAttemptAt = 0;
  private status: QueueStatus = "idle";
  private listeners = new Set<(s: QueueStatus) => void>();
  private stopListeners = new Set<(r: StopReason) => void>();
  private expiryListeners = new Set<(expiresAt: string | null) => void>();
  private readonly storageKey: string;

  constructor(private readonly examId: string) {
    this.storageKey = `qefas_hall_queue_${examId}`;
    this.restore();
  }

  start() {
    if (this.timer || typeof window === "undefined") return;
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    window.addEventListener("online", this.onOnline);
    window.addEventListener("pagehide", this.onPageHide);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.onOnline);
      window.removeEventListener("pagehide", this.onPageHide);
      document.removeEventListener("visibilitychange", this.onVisibility);
    }
  }

  onStatus(listener: (s: QueueStatus) => void) {
    this.listeners.add(listener);
    listener(this.status);
    return () => this.listeners.delete(listener);
  }

  onStop(listener: (r: StopReason) => void) {
    this.stopListeners.add(listener);
    return () => this.stopListeners.delete(listener);
  }

  /** Called with the attempt's current expiry after each successful save (picks up time extensions). */
  onExpiry(listener: (expiresAt: string | null) => void) {
    this.expiryListeners.add(listener);
    return () => this.expiryListeners.delete(listener);
  }

  get size() {
    return this.pending.size;
  }

  /** Queues an answer. The promise resolves once this answer (or a newer one) reaches the server. */
  enqueue(item: HallAnswerItem): Promise<void> {
    const entry: Pending = { ...item, clientSavedAt: new Date(serverNowMs()).toISOString() };
    this.pending.set(item.questionId, entry);
    this.persist();
    if (this.pending.size >= 10) void this.flush();
    return new Promise<void>((resolve, reject) => {
      this.waiters.push({ questionId: item.questionId, answer: item.answer, resolve, reject });
    });
  }

  /** Sends everything now (used on question/paper change and before submit). Never throws. */
  flush(force = false): Promise<void> {
    if (this.flushing) return this.flushing;
    if (this.pending.size === 0 || this.status === "stopped") return Promise.resolve();
    if (!force && Date.now() < this.nextAttemptAt) return Promise.resolve();
    this.flushing = this.doFlush().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  /** Every answer still waiting to be saved (sent with the final submit as a safety net). */
  pendingAnswers(): HallAnswerItem[] {
    return Array.from(this.pending.values());
  }

  clear() {
    this.pending.clear();
    this.persist();
    this.waiters.forEach((w) => w.resolve());
    this.waiters = [];
  }

  private async doFlush() {
    const batch = Array.from(this.pending.values()).slice(0, MAX_BATCH);
    this.setStatus("saving");
    try {
      const result = await hallApi.saveBatch(this.examId, batch);
      recordServerTime(result.serverNow);
      this.expiryListeners.forEach((l) => l(result.expiresAt));
      for (const sent of batch) {
        const current = this.pending.get(sent.questionId);
        if (current && current.answer === sent.answer && current.clientSavedAt === sent.clientSavedAt) {
          this.pending.delete(sent.questionId);
        }
      }
      this.persist();
      this.resolveWaiters();
      this.failures = 0;
      this.nextAttemptAt = 0;
      this.setStatus(this.pending.size > 0 ? "saving" : "idle");
      if (this.pending.size > 0) void Promise.resolve().then(() => this.flush(true));
    } catch (error) {
      const { status, body, offline } = hallErrorOf(error);
      const stop = this.stopReasonFor(status, body.code);
      if (stop) {
        this.setStatus("stopped");
        this.stopListeners.forEach((l) => l(stop));
        return;
      }
      this.failures += 1;
      const retryAfterMs = (body.retryAfterSeconds ?? 0) * 1000;
      const backoff = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(this.failures, 6));
      const jitter = Math.random() * 1000;
      this.nextAttemptAt = Date.now() + Math.max(retryAfterMs, backoff) + jitter;
      this.setStatus(offline || (typeof navigator !== "undefined" && navigator.onLine === false) ? "offline" : "error");
    }
  }

  private stopReasonFor(status?: number, code?: string): StopReason | null {
    if (code === "DEVICE_MOVED") return "DEVICE_MOVED";
    if (code === "ALREADY_SUBMITTED") return "ALREADY_SUBMITTED";
    if (code === "TIME_UP") return "TIME_UP";
    if (status === 401 || code === "EXAM_DEVICE_MISMATCH") return "SESSION_ENDED";
    return null;
  }

  private resolveWaiters() {
    const still: Waiter[] = [];
    for (const w of this.waiters) {
      const p = this.pending.get(w.questionId);
      if (!p || p.answer !== w.answer) w.resolve();
      else still.push(w);
    }
    this.waiters = still;
  }

  private setStatus(s: QueueStatus) {
    if (this.status === s) return;
    this.status = s;
    this.listeners.forEach((l) => l(s));
  }

  private persist() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(Array.from(this.pending.values())));
    } catch {
      // quota errors: answers are still in memory and in the taker's own backup
    }
  }

  private restore() {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(this.storageKey);
      const items = raw ? (JSON.parse(raw) as Pending[]) : [];
      for (const item of items) if (item?.questionId) this.pending.set(item.questionId, item);
    } catch {
      // ignore malformed backup
    }
  }

  private onOnline = () => {
    this.nextAttemptAt = 0;
    void this.flush(true);
  };

  private onVisibility = () => {
    if (document.visibilityState === "hidden") this.sendOnHide();
  };

  private onPageHide = () => this.sendOnHide();

  /** Best effort while the page is going away: keepalive fetch survives navigation/close. */
  private sendOnHide() {
    if (this.pending.size === 0 || this.status === "stopped") return;
    try {
      const { baseURL, headers } = hallFetchConfig();
      const answers = Array.from(this.pending.values()).slice(0, MAX_BATCH);
      void fetch(`${baseURL}/exam-hall/exams/${this.examId}/answers/batch`, {
        method: "POST",
        headers,
        body: JSON.stringify({ answers }),
        keepalive: true,
      }).catch(() => undefined);
      // Entries stay queued; if this send worked, the next flush just re-saves the same values.
    } catch {
      // ignore
    }
  }
}
