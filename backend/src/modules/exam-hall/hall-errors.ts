import { Response } from "express";
import { handleError } from "../../utils/error-handler";

/**
 * Expected Hall Mode outcomes (wrong code, exam on another device, already taken...).
 * They are answered directly with their status and code and are not logged as server errors.
 */
export class HallError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "HallError";
  }
}

export const sendHallError = (res: Response, error: unknown, location: string) => {
  if (error instanceof HallError) {
    if (error.statusCode === 429 && typeof error.extra.retryAfterSeconds === "number") {
      res.setHeader("Retry-After", String(error.extra.retryAfterSeconds));
    }
    return res.status(error.statusCode).json({
      success: false,
      code: error.code,
      message: error.message,
      ...error.extra,
    });
  }
  return handleError(res, error, location);
};

export const HALL_MESSAGES = {
  noLiveExam: "No live supervised exam found for this student code.",
  wrongCode: "That code is not correct or has expired. Check the board for the current code.",
  askInvigilator: "Ask your admin or invigilator for the exam's one-time code.",
  alreadyTaken: "You have already taken this exam.",
  otherDevice: "Your exam is running on another device. Ask your invigilator.",
  codeMismatch: "This student code doesn't match your account.",
  locked: "Too many wrong codes. Try again in 5 minutes or ask your invigilator.",
} as const;
