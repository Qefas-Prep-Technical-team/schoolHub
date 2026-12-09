/**
 * Pure planning logic for the one-time move of the legacy tutorials catalogue
 * (platform_settings key "platform_tutorials_catalog", one JSON array) into the
 * `platform_tutorials` table. IO lives in backend/scripts/migrate-tutorials-to-table.ts.
 */
import { DEFAULT_TUTORIALS } from "./tutorials.defaults";
import { LegacyTutorialItemSchema, type LegacyTutorialItem } from "./tutorials.schema";
import { mapLegacyCategoryToSection, type TutorialRole } from "./tutorials.sections";

export const LEGACY_TUTORIALS_SETTING_KEY = "platform_tutorials_catalog";

export interface PlannedTutorial {
  legacyId: string;
  slug: string;
  title: string;
  summary: string;
  role: TutorialRole;
  sectionKey: string;
  order: number;
  difficulty: LegacyTutorialItem["difficulty"];
  featured: boolean;
  videoUrl: string;
  durationSec: number | null;
  steps: LegacyTutorialItem["steps"];
  keyTakeaways: string[];
  faqs: LegacyTutorialItem["faqs"] | null;
  richTextGuide: string | null;
  isPublished: boolean;
  /** Thumbnail to keep as-is (http(s) or site path), or null. */
  thumbnailUrl: string | null;
  /** Base64 thumbnail that must be uploaded to S3 before insert. */
  thumbnailDataUrl: { contentType: string; base64: string } | null;
}

export interface MigrationPlan {
  toInsert: PlannedTutorial[];
  skipped: { id: string; title: string; reason: string }[];
  warnings: string[];
}

export function generateLegacySlug(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
  return slug || "tutorial";
}

/** "5:20" → 320, "1:02:03" → 3723. Returns null when the value cannot be read. */
export function parseLegacyDuration(value: string | undefined): number | null {
  if (!value) return null;
  const parts = value.trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

export function parseDataUrl(value: string): { contentType: string; base64: string } | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match) return null;
  return { contentType: match[1].toLowerCase(), base64: match[2].replace(/\s+/g, "") };
}

function isUntouchedLegacyDummy(item: LegacyTutorialItem): boolean {
  const legacy = DEFAULT_TUTORIALS.find((d) => d.id === item.id);
  return Boolean(
    legacy &&
      legacy.title.trim() === item.title.trim() &&
      legacy.videoUrl.trim() === item.videoUrl.trim()
  );
}

export function planLegacyMigration(raw: unknown, existingSlugs: Iterable<string>): MigrationPlan {
  const plan: MigrationPlan = { toInsert: [], skipped: [], warnings: [] };
  if (!Array.isArray(raw)) {
    plan.warnings.push("Legacy catalogue is not a JSON array; nothing to migrate.");
    return plan;
  }

  const usedSlugs = new Set(existingSlugs);
  const nextOrderBySection = new Map<string, number>();

  raw.forEach((entry, index) => {
    const parsed = LegacyTutorialItemSchema.safeParse(entry);
    if (!parsed.success) {
      const id = (entry as { id?: unknown })?.id;
      plan.skipped.push({
        id: typeof id === "string" ? id : `#${index}`,
        title: String((entry as { title?: unknown })?.title ?? ""),
        reason: `unreadable entry: ${parsed.error.issues[0]?.message ?? "invalid"}`,
      });
      return;
    }
    const item = parsed.data;

    if (isUntouchedLegacyDummy(item)) {
      plan.skipped.push({ id: item.id, title: item.title, reason: "untouched auto-seeded dummy" });
      return;
    }

    const slug = (item.slug?.trim() || generateLegacySlug(item.title)).toLowerCase();
    if (usedSlugs.has(slug)) {
      plan.skipped.push({ id: item.id, title: item.title, reason: `slug "${slug}" already in the table` });
      return;
    }
    usedSlugs.add(slug);

    const sectionKey = mapLegacyCategoryToSection(item.role, item.category);
    const sectionId = `${item.role}:${sectionKey}`;
    const order = nextOrderBySection.get(sectionId) ?? 0;
    nextOrderBySection.set(sectionId, order + 1);

    const videoUrl = item.videoUrl.trim();
    const videoIsLocalOnly = !videoUrl || /^(blob|data):/i.test(videoUrl);
    if (videoIsLocalOnly) {
      plan.warnings.push(
        `"${item.title}" (${item.id}) has no shareable video (${videoUrl ? videoUrl.slice(0, 40) : "empty"}); ` +
          "imported as an unpublished draft. Re-upload its video in the console."
      );
    }

    let thumbnailUrl: string | null = null;
    let thumbnailDataUrl: PlannedTutorial["thumbnailDataUrl"] = null;
    const thumb = item.thumbnail?.trim();
    if (thumb) {
      if (thumb.startsWith("data:")) {
        thumbnailDataUrl = parseDataUrl(thumb);
        if (!thumbnailDataUrl) {
          plan.warnings.push(`"${item.title}" has an unreadable data: thumbnail; it was dropped.`);
        }
      } else if (/^blob:/i.test(thumb)) {
        plan.warnings.push(`"${item.title}" has a blob: thumbnail; it was dropped.`);
      } else {
        thumbnailUrl = thumb;
      }
    }

    plan.toInsert.push({
      legacyId: item.id,
      slug,
      title: item.title.trim(),
      summary: item.summary.trim() || item.title.trim(),
      role: item.role,
      sectionKey,
      order,
      difficulty: item.difficulty,
      featured: Boolean(item.featured),
      videoUrl: videoUrl || "about:blank",
      durationSec: parseLegacyDuration(item.duration),
      steps: item.steps,
      keyTakeaways: item.keyTakeaways,
      faqs: item.faqs ?? null,
      richTextGuide: item.richTextGuide ?? null,
      // The legacy public endpoint served every item, so treat missing isPublished as published.
      isPublished: videoIsLocalOnly ? false : item.isPublished ?? true,
      thumbnailUrl,
      thumbnailDataUrl,
    });
  });

  return plan;
}
