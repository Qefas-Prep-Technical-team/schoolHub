import crypto from "crypto";

/**
 * Exam Hall Mode crypto helpers (docs/EXAM_HALL_MODE.md, Section 6).
 *
 * Access codes are HOTP values of the exam's secret and the current 10-minute window, so they
 * rotate on their own, need no database write, and every backend instance computes the same code.
 */

export const CODE_WINDOW_MS = 10 * 60 * 1000;
/** The previous window's code is still accepted for this long after a rotation. */
export const PREVIOUS_CODE_GRACE_MS = 60 * 1000;

export const generateAccessCodeSecret = (): string => crypto.randomBytes(32).toString("base64");

export const windowIndex = (nowMs: number) => Math.floor(nowMs / CODE_WINDOW_MS);

/** RFC 4226 HOTP, 6 digits. */
export const accessCodeForWindow = (secret: string, counter: number): string => {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", Buffer.from(secret, "base64")).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
};

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

/** Current window's code, or the previous window's code within PREVIOUS_CODE_GRACE_MS of a rotation. */
export const verifyAccessCode = (secret: string, code: string, nowMs: number = Date.now()): boolean => {
  const clean = String(code || "").replace(/\D/g, "");
  if (clean.length !== 6) return false;
  const w = windowIndex(nowMs);
  if (safeEqual(accessCodeForWindow(secret, w), clean)) return true;
  const sinceRotation = nowMs - w * CODE_WINDOW_MS;
  return sinceRotation < PREVIOUS_CODE_GRACE_MS && safeEqual(accessCodeForWindow(secret, w - 1), clean);
};

/** What the Hall Screen shows: the current code and the next one, so it can switch without a request. */
export const accessCodeBoard = (secret: string, nowMs: number = Date.now()) => {
  const w = windowIndex(nowMs);
  return {
    current: {
      code: accessCodeForWindow(secret, w),
      validFrom: new Date(w * CODE_WINDOW_MS).toISOString(),
      validUntil: new Date((w + 1) * CODE_WINDOW_MS).toISOString(),
    },
    next: {
      code: accessCodeForWindow(secret, w + 1),
      validFrom: new Date((w + 1) * CODE_WINDOW_MS).toISOString(),
      validUntil: new Date((w + 2) * CODE_WINDOW_MS).toISOString(),
    },
    serverNow: new Date(nowMs).toISOString(),
  };
};

// ─── Device secrets ──────────────────────────────────────────────────────────

const DEVICE_SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newDeviceSecret = (): string => crypto.randomBytes(32).toString("base64url");

export const isValidDeviceSecret = (value: unknown): value is string =>
  typeof value === "string" && DEVICE_SECRET_PATTERN.test(value);

/** Only this hash is stored or put in tokens; the device secret itself never leaves the device after issue. */
export const hashDeviceSecret = (secret: string): string =>
  crypto.createHash("sha256").update(secret).digest("hex");

export const deviceHashesMatch = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && safeEqual(a, b);
