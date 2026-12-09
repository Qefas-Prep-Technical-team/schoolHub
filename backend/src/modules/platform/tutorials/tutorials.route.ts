import { Router } from "express";
import {
  createTutorial,
  deleteTutorial,
  discardTutorialUploads,
  getAnyTutorial,
  getPublishedTutorial,
  getTutorialUploadUrl,
  listAllTutorials,
  listPublishedTutorials,
  moveTutorial,
  reorderTutorials,
  setTutorialPublished,
  updateTutorial,
} from "./tutorials.controller";
import { handleTutorialUpload } from "./tutorials.storage";
import { authenticatePlatformStaff, authorizePlatformRole } from "../../../middleware/platformAuthMiddleware";

/** Platform roles allowed to upload and edit tutorials. Deleting stays with OWNER / TECH_ADMIN. */
export const TUTORIAL_EDITOR_ROLES = ["OWNER", "TECH_ADMIN", "SUPPORT_AGENT"];
export const TUTORIAL_DELETE_ROLES = ["OWNER", "TECH_ADMIN"];

const router = Router();

/**
 * CONSOLE ROUTES (platform staff only). Mounted before the public `/:id` route so that
 * `/manage` is never read as a tutorial id.
 */
const manage = Router();
manage.use(authenticatePlatformStaff);
manage.get("/", listAllTutorials);
manage.post("/", authorizePlatformRole(TUTORIAL_EDITOR_ROLES), createTutorial);
manage.post("/reorder", authorizePlatformRole(TUTORIAL_EDITOR_ROLES), reorderTutorials);
manage.get("/:id", getAnyTutorial);
manage.patch("/:id", authorizePlatformRole(TUTORIAL_EDITOR_ROLES), updateTutorial);
manage.patch("/:id/publish", authorizePlatformRole(TUTORIAL_EDITOR_ROLES), setTutorialPublished);
manage.post("/:id/move", authorizePlatformRole(TUTORIAL_EDITOR_ROLES), moveTutorial);
manage.delete("/:id", authorizePlatformRole(TUTORIAL_DELETE_ROLES), deleteTutorial);
router.use("/manage", manage);

router.post(
  "/upload-url",
  authenticatePlatformStaff,
  authorizePlatformRole(TUTORIAL_EDITOR_ROLES),
  getTutorialUploadUrl
);
/** Receives the file itself. Authorised by the signed token from `/upload-url`, not a session. */
router.put("/upload/:token", handleTutorialUpload);
router.post(
  "/upload-discard",
  authenticatePlatformStaff,
  authorizePlatformRole(TUTORIAL_EDITOR_ROLES),
  discardTutorialUploads
);

/**
 * PUBLIC ROUTES (no auth): only published tutorials are ever returned.
 */
router.get("/", listPublishedTutorials);
router.get("/:id", getPublishedTutorial);

export default router;
