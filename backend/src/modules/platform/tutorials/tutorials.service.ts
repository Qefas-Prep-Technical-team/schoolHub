import { Prisma, type PlatformTutorial } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import {
  type CreateTutorialInput,
  type ListTutorialsQuery,
  type MoveTutorialInput,
  type ReorderTutorialsInput,
  type TutorialDto,
  type TutorialFaq,
  type TutorialStep,
  type UpdateTutorialInput,
} from "./tutorials.schema";
import { isValidSectionKey, type TutorialRole } from "./tutorials.sections";
import {
  buildTutorialPublicUrl,
  deleteTutorialObjects,
  isTutorialObjectKey,
} from "./tutorials.storage";

export class TutorialServiceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "TutorialServiceError";
  }
}

/** Generates a clean, URL-safe slug from a tutorial title. */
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

const ORDER_BY: Prisma.PlatformTutorialOrderByWithRelationInput[] = [
  { order: "asc" },
  { createdAt: "asc" },
];

function asArray<T>(value: Prisma.JsonValue | null): T[] {
  return Array.isArray(value) ? (value as unknown as T[]) : [];
}

export function toTutorialDto(row: PlatformTutorial, includeInternal: boolean): TutorialDto {
  const dto: TutorialDto = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    role: row.role,
    sectionKey: row.sectionKey,
    order: row.order,
    difficulty: row.difficulty,
    featured: row.featured,
    videoUrl: row.videoUrl,
    thumbnailUrl: row.thumbnailUrl,
    durationSec: row.durationSec,
    steps: asArray<TutorialStep>(row.steps),
    keyTakeaways: asArray<string>(row.keyTakeaways),
    faqs: row.faqs === null ? null : asArray<TutorialFaq>(row.faqs),
    richTextGuide: row.richTextGuide,
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
  if (includeInternal) {
    dto.videoKey = row.videoKey;
    dto.thumbnailKey = row.thumbnailKey;
    dto.createdBy = row.createdBy;
  }
  return dto;
}

function assertSection(role: TutorialRole, sectionKey: string): void {
  if (!isValidSectionKey(role, sectionKey)) {
    throw new TutorialServiceError(
      `"${sectionKey}" is not a section of the ${role} dashboard`,
      400
    );
  }
}

/** A stored object key must belong to the tutorials prefix and match the URL it is saved with. */
function assertMediaKey(kind: "video" | "thumbnail", url: string | null, key: string | null): void {
  if (!key) return;
  if (!isTutorialObjectKey(key, kind)) {
    throw new TutorialServiceError(`Invalid ${kind} storage key`, 400);
  }
  if (url !== buildTutorialPublicUrl(key)) {
    throw new TutorialServiceError(`The ${kind} URL does not match its uploaded file`, 400);
  }
}

export const TUTORIALS_NOT_READY_MESSAGE =
  "Tutorials are not set up on this server yet: run `npx prisma generate` and apply the " +
  "20261209000000_add_platform_tutorials migration.";

/**
 * The tutorials model delegate. Missing when the Prisma client was generated before the
 * PlatformTutorial model existed; reported as 503 instead of crashing with a TypeError.
 */
function tutorialTable(): typeof prisma.platformTutorial {
  const table = (prisma as { platformTutorial?: typeof prisma.platformTutorial }).platformTutorial;
  if (!table) throw new TutorialServiceError(TUTORIALS_NOT_READY_MESSAGE, 503);
  return table;
}

/** Builds the role filter: a dashboard role also sees tutorials meant for every role. */
function roleFilter(role: TutorialRole | undefined): Prisma.PlatformTutorialWhereInput {
  if (!role) return {};
  if (role === "ALL") return { role: "ALL" };
  return { role: { in: [role, "ALL"] } };
}

async function uniqueSlug(title: string, excludeId?: string): Promise<string> {
  const base = generateTutorialSlug(title);
  const taken = await withRetry(
    () =>
      tutorialTable().findMany({
        where: {
          slug: { startsWith: base },
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { slug: true },
      }),
    "TutorialService_uniqueSlug"
  );
  const used = new Set(taken.map((row) => row.slug));
  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

async function nextOrder(role: TutorialRole, sectionKey: string): Promise<number> {
  const result = await withRetry(
    () =>
      tutorialTable().aggregate({
        where: { role, sectionKey },
        _max: { order: true },
      }),
    "TutorialService_nextOrder"
  );
  return (result._max.order ?? -1) + 1;
}

async function findByIdOrSlug(idOrSlug: string): Promise<PlatformTutorial | null> {
  const target = decodeURIComponent(idOrSlug).trim();
  return withRetry(
    () =>
      tutorialTable().findFirst({
        where: { OR: [{ id: target }, { slug: target.toLowerCase() }] },
      }),
    "TutorialService_findByIdOrSlug"
  );
}

async function requireTutorial(idOrSlug: string): Promise<PlatformTutorial> {
  const row = await findByIdOrSlug(idOrSlug);
  if (!row) throw new TutorialServiceError("Tutorial not found", 404);
  return row;
}

function jsonOrNull(value: TutorialFaq[] | null): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value === null ? Prisma.DbNull : (value as unknown as Prisma.InputJsonValue);
}

export class TutorialService {
  /**
   * Lists tutorials in section order. Public callers only ever get published tutorials;
   * `includeDrafts` is for authenticated platform staff.
   */
  static async list(
    query: ListTutorialsQuery,
    options: { includeDrafts: boolean }
  ): Promise<TutorialDto[]> {
    const where: Prisma.PlatformTutorialWhereInput = {
      ...roleFilter(query.role),
      ...(query.sectionKey ? { sectionKey: query.sectionKey } : {}),
    };
    if (!options.includeDrafts) {
      where.isPublished = true;
    } else if (query.published !== undefined) {
      where.isPublished = query.published;
    }

    const rows = await withRetry(
      () => tutorialTable().findMany({ where, orderBy: ORDER_BY }),
      "TutorialService_list"
    );
    return rows.map((row) => toTutorialDto(row, options.includeDrafts));
  }

  /** Single tutorial by id or slug. Drafts are hidden unless `includeDrafts`. */
  static async get(idOrSlug: string, options: { includeDrafts: boolean }): Promise<TutorialDto | null> {
    const row = await findByIdOrSlug(idOrSlug);
    if (!row) return null;
    if (!row.isPublished && !options.includeDrafts) return null;
    return toTutorialDto(row, options.includeDrafts);
  }

  static async create(input: CreateTutorialInput, staffId: string | null): Promise<TutorialDto> {
    assertSection(input.role, input.sectionKey);
    assertMediaKey("video", input.videoUrl, input.videoKey);
    assertMediaKey("thumbnail", input.thumbnailUrl, input.thumbnailKey);

    const slug = await uniqueSlug(input.title);
    const order = await nextOrder(input.role, input.sectionKey);

    const row = await withRetry(
      () =>
        tutorialTable().create({
          data: {
            slug,
            title: input.title,
            summary: input.summary,
            role: input.role,
            sectionKey: input.sectionKey,
            order,
            difficulty: input.difficulty,
            featured: input.featured,
            videoUrl: input.videoUrl,
            videoKey: input.videoKey,
            thumbnailUrl: input.thumbnailUrl,
            thumbnailKey: input.thumbnailKey,
            durationSec: input.durationSec,
            steps: input.steps as unknown as Prisma.InputJsonValue,
            keyTakeaways: input.keyTakeaways as unknown as Prisma.InputJsonValue,
            faqs: jsonOrNull(input.faqs),
            richTextGuide: input.richTextGuide,
            isPublished: input.isPublished,
            createdBy: staffId,
          },
        }),
      "TutorialService_create"
    );
    return toTutorialDto(row, true);
  }

  static async update(idOrSlug: string, input: UpdateTutorialInput): Promise<TutorialDto> {
    const existing = await requireTutorial(idOrSlug);

    const role = input.role ?? existing.role;
    const sectionKey = input.sectionKey ?? existing.sectionKey;
    assertSection(role, sectionKey);

    // Media: a new URL replaces the old file (and its key); otherwise the stored key is kept.
    const videoUrl = input.videoUrl ?? existing.videoUrl;
    const videoKey =
      input.videoUrl !== undefined && input.videoUrl !== existing.videoUrl
        ? input.videoKey ?? null
        : input.videoKey !== undefined
          ? input.videoKey
          : existing.videoKey;
    const thumbnailUrl = input.thumbnailUrl !== undefined ? input.thumbnailUrl : existing.thumbnailUrl;
    const thumbnailKey =
      input.thumbnailUrl !== undefined && input.thumbnailUrl !== existing.thumbnailUrl
        ? input.thumbnailKey ?? null
        : input.thumbnailKey !== undefined
          ? input.thumbnailKey
          : existing.thumbnailKey;
    assertMediaKey("video", videoUrl, videoKey);
    assertMediaKey("thumbnail", thumbnailUrl, thumbnailKey);

    const sectionChanged = role !== existing.role || sectionKey !== existing.sectionKey;
    const data: Prisma.PlatformTutorialUpdateInput = {
      role,
      sectionKey,
      videoUrl,
      videoKey,
      thumbnailUrl,
      thumbnailKey,
    };
    if (sectionChanged) data.order = await nextOrder(role, sectionKey);
    if (input.title !== undefined) {
      data.title = input.title;
      if (input.title !== existing.title) data.slug = await uniqueSlug(input.title, existing.id);
    }
    if (input.summary !== undefined) data.summary = input.summary;
    if (input.difficulty !== undefined) data.difficulty = input.difficulty;
    if (input.featured !== undefined) data.featured = input.featured;
    if (input.durationSec !== undefined) data.durationSec = input.durationSec;
    if (input.steps !== undefined) data.steps = input.steps as unknown as Prisma.InputJsonValue;
    if (input.keyTakeaways !== undefined) {
      data.keyTakeaways = input.keyTakeaways as unknown as Prisma.InputJsonValue;
    }
    if (input.faqs !== undefined) data.faqs = jsonOrNull(input.faqs);
    if (input.richTextGuide !== undefined) data.richTextGuide = input.richTextGuide;
    if (input.isPublished !== undefined) data.isPublished = input.isPublished;

    const row = await withRetry(
      () => tutorialTable().update({ where: { id: existing.id }, data }),
      "TutorialService_update"
    );

    await deleteTutorialObjects([
      existing.videoKey && existing.videoKey !== videoKey ? existing.videoKey : null,
      existing.thumbnailKey && existing.thumbnailKey !== thumbnailKey ? existing.thumbnailKey : null,
    ]);

    return toTutorialDto(row, true);
  }

  static async setPublished(idOrSlug: string, isPublished: boolean): Promise<TutorialDto> {
    const existing = await requireTutorial(idOrSlug);
    const row = await withRetry(
      () => tutorialTable().update({ where: { id: existing.id }, data: { isPublished } }),
      "TutorialService_setPublished"
    );
    return toTutorialDto(row, true);
  }

  /** Moves a tutorial to the end of another section (optionally for another role). */
  static async move(idOrSlug: string, input: MoveTutorialInput): Promise<TutorialDto> {
    const existing = await requireTutorial(idOrSlug);
    const role = input.role ?? existing.role;
    assertSection(role, input.sectionKey);
    if (role === existing.role && input.sectionKey === existing.sectionKey) {
      return toTutorialDto(existing, true);
    }
    const order = await nextOrder(role, input.sectionKey);
    const row = await withRetry(
      () =>
        tutorialTable().update({
          where: { id: existing.id },
          data: { role, sectionKey: input.sectionKey, order },
        }),
      "TutorialService_move"
    );
    return toTutorialDto(row, true);
  }

  /**
   * Sets the order of the tutorials shown in one section of one role's tab, in a single
   * transaction. The list may include role-ALL tutorials, since those appear in every role's
   * matching section.
   */
  static async reorder(input: ReorderTutorialsInput): Promise<TutorialDto[]> {
    assertSection(input.role, input.sectionKey);
    const ids = Array.from(new Set(input.orderedIds));
    const rows = await withRetry(
      () => tutorialTable().findMany({ where: { id: { in: ids } } }),
      "TutorialService_reorder_find"
    );
    if (rows.length !== ids.length) {
      throw new TutorialServiceError("Some tutorials in the new order no longer exist", 404);
    }
    const outside = rows.find(
      (row) =>
        row.sectionKey !== input.sectionKey ||
        (input.role !== "ALL" && row.role !== input.role && row.role !== "ALL") ||
        (input.role === "ALL" && row.role !== "ALL")
    );
    if (outside) {
      throw new TutorialServiceError(`"${outside.title}" is not in this section`, 400);
    }

    await withRetry(
      () =>
        prisma.$transaction(
          ids.map((id, index) =>
            tutorialTable().update({ where: { id }, data: { order: index } })
          )
        ),
      "TutorialService_reorder"
    );

    return this.list(
      { role: input.role, sectionKey: input.sectionKey },
      { includeDrafts: true }
    );
  }

  static async remove(idOrSlug: string): Promise<{ id: string }> {
    const existing = await requireTutorial(idOrSlug);
    await withRetry(
      () => tutorialTable().delete({ where: { id: existing.id } }),
      "TutorialService_remove"
    );
    await deleteTutorialObjects([existing.videoKey, existing.thumbnailKey]);
    return { id: existing.id };
  }

  /**
   * Deletes uploaded objects the editor abandoned (upload replaced or editor cancelled).
   * Keys still referenced by any tutorial are kept.
   */
  static async discardUploads(keys: string[]): Promise<{ deleted: string[] }> {
    const candidates = Array.from(new Set(keys.filter((key) => isTutorialObjectKey(key))));
    if (candidates.length === 0) return { deleted: [] };
    const referenced = await withRetry(
      () =>
        tutorialTable().findMany({
          where: {
            OR: [{ videoKey: { in: candidates } }, { thumbnailKey: { in: candidates } }],
          },
          select: { videoKey: true, thumbnailKey: true },
        }),
      "TutorialService_discardUploads"
    );
    const inUse = new Set(referenced.flatMap((row) => [row.videoKey, row.thumbnailKey]));
    const deleted = candidates.filter((key) => !inUse.has(key));
    await deleteTutorialObjects(deleted);
    return { deleted };
  }
}
