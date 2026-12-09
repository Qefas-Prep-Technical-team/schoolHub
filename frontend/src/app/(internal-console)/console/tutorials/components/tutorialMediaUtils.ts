/**
 * Browser-side helpers for the tutorial editor: read a video's duration, capture candidate
 * thumbnail frames, and compress images before upload.
 *
 * Frames from an uploaded file are captured from a local object URL (`URL.createObjectURL`),
 * which is same-origin, so the canvas is never tainted. Frames from a pasted URL only work when
 * that server sends CORS headers; otherwise `captureVideoFrames` rejects with `CorsFrameError`.
 */

export class CorsFrameError extends Error {
  constructor() {
    super("This video's server does not allow frame capture (CORS). Upload a custom thumbnail instead.");
    this.name = "CorsFrameError";
  }
}

const LOAD_TIMEOUT_MS = 15000;

function loadVideo(src: string, crossOrigin: boolean): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    if (crossOrigin) video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Timed out reading the video"));
    }, LOAD_TIMEOUT_MS);
    const cleanup = () => {
      window.clearTimeout(timer);
      video.onloadeddata = null;
      video.onerror = null;
    };
    video.onloadeddata = () => {
      cleanup();
      resolve(video);
    };
    video.onerror = () => {
      cleanup();
      reject(crossOrigin ? new CorsFrameError() : new Error("This file could not be read as a video"));
    };
    video.src = src;
  });
}

function releaseVideo(video: HTMLVideoElement) {
  video.pause();
  video.removeAttribute("src");
  video.load();
}

/** Duration (seconds, rounded) and size of a video, read from its metadata only. */
export async function readVideoMetadata(
  src: string
): Promise<{ durationSec: number | null; width: number; height: number }> {
  const video = await loadVideo(src, false);
  try {
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null;
    return { durationSec: duration, width: video.videoWidth, height: video.videoHeight };
  } finally {
    releaseVideo(video);
  }
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Timed out seeking the video")), LOAD_TIMEOUT_MS);
    video.onseeked = () => {
      window.clearTimeout(timer);
      video.onseeked = null;
      // Give the browser one paint tick to decode the seeked frame before canvas drawImage
      window.requestAnimationFrame(() => resolve());
    };
    video.currentTime = time;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Captures frames at the given fractions of the duration (e.g. [0.1, 0.35, 0.6]) as JPEG
 * blobs scaled to at most `maxWidth` pixels wide.
 */
export async function captureVideoFrames(
  src: string,
  fractions: number[],
  options: { crossOrigin?: boolean; maxWidth?: number } = {}
): Promise<Blob[]> {
  const video = await loadVideo(src, Boolean(options.crossOrigin));
  try {
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const maxWidth = options.maxWidth ?? 1280;
    const scale = Math.min(1, maxWidth / (video.videoWidth || maxWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((video.videoWidth || 1280) * scale));
    canvas.height = Math.max(1, Math.round((video.videoHeight || 720) * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser");

    const frames: Blob[] = [];
    for (const fraction of fractions) {
      await seek(video, Math.min(duration - 0.05, Math.max(0, duration * fraction)));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      let blob: Blob | null;
      try {
        blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
      } catch {
        throw new CorsFrameError();
      }
      if (!blob) throw new CorsFrameError();
      frames.push(blob);
    }
    return frames;
  } catch (error) {
    // A tainted canvas throws a SecurityError from toBlob/getImageData.
    if (error instanceof DOMException && error.name === "SecurityError") throw new CorsFrameError();
    throw error;
  } finally {
    releaseVideo(video);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be read"));
    img.src = src;
  });
}

/**
 * Resizes an image to at most `maxWidth` wide and encodes it as WebP (JPEG where the browser
 * cannot encode WebP), aiming to stay under `maxBytes`.
 */
export async function compressImage(
  source: Blob,
  options: { maxWidth?: number; maxBytes?: number } = {}
): Promise<Blob> {
  const maxWidth = options.maxWidth ?? 1280;
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const url = URL.createObjectURL(source);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.7, 0.55]) {
      const webp = await canvasToBlob(canvas, "image/webp", quality);
      const blob = webp && webp.type === "image/webp" ? webp : await canvasToBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= maxBytes) return blob;
    }
    throw new Error("The thumbnail is still over 2 MB after compression. Try a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** "5:20" or "1:02:03" → seconds. */
export function parseDurationInput(value: string): number | null {
  const parts = value.trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}
