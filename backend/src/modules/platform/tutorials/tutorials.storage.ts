import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import https from "https";
import type { Request, Response } from "express";
import {
  TUTORIAL_UPLOAD_PREFIX,
  TUTORIAL_UPLOAD_RULES,
  type TutorialUploadKind,
} from "./tutorials.schema";

/**
 * Bunny.net storage for tutorial videos and thumbnails uploaded by platform staff.
 * Objects live under `platform/tutorials/` in the Bunny storage zone and never count against
 * any school's storage quota.
 *
 * Bunny's storage API authenticates with the zone password, which must never reach the browser,
 * so uploads go through this server: `/upload-url` returns a short-lived signed URL pointing at
 * `PUT /api/platform/tutorials/upload/:token`, and that route streams the request body straight
 * to Bunny without buffering it in memory.
 */

const UPLOAD_TOKEN_TTL_SECONDS = 60 * 60;

interface BunnyConfig {
  zone: string;
  apiKey: string;
  host: string;
  publicBase: string;
}

function getBunnyConfig(): BunnyConfig {
  const zone = (process.env.BUNNY_STORAGE_ZONE_NAME || "").trim();
  const apiKey = (process.env.BUNNY_STORAGE_API_KEY || "").trim();
  const region = (process.env.BUNNY_STORAGE_REGION || "").trim();
  const pullZone = (process.env.BUNNY_PULL_ZONE_URL || "").trim();
  if (!zone || !apiKey || !pullZone) {
    throw Object.assign(
      new Error(
        "Video storage is not configured (BUNNY_STORAGE_ZONE_NAME, BUNNY_STORAGE_API_KEY and BUNNY_PULL_ZONE_URL are required)."
      ),
      { statusCode: 503 }
    );
  }
  const publicBase = (/^https?:\/\//i.test(pullZone) ? pullZone : `https://${pullZone}`).replace(/\/+$/, "");
  return {
    zone,
    apiKey,
    host: region ? `${region}.storage.bunnycdn.com` : "storage.bunnycdn.com",
    publicBase,
  };
}

/** Public CDN URL for an object key. */
export function buildTutorialPublicUrl(key: string): string {
  return `${getBunnyConfig().publicBase}/${key}`;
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

function newObjectKey(kind: TutorialUploadKind, fileName: string, contentType: string): string {
  return `${TUTORIAL_UPLOAD_PREFIX[kind]}${randomUUID()}-${safeFileName(fileName, contentType)}`;
}

/** Sends one request to the Bunny storage API and resolves with its status code and body. */
function bunnyRequest(
  method: "PUT" | "DELETE",
  key: string,
  options: { contentType?: string; contentLength?: number; body?: Buffer | Request } = {}
): Promise<{ status: number; body: string }> {
  const config = getBunnyConfig();
  const headers: Record<string, string | number> = { AccessKey: config.apiKey };
  if (options.contentType) headers["Content-Type"] = options.contentType;
  if (options.contentLength !== undefined) headers["Content-Length"] = options.contentLength;

  return new Promise((resolve, reject) => {
    const upstream = https.request(
      { hostname: config.host, path: encodeURI(`/${config.zone}/${key}`), method, headers },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
      }
    );
    upstream.on("error", reject);

    const body = options.body;
    if (!body) {
      upstream.end();
    } else if (Buffer.isBuffer(body)) {
      upstream.end(body);
    } else {
      // Browser cancelled or the connection dropped: abort the Bunny upload too.
      body.on("error", (error) => upstream.destroy(error));
      body.on("close", () => {
        if (!body.complete) upstream.destroy(new Error("Upload cancelled by client"));
      });
      body.pipe(upstream);
    }
  });
}

// ---------------------------------------------------------------------------
// Signed upload tokens
// ---------------------------------------------------------------------------
interface UploadTokenPayload {
  k: string; // object key
  t: string; // content type
  s: number; // exact size in bytes
  e: number; // expiry, unix seconds
}

function sign(data: string): string {
  return createHmac("sha256", `tutorial-upload:${getBunnyConfig().apiKey}`).update(data).digest("base64url");
}

function createUploadToken(payload: UploadTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

function readUploadToken(token: string): UploadTokenPayload | null {
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as UploadTokenPayload;
    if (typeof payload.e !== "number" || payload.e < Math.floor(Date.now() / 1000)) return null;
    if (typeof payload.k !== "string" || !isTutorialObjectKey(payload.k)) return null;
    return payload;
  } catch {
    return null;
  }
}

export interface TutorialUploadTarget {
  /** Path relative to the API base URL, e.g. `/platform/tutorials/upload/<token>`. */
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
  const key = newObjectKey(input.kind, input.fileName, input.contentType);
  const token = createUploadToken({
    k: key,
    t: input.contentType,
    s: input.size,
    e: Math.floor(Date.now() / 1000) + UPLOAD_TOKEN_TTL_SECONDS,
  });

  return {
    uploadUrl: `/platform/tutorials/upload/${token}`,
    key,
    publicUrl: buildTutorialPublicUrl(key),
    method: "PUT",
    headers: { "Content-Type": input.contentType },
    expiresIn: UPLOAD_TOKEN_TTL_SECONDS,
  };
}

/**
 * PUT /api/platform/tutorials/upload/:token
 * Streams the request body to Bunny. The signed token is the authorisation: it is only issued to
 * an authenticated tutorial editor and fixes the object key, content type and exact size.
 */
export async function handleTutorialUpload(req: Request, res: Response) {
  const payload = readUploadToken(String(req.params.token || ""));
  if (!payload) {
    return res.status(403).json({ success: false, message: "Upload link is invalid or has expired" });
  }

  const contentType = (req.headers["content-type"] || "").split(";")[0].trim();
  const contentLength = Number(req.headers["content-length"]);
  if (contentType !== payload.t) {
    return res.status(400).json({ success: false, message: "Content-Type does not match the upload link" });
  }
  if (!Number.isFinite(contentLength) || contentLength !== payload.s) {
    return res.status(400).json({ success: false, message: "File size does not match the upload link" });
  }

  try {
    const result = await bunnyRequest("PUT", payload.k, { contentType, contentLength, body: req });
    if (result.status < 200 || result.status >= 300) {
      console.error(`[tutorials.storage] Bunny upload failed (${result.status}):`, result.body);
      return res
        .status(502)
        .json({ success: false, message: `Video storage rejected the upload (${result.status})` });
    }
    return res.status(200).json({ success: true, data: { key: payload.k } });
  } catch (error) {
    if (res.headersSent || res.destroyed) return;
    console.error("[tutorials.storage] Bunny upload error:", error);
    return res.status(502).json({ success: false, message: "Could not reach video storage" });
  }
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

  try {
    getBunnyConfig();
  } catch (error) {
    console.error("[tutorials.storage] Cannot delete objects, storage not configured:", targets, error);
    return;
  }

  await Promise.all(
    targets.map(async (key) => {
      try {
        const result = await bunnyRequest("DELETE", key);
        if (result.status >= 300 && result.status !== 404) {
          console.error(`[tutorials.storage] Failed to delete ${key} (${result.status}):`, result.body);
        }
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
  const key = newObjectKey(input.kind, input.fileName, input.contentType);
  const result = await bunnyRequest("PUT", key, {
    contentType: input.contentType,
    contentLength: input.body.length,
    body: input.body,
  });
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Bunny.net storage returned ${result.status}: ${result.body}`);
  }
  return { key, publicUrl: buildTutorialPublicUrl(key) };
}
