import prisma, { withRetry } from "../../../config/database";
import { TutorialItem, TutorialItemSchema } from "./tutorials.schema";
import { DEFAULT_TUTORIALS } from "./tutorials.defaults";

export const TUTORIALS_SETTING_KEY = "platform_tutorials_catalog";

const LEGACY_DUMMY_MAP = new Map<string, { title: string; videoUrl: string }>(
  DEFAULT_TUTORIALS.map((item) => [
    item.id,
    { title: item.title.trim(), videoUrl: item.videoUrl.trim() },
  ])
);

/**
 * Generates a clean, URL-safe slug directly from tutorial title/content.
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

function ensureUniqueSlug(baseSlug: string, usedSlugs: Set<string>): string {
  let candidate = baseSlug;
  let counter = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

/**
 * Identifies untouched auto-seeded dummy tutorials from legacy versions
 * without touching any real or staff-edited tutorials.
 */
function isUntouchedLegacyDummy(item: TutorialItem): boolean {
  const legacy = LEGACY_DUMMY_MAP.get(item.id);
  if (!legacy) return false;
  return (
    item.title.trim() === legacy.title &&
    item.videoUrl.trim() === legacy.videoUrl
  );
}

/**
 * Removes untouched legacy dummy records and guarantees every tutorial's
 * slug matches its title and is unique across the catalog.
 */
function normalizeCatalog(items: TutorialItem[]): {
  normalized: TutorialItem[];
  changed: boolean;
} {
  let changed = false;
  const usedSlugs = new Set<string>();
  const normalized: TutorialItem[] = [];

  for (const rawItem of items) {
    if (isUntouchedLegacyDummy(rawItem)) {
      changed = true;
      continue;
    }

    const baseSlug = generateTutorialSlug(rawItem.title);
    const uniqueSlug = ensureUniqueSlug(baseSlug, usedSlugs);

    if (rawItem.slug !== uniqueSlug) {
      changed = true;
    }

    normalized.push({
      ...rawItem,
      slug: uniqueSlug,
    });
  }

  return { normalized, changed };
}

export class TutorialService {
  /**
   * Resolve all tutorials strictly from the database (via platformSettings).
   * Never auto-seeds dummy defaults when the database catalog is empty.
   */
  static async getAllTutorials(): Promise<TutorialItem[]> {
    const setting = await withRetry(
      () =>
        prisma.platformSettings.findUnique({
          where: { key: TUTORIALS_SETTING_KEY },
        }),
      "TutorialService_findUnique"
    );

    if (!setting || !setting.value) {
      return [];
    }

    try {
      const parsed = JSON.parse(setting.value);
      if (!Array.isArray(parsed)) {
        return [];
      }

      const { normalized, changed } = normalizeCatalog(parsed as TutorialItem[]);
      if (changed) {
        await this.saveTutorials(normalized);
      }

      return normalized;
    } catch (e) {
      console.error("Failed to parse stored tutorials from database:", e);
      return [];
    }
  }

  /**
   * Get single tutorial by slug or ID strictly from the database.
   */
  static async getTutorialById(idOrSlug: string): Promise<TutorialItem | null> {
    const tutorials = await this.getAllTutorials();
    const target = decodeURIComponent(idOrSlug).trim().toLowerCase();

    return (
      tutorials.find(
        (t) =>
          (t.slug && t.slug.toLowerCase() === target) ||
          t.id.toLowerCase() === target ||
          generateTutorialSlug(t.title).toLowerCase() === target
      ) || null
    );
  }

  /**
   * Save or update the entire tutorials list in the database.
   */
  static async saveTutorials(tutorials: TutorialItem[]): Promise<TutorialItem[]> {
    const usedSlugs = new Set<string>();
    const withSlugs: TutorialItem[] = tutorials.map((item) => {
      const baseSlug = generateTutorialSlug(item.title);
      const uniqueSlug = ensureUniqueSlug(baseSlug, usedSlugs);
      return {
        ...item,
        slug: uniqueSlug,
      };
    });

    const value = JSON.stringify(withSlugs);
    await withRetry(
      () =>
        prisma.platformSettings.upsert({
          where: { key: TUTORIALS_SETTING_KEY },
          update: { value },
          create: { key: TUTORIALS_SETTING_KEY, value },
        }),
      "TutorialService_saveTutorials"
    );
    return withSlugs;
  }

  /**
   * Create or update a single tutorial in the database with a content-matching slug.
   */
  static async upsertSingleTutorial(item: TutorialItem): Promise<TutorialItem[]> {
    const validated = TutorialItemSchema.parse(item);
    const tutorials = await this.getAllTutorials();
    const existingIndex = tutorials.findIndex(
      (t) =>
        t.id === validated.id ||
        (validated.slug && t.slug === validated.slug)
    );

    const otherSlugs = new Set<string>(
      tutorials
        .filter((_, idx) => idx !== existingIndex)
        .map((t) => t.slug || generateTutorialSlug(t.title))
    );

    const contentSlug = ensureUniqueSlug(
      generateTutorialSlug(validated.title),
      otherSlugs
    );

    const normalizedItem: TutorialItem = {
      ...validated,
      id: existingIndex >= 0 ? tutorials[existingIndex].id : contentSlug,
      slug: contentSlug,
    };

    let updated: TutorialItem[];
    if (existingIndex >= 0) {
      updated = [...tutorials];
      updated[existingIndex] = normalizedItem;
    } else {
      updated = [normalizedItem, ...tutorials];
    }

    return this.saveTutorials(updated);
  }

  /**
   * Delete a tutorial by ID or slug from the database.
   */
  static async deleteTutorial(idOrSlug: string): Promise<TutorialItem[]> {
    const tutorials = await this.getAllTutorials();
    const target = decodeURIComponent(idOrSlug).trim().toLowerCase();
    const updated = tutorials.filter(
      (t) =>
        t.id.toLowerCase() !== target &&
        (t.slug ? t.slug.toLowerCase() !== target : true)
    );
    return this.saveTutorials(updated);
  }

  /**
   * Clear the database tutorial catalog (never injects dummy defaults).
   */
  static async resetToDefaults(): Promise<TutorialItem[]> {
    return this.saveTutorials([]);
  }
}
