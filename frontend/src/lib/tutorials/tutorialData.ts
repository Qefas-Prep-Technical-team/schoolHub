import { platformClient } from "@/lib/api/platformClient";
import {
  findRoleSection,
  getAllRoleSections,
  isDashboardRole,
  type DashboardRole,
  type RoleSection,
} from "@/lib/navigation/roleSections";

/**
 * Tutorials library data layer.
 *
 * Public API (`/platform/tutorials`) only ever returns published tutorials. The console uses
 * `/platform/tutorials/manage` (platform staff token) which also returns drafts.
 * Videos and thumbnails are uploaded straight to S3 with presigned URLs from
 * `/platform/tutorials/upload-url`; only their public URLs are stored.
 */

export type UserRoleCategory = "ALL" | DashboardRole;
export type TutorialDifficulty = "Beginner" | "Intermediate" | "Advanced";

export interface TutorialStep {
  title: string;
  description: string;
  tips?: string;
}

export interface TutorialFaq {
  q: string;
  a: string;
}

export interface TutorialItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  role: UserRoleCategory;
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
  /** Supports LaTeX formulas, numbered lists, bullet points, indentation and spacing. */
  richTextGuide: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  /** Staff-only fields (console API). */
  videoKey?: string | null;
  thumbnailKey?: string | null;
}

/** Body for creating / updating a tutorial from the console. */
export interface TutorialInput {
  title: string;
  summary: string;
  role: UserRoleCategory;
  sectionKey: string;
  difficulty: TutorialDifficulty;
  featured: boolean;
  videoUrl: string;
  videoKey: string | null;
  thumbnailUrl: string | null;
  thumbnailKey: string | null;
  durationSec: number | null;
  steps: TutorialStep[];
  keyTakeaways: string[];
  faqs: TutorialFaq[] | null;
  richTextGuide: string | null;
  isPublished: boolean;
}

export type TutorialUploadKind = "video" | "thumbnail";

export interface TutorialUploadTarget {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresIn: number;
}

export const TUTORIAL_UPLOAD_LIMITS: Record<
  TutorialUploadKind,
  { contentTypes: string[]; maxBytes: number; label: string }
> = {
  video: { contentTypes: ["video/mp4", "video/webm"], maxBytes: 1024 * 1024 * 1024, label: "MP4 or WebM, up to 1 GB" },
  thumbnail: { contentTypes: ["image/jpeg", "image/webp"], maxBytes: 2 * 1024 * 1024, label: "JPEG or WebP, up to 2 MB" },
};

export const DEFAULT_TUTORIAL_THUMBNAIL = "/image/backgroundSchool.jpg";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Generates a clean, URL-safe slug from a tutorial title (preview only; the server decides). */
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

export function getTutorialSlug(item: Pick<TutorialItem, "id" | "slug">): string {
  return item.slug?.trim() || item.id;
}

/** 320 → "5:20", 3723 → "1:02:03". */
export function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function getYouTubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i
  );
  return match ? match[1] : null;
}

export function getYouTubeThumbnail(url: string): string | null {
  const id = getYouTubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** Thumbnail to display: stored URL, else the YouTube poster, else the default image. */
export function resolveTutorialThumbnail(item: Pick<TutorialItem, "thumbnailUrl" | "videoUrl">): string {
  return item.thumbnailUrl || getYouTubeThumbnail(item.videoUrl) || DEFAULT_TUTORIAL_THUMBNAIL;
}

/** Section a tutorial belongs to, looked up for a role (role-ALL tutorials use any role's section). */
export function getTutorialSection(
  item: Pick<TutorialItem, "role" | "sectionKey">,
  viewRole?: DashboardRole
): RoleSection | undefined {
  const role = viewRole ?? (isDashboardRole(item.role) ? item.role : undefined);
  if (role) return findRoleSection(role, item.sectionKey);
  return getAllRoleSections().find((section) => section.key === item.sectionKey);
}

function unwrap<T>(envelope: ApiEnvelope<T> | undefined, fallbackMessage: string): T {
  if (envelope?.success) return envelope.data;
  throw new Error(envelope?.message || fallbackMessage);
}

/** Readable message from an axios error. */
export function getTutorialErrorMessage(error: unknown, fallback: string): string {
  const maybe = error as { response?: { data?: { message?: string } }; message?: string };
  return maybe?.response?.data?.message || maybe?.message || fallback;
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export async function fetchPublishedTutorials(role?: DashboardRole): Promise<TutorialItem[]> {
  const res = await platformClient.get<ApiEnvelope<TutorialItem[]>>("/platform/tutorials", {
    params: role ? { role } : undefined,
  });
  return unwrap(res.data, "Failed to load tutorials");
}

export async function fetchPublishedTutorial(idOrSlug: string): Promise<TutorialItem | null> {
  try {
    const res = await platformClient.get<ApiEnvelope<TutorialItem>>(
      `/platform/tutorials/${encodeURIComponent(idOrSlug)}`
    );
    return unwrap(res.data, "Tutorial not found");
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 404) return null;
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Console (platform staff)
// ---------------------------------------------------------------------------

const MANAGE = "/platform/tutorials/manage";

export async function fetchAllTutorials(): Promise<TutorialItem[]> {
  const res = await platformClient.get<ApiEnvelope<TutorialItem[]>>(MANAGE);
  return unwrap(res.data, "Failed to load tutorials");
}

export async function createTutorial(input: TutorialInput): Promise<TutorialItem> {
  const res = await platformClient.post<ApiEnvelope<TutorialItem>>(MANAGE, input);
  return unwrap(res.data, "Failed to create tutorial");
}

export async function updateTutorial(id: string, input: Partial<TutorialInput>): Promise<TutorialItem> {
  const res = await platformClient.patch<ApiEnvelope<TutorialItem>>(
    `${MANAGE}/${encodeURIComponent(id)}`,
    input
  );
  return unwrap(res.data, "Failed to update tutorial");
}

export async function setTutorialPublished(id: string, isPublished: boolean): Promise<TutorialItem> {
  const res = await platformClient.patch<ApiEnvelope<TutorialItem>>(
    `${MANAGE}/${encodeURIComponent(id)}/publish`,
    { isPublished }
  );
  return unwrap(res.data, "Failed to change publish state");
}

export async function moveTutorial(
  id: string,
  target: { role?: UserRoleCategory; sectionKey: string }
): Promise<TutorialItem> {
  const res = await platformClient.post<ApiEnvelope<TutorialItem>>(
    `${MANAGE}/${encodeURIComponent(id)}/move`,
    target
  );
  return unwrap(res.data, "Failed to move tutorial");
}

export async function reorderTutorials(input: {
  role: UserRoleCategory;
  sectionKey: string;
  orderedIds: string[];
}): Promise<TutorialItem[]> {
  const res = await platformClient.post<ApiEnvelope<TutorialItem[]>>(`${MANAGE}/reorder`, input);
  return unwrap(res.data, "Failed to reorder tutorials");
}

export async function deleteTutorial(id: string): Promise<void> {
  const res = await platformClient.delete<ApiEnvelope<{ id: string }>>(
    `${MANAGE}/${encodeURIComponent(id)}`
  );
  unwrap(res.data, "Failed to delete tutorial");
}

export async function requestTutorialUploadUrl(input: {
  kind: TutorialUploadKind;
  fileName: string;
  contentType: string;
  size: number;
}): Promise<TutorialUploadTarget> {
  const res = await platformClient.post<ApiEnvelope<TutorialUploadTarget>>(
    "/platform/tutorials/upload-url",
    input
  );
  return unwrap(res.data, "Could not start the upload");
}

/** Best effort: removes uploaded files the editor no longer uses. */
export async function discardTutorialUploads(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await platformClient.post("/platform/tutorials/upload-discard", { keys });
  } catch {
    // Leftover objects are harmless; never block the editor on cleanup.
  }
}

/**
 * PUTs a file to the signed upload URL with progress and cancellation. XHR is used because
 * fetch() cannot report upload progress.
 */
export function uploadFileToPresignedUrl(
  target: TutorialUploadTarget,
  file: Blob,
  options: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {}
): Promise<void> {
  const apiBase = (platformClient.defaults.baseURL || "").replace(/\/+$/, "");
  const resolvedUrl = /^https?:\/\//i.test(target.uploadUrl)
    ? target.uploadUrl
    : `${apiBase}${target.uploadUrl.startsWith("/") ? "" : "/"}${target.uploadUrl}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(target.method, resolvedUrl);
    Object.entries(target.headers).forEach(([name, value]) => xhr.setRequestHeader(name, value));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Upload failed: network error or server unreachable"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    if (options.signal) {
      if (options.signal.aborted) {
        reject(new DOMException("Upload cancelled", "AbortError"));
        return;
      }
      options.signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });
}
