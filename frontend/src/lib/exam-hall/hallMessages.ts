import { hallErrorOf } from "./hallApi";

/** Short, actionable messages for Exam Hall Mode errors. */
export const hallErrorMessage = (error: unknown): string => {
  const { status, body, offline } = hallErrorOf(error);
  if (offline) return "No connection. Check the network and try again.";
  switch (body.code) {
    case "WRONG_ACCESS_CODE":
      return typeof body.attemptsLeft === "number" && body.attemptsLeft <= 2
        ? `That code is not correct or has expired. Check the board for the current code (${body.attemptsLeft} tries left).`
        : "That code is not correct or has expired. Check the board for the current code.";
    case "ACCESS_CODE_LOCKED":
      return "Too many wrong codes. Try again in 5 minutes or ask your invigilator.";
    case "STUDENT_CODE_MISMATCH":
      return "This student code doesn't match your account.";
    case "NO_LIVE_EXAM":
      return "No live supervised exam found for this student code.";
    case "ALREADY_TAKEN":
      return "You have already taken this exam.";
    case "EXAM_NOT_STARTED":
      return "This exam has not started yet.";
    case "EXAM_NOT_LIVE":
      return "This exam is not open right now.";
    case "NOT_ELIGIBLE":
      return body.message || "This exam is not available for you.";
    case "TOO_MANY_REQUESTS":
      return "Too many attempts. Please wait a moment and try again.";
    case "EXAM_SUBMITTED_DEVICE_SWITCH":
      return "This exam was started on another device, so it has been submitted.";
    default:
      if (status && status >= 500) return "The server is busy. Please try again in a moment.";
      return body.message || "Something went wrong. Please try again.";
  }
};

/** Retries a request on network errors / busy server (honouring Retry-After), not on real answers. */
export const withHallRetry = async <T>(fn: () => Promise<T>, attempts = 4): Promise<T> => {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const { status, body, offline } = hallErrorOf(error);
      const retryable = offline || status === 502 || status === 503 || status === 504;
      if (!retryable || i === attempts - 1) throw error;
      const waitMs = Math.max((body.retryAfterSeconds ?? 0) * 1000, 1000 * 2 ** i) + Math.random() * 500;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastError;
};
