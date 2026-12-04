import { Response } from "express";
import fs from "fs";

/** Seconds a client should wait before retrying after a connection-pool timeout (P2024). */
export const POOL_TIMEOUT_RETRY_AFTER_SECONDS = "2";

/**
 * A centralized error handler that logs the error securely to the console
 * with a timestamp and location, while returning a sanitized response to the frontend.
 *
 * @param res - The Express response object
 * @param error - The error object caught in the try/catch block
 * @param location - A string describing where the error occurred (e.g. "student.controller.ts -> createStudent")
 */
export const handleError = (res: Response, error: unknown, location: string) => {
  const timestamp = new Date().toISOString();

  console.error(`\n======================================================`);
  console.error(`[${timestamp}] ERROR in ${location}`);
  console.error(`======================================================`);

  // Async append: a synchronous write per error blocks the event loop during error storms.
  const appendLog = (line: string) => {
    fs.promises.appendFile("error-log.txt", line + "\n").catch(() => {});
  };

  if (error instanceof Error) {
    console.error(error.stack || error.message);
    appendLog(error.stack || error.message);
  } else {
    console.error(error);
    appendLog(JSON.stringify(error));
  }
  console.error(`======================================================\n`);

  let statusCode = 500;
  let errorMessage = "An unexpected error occurred. Please try again later.";

  const errObj = error as {
    statusCode?: number;
    code?: string;
    detectedRole?: string;
    correctPortal?: string;
  } | null;

  if (error instanceof Error) {
    if (error.name.includes("Prisma") || error.message.toLowerCase().includes("prisma")) {
      if (
        error.message.includes("connection pool") ||
        error.message.includes("timed out") ||
        error.message.includes("connect to the database")
      ) {
        statusCode = 503;
        errorMessage = "Network issue: Unable to connect to the database. Please try again.";
      }
    } else {
      statusCode = typeof errObj?.statusCode === "number" ? errObj.statusCode : 400;
      errorMessage = error.message;
    }
  }

  const responsePayload: Record<string, unknown> = {
    success: false,
    message: errorMessage,
  };

  if (errObj?.code) {
    responsePayload.code = errObj.code;
  }
  if (errObj?.detectedRole) {
    responsePayload.detectedRole = errObj.detectedRole;
  }
  if (errObj?.correctPortal) {
    responsePayload.correctPortal = errObj.correctPortal;
  }

  const finalStatus = errObj?.code === "WRONG_PORTAL" ? 403 : statusCode;

  // Pool exhausted (P2024): tell clients to back off briefly instead of retrying immediately.
  if (errObj?.code === "P2024") {
    res.setHeader("Retry-After", POOL_TIMEOUT_RETRY_AFTER_SECONDS);
  }

  return res.status(finalStatus).json(responsePayload);
};
