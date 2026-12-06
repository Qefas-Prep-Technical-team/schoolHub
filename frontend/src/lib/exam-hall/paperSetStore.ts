import type { HallPaperSet } from "./hallApi";

/**
 * Keeps the downloaded paper set (questions without answers) in IndexedDB, so a refresh while
 * offline still shows the exam (docs/EXAM_HALL_MODE.md, 10.4). Every call fails soft:
 * private windows or blocked storage simply mean no offline copy.
 */

const DB_NAME = "qefas-exam-hall";
const STORE = "paperSets";

const openDb = (): Promise<IDBDatabase | null> =>
  new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

const keyFor = (examId: string, attemptId: string) => `${examId}:${attemptId}`;

export const savePaperSet = async (examId: string, attemptId: string, set: HallPaperSet) => {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ set, savedAt: Date.now() }, keyFor(examId, attemptId));
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // ignore
  } finally {
    db.close();
  }
};

export const loadPaperSet = async (examId: string, attemptId: string): Promise<HallPaperSet | null> => {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(keyFor(examId, attemptId));
    const value = await new Promise<{ set: HallPaperSet } | undefined>((resolve) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
    });
    return value?.set ?? null;
  } catch {
    return null;
  } finally {
    db.close();
  }
};

/** Removes every stored paper set (after submit). */
export const clearPaperSets = async () => {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
  } catch {
    // ignore
  } finally {
    db.close();
  }
};

/** Starts downloading every image in the paper set so moving between questions needs no network. */
export const preloadImages = (set: HallPaperSet) => {
  if (typeof window === "undefined") return;
  const urls = new Set<string>();
  for (const p of set.papers) {
    p.images?.forEach((u) => u && urls.add(u));
    p.questions.forEach((q) => q.images?.forEach((u) => u && urls.add(u)));
  }
  urls.forEach((src) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  });
};
