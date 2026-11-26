import { platformClient } from "@/lib/api/platformClient";

export type UserRoleCategory = "ALL" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export interface TutorialStep {
  title: string;
  description: string;
  tips?: string;
}

export interface TutorialItem {
  id: string;
  slug?: string;
  title: string;
  summary: string;
  role: "ALL" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
  category: "Setup" | "Academics" | "Assessments" | "Billing" | "Communication" | "General";
  duration: string;
  videoUrl: string;
  thumbnail: string;
  featured?: boolean;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  steps: TutorialStep[];
  keyTakeaways: string[];
  faqs?: { q: string; a: string }[];
  richTextGuide?: string; // Supports LaTeX formulas, numbered lists, bullet points, indentation and spacing
}

export const TUTORIALS_STORAGE_KEY = "qefas_tutorials_data";

/**
 * Retained as an empty array for compatibility; no hardcoded dummy tutorials exist.
 */
export const INITIAL_TUTORIALS: TutorialItem[] = [];

/**
 * Generates a clean, URL-safe slug directly from a tutorial title/content.
 */
export function generateTutorialSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);

  return slug || "tutorial";
}

/**
 * Resolves the canonical URL slug matching a tutorial's content.
 */
export function getTutorialSlug(
  item: Pick<TutorialItem, "id" | "title" | "slug">
): string {
  const fromTitle = generateTutorialSlug(item.title);
  return item.slug?.trim() || fromTitle || item.id;
}

function clearLegacyLocalCache(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TUTORIALS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function normalizeClientTutorials(items: TutorialItem[]): TutorialItem[] {
  const usedSlugs = new Set<string>();
  return items.map((item) => {
    const base = item.slug?.trim() || generateTutorialSlug(item.title);
    let candidate = base;
    let counter = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${counter}`;
      counter += 1;
    }
    usedSlugs.add(candidate);
    return {
      ...item,
      slug: candidate,
    };
  });
}

/**
 * Strictly returns an empty list until database data loads — never serves dummy local data.
 */
export function getStoredTutorials(): TutorialItem[] {
  clearLegacyLocalCache();
  return [];
}

/**
 * Fetch real tutorials strictly from the backend database.
 * Returns the exact database array (including `[]` when no tutorials exist).
 */
export async function fetchTutorialsFromDatabase(): Promise<TutorialItem[]> {
  clearLegacyLocalCache();
  const res = await platformClient.get<{ success: boolean; data: TutorialItem[] }>(
    "/platform/tutorials"
  );
  if (res.data?.success && Array.isArray(res.data.data)) {
    const dbTutorials = normalizeClientTutorials(res.data.data);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("qefas_tutorials_updated", { detail: dbTutorials })
      );
    }
    return dbTutorials;
  }
  return [];
}

/**
 * Fetch a single tutorial by slug or ID strictly from the database.
 */
export async function fetchTutorialByIdFromDatabase(
  idOrSlug: string
): Promise<TutorialItem | null> {
  try {
    const res = await platformClient.get<{ success: boolean; data: TutorialItem }>(
      `/platform/tutorials/${encodeURIComponent(idOrSlug)}`
    );
    if (res.data?.success && res.data.data) {
      const item = res.data.data;
      return {
        ...item,
        slug: item.slug?.trim() || generateTutorialSlug(item.title),
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Persist tutorials batch strictly to the database.
 */
export async function saveStoredTutorials(
  tutorials: TutorialItem[]
): Promise<TutorialItem[]> {
  const res = await platformClient.post<{ success: boolean; data: TutorialItem[] }>(
    "/platform/tutorials",
    { tutorials }
  );
  const updated =
    res.data?.success && Array.isArray(res.data.data)
      ? normalizeClientTutorials(res.data.data)
      : [];
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("qefas_tutorials_updated", { detail: updated })
    );
  }
  return updated;
}

/**
 * Upsert a single tutorial strictly into the database.
 */
export async function upsertSingleTutorialToDatabase(
  tutorial: TutorialItem
): Promise<TutorialItem[]> {
  const payload: TutorialItem = {
    ...tutorial,
    slug: generateTutorialSlug(tutorial.title),
  };

  const res = await platformClient.post<{ success: boolean; data: TutorialItem[] }>(
    "/platform/tutorials/upsert",
    payload
  );
  if (res.data?.success && Array.isArray(res.data.data)) {
    const updated = normalizeClientTutorials(res.data.data);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("qefas_tutorials_updated", { detail: updated })
      );
    }
    return updated;
  }
  throw new Error("Failed to persist tutorial to database");
}

/**
 * Delete a tutorial by ID or slug strictly from the database.
 */
export async function deleteTutorialFromDatabase(
  idOrSlug: string
): Promise<TutorialItem[]> {
  const res = await platformClient.delete<{ success: boolean; data: TutorialItem[] }>(
    `/platform/tutorials/${encodeURIComponent(idOrSlug)}`
  );
  if (res.data?.success && Array.isArray(res.data.data)) {
    const updated = normalizeClientTutorials(res.data.data);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("qefas_tutorials_updated", { detail: updated })
      );
    }
    return updated;
  }
  throw new Error("Failed to delete tutorial from database");
}
