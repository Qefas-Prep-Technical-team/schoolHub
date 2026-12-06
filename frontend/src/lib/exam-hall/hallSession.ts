import Cookies from "js-cookie";

/**
 * Exam Hall Mode device state (docs/EXAM_HALL_MODE.md, 7.4).
 *
 * - qefas_exam_device: the device secret (server keeps only its hash). Identifies this device.
 * - qefas_exam:        the exam session token for the attempt running on this device.
 *
 * Both are cookies on the shared domain (NEXT_PUBLIC_EXAM_COOKIE_DOMAIN, e.g. ".qefashub.com") so
 * www, the apex and school subdomains all see them, and the Next.js middleware can send this
 * device back to the exam from any page. They are sent to the API as headers, not as API cookies,
 * so they work whatever host the API runs on.
 */

export const EXAM_SESSION_COOKIE = "qefas_exam";
export const EXAM_DEVICE_COOKIE = "qefas_exam_device";

const DEVICE_COOKIE_DAYS = 7;
const SESSION_COOKIE_DAYS = 1;

const cookieDomain = (): string | undefined => {
  if (typeof window === "undefined") return undefined;
  const configured = (process.env.NEXT_PUBLIC_EXAM_COOKIE_DOMAIN || "").trim();
  if (!configured) return undefined;
  const bare = configured.replace(/^\./, "");
  const host = window.location.hostname;
  // Only use the shared domain when this page is actually on it (e.g. not on localhost).
  return host === bare || host.endsWith(`.${bare}`) ? configured : undefined;
};

const cookieOptions = (days: number): Cookies.CookieAttributes => ({
  expires: days,
  path: "/",
  sameSite: "lax",
  secure: typeof window !== "undefined" && window.location.protocol === "https:",
  domain: cookieDomain(),
});

export const getDeviceSecret = (): string | null => Cookies.get(EXAM_DEVICE_COOKIE) || null;

export const setDeviceSecret = (secret: string) => {
  Cookies.set(EXAM_DEVICE_COOKIE, secret, cookieOptions(DEVICE_COOKIE_DAYS));
};

export const getExamSessionToken = (): string | null => Cookies.get(EXAM_SESSION_COOKIE) || null;

export const setExamSessionToken = (token: string) => {
  Cookies.set(EXAM_SESSION_COOKIE, token, cookieOptions(SESSION_COOKIE_DAYS));
};

/** Ends the exam on this device: the middleware stops redirecting here. The device secret stays. */
export const clearExamSession = () => {
  Cookies.remove(EXAM_SESSION_COOKIE, { path: "/", domain: cookieDomain() });
  Cookies.remove(EXAM_SESSION_COOKIE, { path: "/" });
};

export interface ExamSessionPayload {
  sub: string;
  examId: string;
  attemptId: string;
  exp: number;
}

/** Reads (does not verify) the token payload; the server is the authority. */
export const decodeExamSession = (token: string | null | undefined): ExamSessionPayload | null => {
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    if (!json?.examId || !json?.attemptId || typeof json.exp !== "number") return null;
    return json as ExamSessionPayload;
  } catch {
    return null;
  }
};

/** The exam session on this device, if it has not expired. */
export const currentExamSession = (): ExamSessionPayload | null => {
  const payload = decodeExamSession(getExamSessionToken());
  if (!payload) return null;
  return payload.exp * 1000 > Date.now() ? payload : null;
};

// ─── Server clock offset ─────────────────────────────────────────────────────

const OFFSET_KEY = "qefas_exam_server_offset";

/** serverNow - clientNow, so the timer is right even if the device clock is wrong. */
export const recordServerTime = (serverNowIso: string | undefined | null) => {
  if (!serverNowIso || typeof window === "undefined") return;
  const serverMs = Date.parse(serverNowIso);
  if (!Number.isFinite(serverMs)) return;
  try {
    sessionStorage.setItem(OFFSET_KEY, String(serverMs - Date.now()));
  } catch {
    // ignore storage errors
  }
};

export const serverOffsetMs = (): number => {
  if (typeof window === "undefined") return 0;
  try {
    const v = Number(sessionStorage.getItem(OFFSET_KEY));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
};

/** Current time on the server's clock. */
export const serverNowMs = () => Date.now() + serverOffsetMs();

// ─── Entry hand-off between /exam and /exam/[examId] ─────────────────────────

const ENTRY_KEY = "qefas_exam_entry";

/** Keeps the student code typed on /exam for the next screen (never put in the URL). */
export const rememberEntryStudentCode = (studentCode: string) => {
  try {
    sessionStorage.setItem(ENTRY_KEY, studentCode);
  } catch {
    // ignore
  }
};

export const takeEntryStudentCode = (): string => {
  try {
    return sessionStorage.getItem(ENTRY_KEY) || "";
  } catch {
    return "";
  }
};

const BLOCKED_KEY = "qefas_exam_device_request";

export const rememberDeviceRequest = (examId: string, requestId: string) => {
  try {
    sessionStorage.setItem(BLOCKED_KEY, JSON.stringify({ examId, requestId }));
  } catch {
    // ignore
  }
};

export const getDeviceRequest = (examId: string): string | null => {
  try {
    const raw = sessionStorage.getItem(BLOCKED_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.examId === examId ? parsed.requestId : null;
  } catch {
    return null;
  }
};
