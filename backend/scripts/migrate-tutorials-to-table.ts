/**
 * One-time move of the legacy tutorials catalogue (platform_settings key
 * "platform_tutorials_catalog") into the platform_tutorials table.
 *
 * Run AFTER the 20261209000000_add_platform_tutorials migration:
 *
 *   npx ts-node --transpile-only scripts/migrate-tutorials-to-table.ts           # dry run
 *   npx ts-node --transpile-only scripts/migrate-tutorials-to-table.ts --apply   # write
 *
 * - Maps each old `category` to a dashboard section (falls back to "introduction").
 * - Uploads base64 (data:) thumbnails to S3 under platform/tutorials/thumbnails/ and stores the URL.
 * - Imports tutorials whose video is a blob:/data:/empty URL as unpublished drafts, and lists them.
 * - Skips untouched legacy dummy entries and slugs already in the table, so it is safe to re-run.
 * - Leaves the platform_settings row in place as a backup; delete it by hand once verified.
 */
import "dotenv/config";
import { Prisma } from "@prisma/client";
import prisma from "../src/config/database";
import {
  LEGACY_TUTORIALS_SETTING_KEY,
  planLegacyMigration,
} from "../src/modules/platform/tutorials/tutorials.legacy-migration";
import { uploadTutorialObject } from "../src/modules/platform/tutorials/tutorials.storage";

async function main() {
  const apply = process.argv.includes("--apply");
  console.log(`[tutorials-migration] mode: ${apply ? "APPLY" : "dry run (pass --apply to write)"}`);

  const setting = await prisma.platformSettings.findUnique({
    where: { key: LEGACY_TUTORIALS_SETTING_KEY },
  });
  if (!setting?.value) {
    console.log("[tutorials-migration] No legacy catalogue found. Nothing to do.");
    return;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(setting.value);
  } catch (error) {
    throw new Error(`Legacy catalogue is not valid JSON: ${(error as Error).message}`);
  }

  const existing = await prisma.platformTutorial.findMany({ select: { slug: true } });
  const plan = planLegacyMigration(raw, existing.map((row) => row.slug));

  console.log(`[tutorials-migration] to import: ${plan.toInsert.length}, skipped: ${plan.skipped.length}`);
  for (const item of plan.toInsert) {
    console.log(
      `  + ${item.role.padEnd(7)} ${item.sectionKey.padEnd(16)} #${item.order} ${item.isPublished ? "published" : "DRAFT    "} ${item.title}` +
        (item.thumbnailDataUrl ? "  [base64 thumbnail -> S3]" : "")
    );
  }
  for (const skip of plan.skipped) console.log(`  - skipped ${skip.id} "${skip.title}": ${skip.reason}`);
  for (const warning of plan.warnings) console.warn(`  ! ${warning}`);

  if (!apply) return;

  for (const item of plan.toInsert) {
    let thumbnailUrl = item.thumbnailUrl;
    let thumbnailKey: string | null = null;
    if (item.thumbnailDataUrl) {
      try {
        const uploaded = await uploadTutorialObject({
          kind: "thumbnail",
          body: Buffer.from(item.thumbnailDataUrl.base64, "base64"),
          contentType: item.thumbnailDataUrl.contentType,
          fileName: `${item.slug}.jpg`,
        });
        thumbnailUrl = uploaded.publicUrl;
        thumbnailKey = uploaded.key;
      } catch (error) {
        console.warn(`  ! Could not upload thumbnail for "${item.title}"; imported without one.`, error);
      }
    }

    await prisma.platformTutorial.create({
      data: {
        slug: item.slug,
        title: item.title,
        summary: item.summary,
        role: item.role,
        sectionKey: item.sectionKey,
        order: item.order,
        difficulty: item.difficulty,
        featured: item.featured,
        videoUrl: item.videoUrl,
        thumbnailUrl,
        thumbnailKey,
        durationSec: item.durationSec,
        steps: item.steps as unknown as Prisma.InputJsonValue,
        keyTakeaways: item.keyTakeaways as unknown as Prisma.InputJsonValue,
        faqs: item.faqs ? (item.faqs as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        richTextGuide: item.richTextGuide,
        isPublished: item.isPublished,
      },
    });
    console.log(`  ✓ imported ${item.slug}`);
  }

  console.log(
    `[tutorials-migration] Done. The legacy "${LEGACY_TUTORIALS_SETTING_KEY}" row was kept as a backup.`
  );
}

main()
  .catch((error) => {
    console.error("[tutorials-migration] FAILED:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
