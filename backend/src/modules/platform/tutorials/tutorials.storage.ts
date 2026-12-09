import { randomUUID } from "crypto";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3Client } from "../../upload/services/s3-upload.service";
import {
  TUTORIAL_UPLOAD_PREFIX,
  TUTORIAL_UPLOAD_RULES,
  type TutorialUploadKind,
} from "./tutorials.schema";

/**
 * S3 storage for tutorial videos and thumbnails uploaded by platform staff.
 * Objects live under `platform/tutorials/` and never count against any school's storage quota.
 */

const PRESIGNED_URL_TTL_SECONDS = 60 * 60;

function getBucket(): string {
  const bucket = process.env.AWS_S3_BUCKET_NAME;
  if (!bucket) {
    throw Object.assign(new Error("Video storage is not configured (AWS_S3_BUCKET_NAME is missing)."), {
      statusCode: 503,
    });
  }
  return bucket;
}

/**
 * Public URL for an object key. AWS_S3_PUBLIC_BASE_URL (e.g. a CloudFront domain or a local
 * S3-compatible server) overrides the default virtual-hosted S3 URL used elsewhere in the app.
 */
export function buildTutorialPublicUrl(key: string): string {
  const base = process.env.AWS_S3_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (base) return `${base}/${key}`;
  const region = process.env.AWS_REGION || "us-east-1";
  return `https://${getBucket()}.s3.${region}.amazonaws.com/${key}`;
}

export function isTutorialObjectKey(key: string, kind?: TutorialUploadKind): boolean {
  if (key.includes("..")) return false;
  if (kind) return key.startsWith(TUTORIAL_UPLOAD_PREFIX[kind]);
  return key.startsWith(TUTORIAL_UPLOAD_PREFIX.video) || key.startsWith(TUTORIAL_UPLOAD_PREFIX.thumbnail);
}

function safeFileName(fileName: string, contentType: string): string {
  const cleaned = fileName
    .normalize("NFKD")
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9.\-_]/g, "")
    .replace(/^[.-]+/, "")
    .slice(-80);
  if (cleaned) return cleaned;
  return `file.${TUTORIAL_UPLOAD_RULES.extensionFor(contentType)}`;
}

export interface TutorialUploadTarget {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresIn: number;
}

export async function createTutorialUploadUrl(input: {
  kind: TutorialUploadKind;
  fileName: string;
  contentType: string;
  size: number;
}): Promise<TutorialUploadTarget> {
  const bucket = getBucket();
  const key = `${TUTORIAL_UPLOAD_PREFIX[input.kind]}${randomUUID()}-${safeFileName(
    input.fileName,
    input.contentType
  )}`;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: input.contentType,
    ContentLength: input.size,
    CacheControl: "public, max-age=31536000, immutable",
  });

  const uploadUrl = await getSignedUrl(getS3Client(), command, {
    expiresIn: PRESIGNED_URL_TTL_SECONDS,
  });

  return {
    uploadUrl,
    key,
    publicUrl: buildTutorialPublicUrl(key),
    method: "PUT",
    headers: { "Content-Type": input.contentType },
    expiresIn: PRESIGNED_URL_TTL_SECONDS,
  };
}

/**
 * Deletes tutorial objects. Keys outside `platform/tutorials/` are ignored so this can never
 * remove school files. Failures are logged, not thrown: a leftover object must not block the
 * database change that made it unused.
 */
export async function deleteTutorialObjects(keys: Array<string | null | undefined>): Promise<void> {
  const targets = Array.from(
    new Set(keys.filter((key): key is string => Boolean(key) && isTutorialObjectKey(key as string)))
  );
  if (targets.length === 0) return;

  let bucket: string;
  try {
    bucket = getBucket();
  } catch (error) {
    console.error("[tutorials.storage] Cannot delete objects, storage not configured:", targets, error);
    return;
  }

  const s3 = getS3Client();
  await Promise.all(
    targets.map(async (key) => {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      } catch (error) {
        console.error(`[tutorials.storage] Failed to delete ${key}:`, error);
      }
    })
  );
}

/**
 * Server-side upload, used only by the one-time catalogue migration to move legacy base64
 * thumbnails out of the database.
 */
export async function uploadTutorialObject(input: {
  kind: TutorialUploadKind;
  body: Buffer;
  contentType: string;
  fileName: string;
}): Promise<{ key: string; publicUrl: string }> {
  const bucket = getBucket();
  const key = `${TUTORIAL_UPLOAD_PREFIX[input.kind]}${randomUUID()}-${safeFileName(
    input.fileName,
    input.contentType
  )}`;
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: input.body,
      ContentType: input.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return { key, publicUrl: buildTutorialPublicUrl(key) };
}
