import { Request, Response } from "express";
import { z, ZodError } from "zod";
import {
  TUTORIALS_NOT_READY_MESSAGE,
  TutorialService,
  TutorialServiceError,
} from "./tutorials.service";
import {
  CreateTutorialSchema,
  ListTutorialsQuerySchema,
  MoveTutorialSchema,
  PublishTutorialSchema,
  ReorderTutorialsSchema,
  TutorialIdParamSchema,
  TutorialUploadUrlSchema,
  UpdateTutorialSchema,
} from "./tutorials.schema";
import { createTutorialUploadUrl } from "./tutorials.storage";
import { createActivityLog } from "../logs/logs.controller";
import { handleError } from "../../../utils/error-handler";

type StaffRequest = Request & { staff?: { id: string; role: string } };

const DiscardUploadsSchema = z.object({
  keys: z.array(z.string().trim().min(1)).min(1).max(20),
});

/** Zod errors become a readable 400; everything else goes through the shared handler. */
function fail(res: Response, error: unknown, location: string) {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return res.status(400).json({
      success: false,
      message: first ? first.message : "Invalid request",
      errors: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }
  // Expected outcomes (not found, bad section, wrong key...): answer without a stack-trace log.
  if (error instanceof TutorialServiceError) {
    if (error.statusCode >= 500) console.warn(`[${location}] ${error.message}`);
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  // Table missing (migration not applied yet).
  if ((error as { code?: string } | null)?.code === "P2021") {
    console.warn(`[${location}] ${TUTORIALS_NOT_READY_MESSAGE}`);
    return res.status(503).json({ success: false, message: TUTORIALS_NOT_READY_MESSAGE });
  }
  return handleError(res, error, location);
}

async function logStaffAction(
  req: StaffRequest,
  action: string,
  entityId?: string,
  details?: Record<string, unknown>
) {
  if (req.staff) {
    await createActivityLog(req.staff.id, action, "PlatformTutorial", entityId, details ?? {});
  }
}

// ---------------------------------------------------------------------------
// Public (no auth): published tutorials only
// ---------------------------------------------------------------------------

/** GET /api/platform/tutorials?role=&sectionKey= */
export const listPublishedTutorials = async (req: Request, res: Response) => {
  try {
    const query = ListTutorialsQuerySchema.parse(req.query);
    const data = await TutorialService.list(query, { includeDrafts: false });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.listPublishedTutorials");
  }
};

/** GET /api/platform/tutorials/:id (id or slug) */
export const getPublishedTutorial = async (req: Request, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const data = await TutorialService.get(id, { includeDrafts: false });
    if (!data) return res.status(404).json({ success: false, message: "Tutorial not found" });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.getPublishedTutorial");
  }
};

// ---------------------------------------------------------------------------
// Console (platform staff): drafts included
// ---------------------------------------------------------------------------

/** GET /api/platform/tutorials/manage?role=&sectionKey=&published= */
export const listAllTutorials = async (req: Request, res: Response) => {
  try {
    const query = ListTutorialsQuerySchema.parse(req.query);
    const data = await TutorialService.list(query, { includeDrafts: true });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.listAllTutorials");
  }
};

/** GET /api/platform/tutorials/manage/:id */
export const getAnyTutorial = async (req: Request, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const data = await TutorialService.get(id, { includeDrafts: true });
    if (!data) return res.status(404).json({ success: false, message: "Tutorial not found" });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.getAnyTutorial");
  }
};

/** POST /api/platform/tutorials/manage */
export const createTutorial = async (req: StaffRequest, res: Response) => {
  try {
    const input = CreateTutorialSchema.parse(req.body);
    const data = await TutorialService.create(input, req.staff?.id ?? null);
    await logStaffAction(req, "CREATE_TUTORIAL", data.id, {
      title: data.title,
      role: data.role,
      sectionKey: data.sectionKey,
      isPublished: data.isPublished,
    });
    return res.status(201).json({ success: true, message: "Tutorial created", data });
  } catch (error) {
    return fail(res, error, "tutorials.createTutorial");
  }
};

/** PATCH /api/platform/tutorials/manage/:id */
export const updateTutorial = async (req: StaffRequest, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const input = UpdateTutorialSchema.parse(req.body);
    const data = await TutorialService.update(id, input);
    await logStaffAction(req, "UPDATE_TUTORIAL", data.id, { title: data.title });
    return res.status(200).json({ success: true, message: "Tutorial updated", data });
  } catch (error) {
    return fail(res, error, "tutorials.updateTutorial");
  }
};

/** PATCH /api/platform/tutorials/manage/:id/publish */
export const setTutorialPublished = async (req: StaffRequest, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const { isPublished } = PublishTutorialSchema.parse(req.body);
    const data = await TutorialService.setPublished(id, isPublished);
    await logStaffAction(req, isPublished ? "PUBLISH_TUTORIAL" : "UNPUBLISH_TUTORIAL", data.id, {
      title: data.title,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.setTutorialPublished");
  }
};

/** POST /api/platform/tutorials/manage/:id/move */
export const moveTutorial = async (req: StaffRequest, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const input = MoveTutorialSchema.parse(req.body);
    const data = await TutorialService.move(id, input);
    await logStaffAction(req, "MOVE_TUTORIAL", data.id, {
      role: data.role,
      sectionKey: data.sectionKey,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.moveTutorial");
  }
};

/** POST /api/platform/tutorials/manage/reorder */
export const reorderTutorials = async (req: StaffRequest, res: Response) => {
  try {
    const input = ReorderTutorialsSchema.parse(req.body);
    const data = await TutorialService.reorder(input);
    await logStaffAction(req, "REORDER_TUTORIALS", undefined, {
      role: input.role,
      sectionKey: input.sectionKey,
      count: input.orderedIds.length,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.reorderTutorials");
  }
};

/** DELETE /api/platform/tutorials/manage/:id */
export const deleteTutorial = async (req: StaffRequest, res: Response) => {
  try {
    const { id } = TutorialIdParamSchema.parse(req.params);
    const data = await TutorialService.remove(id);
    await logStaffAction(req, "DELETE_TUTORIAL", data.id);
    return res.status(200).json({ success: true, message: "Tutorial deleted", data });
  } catch (error) {
    return fail(res, error, "tutorials.deleteTutorial");
  }
};

/** POST /api/platform/tutorials/upload-url */
export const getTutorialUploadUrl = async (req: StaffRequest, res: Response) => {
  try {
    const input = TutorialUploadUrlSchema.parse(req.body);
    const data = await createTutorialUploadUrl(input);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.getTutorialUploadUrl");
  }
};

/** POST /api/platform/tutorials/upload-discard */
export const discardTutorialUploads = async (req: StaffRequest, res: Response) => {
  try {
    const { keys } = DiscardUploadsSchema.parse(req.body);
    const data = await TutorialService.discardUploads(keys);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error, "tutorials.discardTutorialUploads");
  }
};
