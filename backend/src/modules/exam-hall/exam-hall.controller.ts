import { Request, Response } from "express";
import { sendHallError } from "./hall-errors";
import {
  EXAM_SESSION_HEADER,
  deviceHashFromRequest,
  optionalLoggedInUser,
  verifyPreviousSession,
} from "./exam-session";
import {
  deviceChangeStatusService,
  enterExamService,
  getHallAttemptService,
  getHallPaperSetService,
  identifyStudentService,
  liveExamsForStudentService,
  resumeSessionService,
  saveHallAnswersBatchService,
  submitHallAttemptService,
  submitHallPaperService,
} from "./exam-hall.service";
import {
  approveDeviceRequestService,
  extendAllService,
  extendAttemptService,
  forceSubmitAttemptService,
  getCodeBoardService,
  getRosterService,
  rejectDeviceRequestService,
  resetCodeService,
  updateHallSettingsService,
} from "./exam-hall-admin.service";

/** Client IP for soft rate limits. The app does not set trust proxy, so read the first forwarded hop. */
const clientIp = (req: Request): string => {
  const forwarded = req.header("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return (first || req.ip || req.socket.remoteAddress || "unknown").slice(0, 64);
};

const userAgent = (req: Request) => String(req.header("user-agent") || "").slice(0, 300);

const noStore = (res: Response) => res.setHeader("Cache-Control", "no-store");

const param = (req: Request, name: string) => String(req.params[name] || "");

// ─── Student: entry (no normal login required) ───────────────────────────────

export const identify = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await identifyStudentService({
      studentCode: req.body?.studentCode,
      ip: clientIp(req),
      loggedIn: optionalLoggedInUser(req),
    });
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.identify");
  }
};

export const enter = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await enterExamService({
      examId: param(req, "examId"),
      studentCode: req.body?.studentCode,
      accessCode: req.body?.accessCode,
      deviceSecret: req.header("x-exam-device") || req.body?.deviceSecret,
      ip: clientIp(req),
      userAgent: userAgent(req),
      loggedIn: optionalLoggedInUser(req),
    });
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.enter");
  }
};

export const resumeSession = async (req: Request, res: Response) => {
  try {
    noStore(res);
    // The previous session token (even if expired) only says which attempt to check;
    // the device secret is what proves this is the right device.
    const previous = verifyPreviousSession(req.header(EXAM_SESSION_HEADER));
    const data = await resumeSessionService({ previousSession: previous, deviceHash: deviceHashFromRequest(req) });
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.resumeSession");
  }
};

export const deviceChangeStatus = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await deviceChangeStatusService({
      examId: param(req, "examId"),
      requestId: param(req, "requestId"),
      deviceHash: deviceHashFromRequest(req),
      ip: clientIp(req),
    });
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.deviceChangeStatus");
  }
};

// ─── Student: exam session ───────────────────────────────────────────────────

export const paperSet = async (req: Request, res: Response) => {
  try {
    const data = await getHallPaperSetService(req.examSession!);
    // Same for the whole attempt and contains no answers: let the browser keep it briefly.
    res.setHeader("Cache-Control", "private, max-age=300");
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.paperSet");
  }
};

export const attemptState = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await getHallAttemptService(req.examSession!);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.attemptState");
  }
};

export const saveAnswersBatch = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await saveHallAnswersBatchService(req.examSession!, req.body?.answers);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.saveAnswersBatch");
  }
};

export const submitPaper = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await submitHallPaperService(req.examSession!, param(req, "paperId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.submitPaper");
  }
};

export const submitAttempt = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await submitHallAttemptService(req.examSession!, req.body?.answers);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.submitAttempt");
  }
};

// ─── Student: normal login ───────────────────────────────────────────────────

export const liveForMe = async (req: Request, res: Response) => {
  try {
    noStore(res);
    if (req.user?.userType !== "STUDENT") return res.json({ success: true, data: { liveExams: [], lock: null } });
    const data = await liveExamsForStudentService(req.user.id);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.liveForMe");
  }
};

// ─── Invigilator ─────────────────────────────────────────────────────────────

const invigilator = (req: Request) => (req.user ? { id: req.user.id as string, userType: String(req.user.userType) } : undefined);

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const data = await updateHallSettingsService(invigilator(req)!, param(req, "examId"), req.body || {});
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.updateSettings");
  }
};

export const codeBoard = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await getCodeBoardService(invigilator(req)!, param(req, "examId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.codeBoard");
  }
};

export const resetCode = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const data = await resetCodeService(invigilator(req)!, param(req, "examId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.resetCode");
  }
};

export const roster = async (req: Request, res: Response) => {
  try {
    noStore(res);
    const since = typeof req.query.since === "string" ? req.query.since : undefined;
    const data = await getRosterService(invigilator(req)!, param(req, "examId"), since);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.roster");
  }
};

export const approveRequest = async (req: Request, res: Response) => {
  try {
    const data = await approveDeviceRequestService(invigilator(req)!, param(req, "examId"), param(req, "requestId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.approveRequest");
  }
};

export const rejectRequest = async (req: Request, res: Response) => {
  try {
    const data = await rejectDeviceRequestService(invigilator(req)!, param(req, "examId"), param(req, "requestId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.rejectRequest");
  }
};

export const forceSubmit = async (req: Request, res: Response) => {
  try {
    const data = await forceSubmitAttemptService(invigilator(req)!, param(req, "examId"), param(req, "attemptId"));
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.forceSubmit");
  }
};

export const extendAttempt = async (req: Request, res: Response) => {
  try {
    const data = await extendAttemptService(
      invigilator(req)!,
      param(req, "examId"),
      param(req, "attemptId"),
      req.body?.minutes,
    );
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.extendAttempt");
  }
};

export const extendAll = async (req: Request, res: Response) => {
  try {
    const data = await extendAllService(invigilator(req)!, param(req, "examId"), req.body?.minutes);
    return res.json({ success: true, data });
  } catch (error) {
    return sendHallError(res, error, "examHall.extendAll");
  }
};
