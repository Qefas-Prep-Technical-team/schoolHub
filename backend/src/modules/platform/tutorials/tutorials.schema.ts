import { z } from "zod";
import { isValidSectionKey, type TutorialRole } from "./tutorials.sections";

export const TUTORIAL_ROLES = ["ALL", "ADMIN", "TEACHER", "STUDENT", "PARENT"] as const;
export const TUTORIAL_DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"] as const;

export const TutorialRoleSchema = z.enum(TUTORIAL_ROLES);
export const TutorialDifficultySchema = z.enum(TUTORIAL_DIFFICULTIES);

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------
export type TutorialUploadKind = "video" | "thumbnail";

export const TUTORIAL_UPLOAD_PREFIX: Record<TutorialUploadKind, string> = {
  video: "platform/tutorials/videos/",
  thumbnail: "platform/tutorials/thumbnails/",
};

const MB = 1024 * 1024;

export const TUTORIAL_UPLOAD_RULES = {
  video: {
    contentTypes: ["video/mp4", "video/webm"] as readonly string[],
    maxBytes: 1024 * MB, // 1 GB
  },
  thumbnail: {
    contentTypes: ["image/jpeg", "image/webp"] as readonly string[],
    maxBytes: 2 * MB,
  },
  extensionFor(contentType: string): string {
    switch (contentType) {
      case "video/mp4":
        return "mp4";
      case "video/webm":
        return "webm";
      case "image/webp":
        return "webp";
      default:
        return "jpg";
    }
  },
};

export const TutorialUploadUrlSchema = z
  .object({
    kind: z.enum(["video", "thumbnail"]),
    fileName: z.string().trim().min(1, "fileName is required").max(255),
    contentType: z.string().trim().toLowerCase(),
    size: z.number().int().positive("size must be a positive number of bytes"),
  })
  .superRefine((value, ctx) => {
    const rules = TUTORIAL_UPLOAD_RULES[value.kind];
    if (!rules.contentTypes.includes(value.contentType)) {
      ctx.addIssue({
        code: "custom",
        path: ["contentType"],
        message: `Unsupported ${value.kind} type "${value.contentType}". Allowed: ${rules.contentTypes.join(", ")}`,
      });
    }
    if (value.size > rules.maxBytes) {
      ctx.addIssue({
        code: "custom",
        path: ["size"],
        message: `${value.kind === "video" ? "Video" : "Thumbnail"} is too large (max ${Math.round(
          rules.maxBytes / MB
        )} MB)`,
      });
    }
  });

export type TutorialUploadUrlInput = z.infer<typeof TutorialUploadUrlSchema>;

// ---------------------------------------------------------------------------
// Tutorials
// ---------------------------------------------------------------------------
export const TutorialStepSchema = z.object({
  title: z.string().trim().min(1, "Step title is required"),
  description: z.string().trim().min(1, "Step description is required"),
  tips: z.string().optional(),
});

export const TutorialFaqSchema = z.object({
  q: z.string().trim().min(1, "Question is required"),
  a: z.string().trim().min(1, "Answer is required"),
});

/**
 * Media URLs must be real, shareable addresses: http(s), or a site-relative path for bundled
 * images. `blob:` and `data:` URLs only exist in the uploader's own tab, so they are refused.
 */
const mediaUrl = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value), {
      message: `${label} must be an http(s) URL. Upload the file instead of using a local blob: or data: URL.`,
    });

const objectKey = (kind: TutorialUploadKind) =>
  z
    .string()
    .trim()
    .refine((value) => value.startsWith(TUTORIAL_UPLOAD_PREFIX[kind]) && !value.includes(".."), {
      message: `Invalid ${kind} storage key`,
    });

const tutorialFields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  summary: z.string().trim().min(1, "Summary is required").max(2000),
  role: TutorialRoleSchema,
  sectionKey: z.string().trim().min(1, "Section is required").max(64),
  difficulty: TutorialDifficultySchema,
  featured: z.boolean(),
  videoUrl: mediaUrl("Video URL"),
  videoKey: objectKey("video").nullable(),
  thumbnailUrl: mediaUrl("Thumbnail URL").nullable(),
  thumbnailKey: objectKey("thumbnail").nullable(),
  durationSec: z.number().int().min(0).max(60 * 60 * 24).nullable(),
  steps: z.array(TutorialStepSchema).max(100),
  keyTakeaways: z.array(z.string().trim().min(1)).max(50),
  faqs: z.array(TutorialFaqSchema).max(50).nullable(),
  richTextGuide: z.string().max(200_000).nullable(),
  isPublished: z.boolean(),
};

function refineSection(value: { role?: TutorialRole; sectionKey?: string }, ctx: z.RefinementCtx) {
  if (value.role && value.sectionKey && !isValidSectionKey(value.role, value.sectionKey)) {
    ctx.addIssue({
      code: "custom",
      path: ["sectionKey"],
      message: `"${value.sectionKey}" is not a section of the ${value.role} dashboard`,
    });
  }
}

export const CreateTutorialSchema = z
  .object({
    ...tutorialFields,
    difficulty: tutorialFields.difficulty.default("Beginner"),
    featured: tutorialFields.featured.default(false),
    videoKey: tutorialFields.videoKey.optional().default(null),
    thumbnailUrl: tutorialFields.thumbnailUrl.optional().default(null),
    thumbnailKey: tutorialFields.thumbnailKey.optional().default(null),
    durationSec: tutorialFields.durationSec.optional().default(null),
    steps: tutorialFields.steps.default([]),
    keyTakeaways: tutorialFields.keyTakeaways.default([]),
    faqs: tutorialFields.faqs.optional().default(null),
    richTextGuide: tutorialFields.richTextGuide.optional().default(null),
    isPublished: tutorialFields.isPublished.default(false),
  })
  .superRefine(refineSection);

export const UpdateTutorialSchema = z.object(tutorialFields).partial().superRefine(refineSection);

export const ReorderTutorialsSchema = z.object({
  role: TutorialRoleSchema,
  sectionKey: z.string().trim().min(1).max(64),
  orderedIds: z.array(z.string().trim().min(1)).min(1).max(500),
});

export const MoveTutorialSchema = z.object({
  role: TutorialRoleSchema.optional(),
  sectionKey: z.string().trim().min(1).max(64),
});

export const PublishTutorialSchema = z.object({
  isPublished: z.boolean(),
});

const booleanQuery = z.enum(["true", "false"]).transform((value) => value === "true");

export const ListTutorialsQuerySchema = z.object({
  role: TutorialRoleSchema.optional(),
  sectionKey: z.string().trim().min(1).max(64).optional(),
  published: booleanQuery.optional(),
});

export const TutorialIdParamSchema = z.object({
  id: z.string().trim().min(1).max(200),
});

export type CreateTutorialInput = z.infer<typeof CreateTutorialSchema>;
export type UpdateTutorialInput = z.infer<typeof UpdateTutorialSchema>;
export type ReorderTutorialsInput = z.infer<typeof ReorderTutorialsSchema>;
export type MoveTutorialInput = z.infer<typeof MoveTutorialSchema>;
export type ListTutorialsQuery = z.infer<typeof ListTutorialsQuerySchema>;
export type TutorialStep = z.infer<typeof TutorialStepSchema>;
export type TutorialFaq = z.infer<typeof TutorialFaqSchema>;
export type TutorialDifficulty = (typeof TUTORIAL_DIFFICULTIES)[number];

/** Shape returned by the API. Storage keys and the creator id are only included for staff. */
export interface TutorialDto {
  id: string;
  slug: string;
  title: string;
  summary: string;
  role: TutorialRole;
  sectionKey: string;
  order: number;
  difficulty: TutorialDifficulty;
  featured: boolean;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSec: number | null;
  steps: TutorialStep[];
  keyTakeaways: string[];
  faqs: TutorialFaq[] | null;
  richTextGuide: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  videoKey?: string | null;
  thumbnailKey?: string | null;
  createdBy?: string | null;
}

/** Legacy catalogue item stored as JSON in platform_settings (migration input only). */
export const LegacyTutorialItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().optional(),
  title: z.string().min(1),
  summary: z.string().default(""),
  role: TutorialRoleSchema.catch("ALL"),
  category: z.string().optional(),
  duration: z.string().optional(),
  videoUrl: z.string().default(""),
  thumbnail: z.string().optional(),
  featured: z.boolean().optional(),
  difficulty: TutorialDifficultySchema.catch("Beginner"),
  steps: z.array(TutorialStepSchema).catch([]),
  keyTakeaways: z.array(z.string()).catch([]),
  faqs: z.array(TutorialFaqSchema).optional().catch(undefined),
  richTextGuide: z.string().nullable().optional(),
  order: z.number().int().optional(),
  isPublished: z.boolean().optional(),
});

export type LegacyTutorialItem = z.infer<typeof LegacyTutorialItemSchema>;
