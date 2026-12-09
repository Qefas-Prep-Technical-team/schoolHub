import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ROLE_SECTION_KEYS,
  TUTORIAL_DASHBOARD_ROLES,
  getAllowedSectionKeys,
  isValidSectionKey,
  mapLegacyCategoryToSection,
} from "../src/modules/platform/tutorials/tutorials.sections";
import {
  CreateTutorialSchema,
  UpdateTutorialSchema,
} from "../src/modules/platform/tutorials/tutorials.schema";

const FRONTEND_SECTIONS_FILE = path.resolve(
  __dirname,
  "../../frontend/src/lib/navigation/roleSections.ts"
);

const ROLE_HELPERS: Record<string, string> = {
  ADMIN: "admin",
  TEACHER: "teacher",
  STUDENT: "student",
  PARENT: "parent",
};

/**
 * Reads the section keys straight out of the frontend source: each role's
 * `<ROLE>_DASHBOARD_SECTIONS` array calls its helper as `helper("key", ...)`, and every role
 * starts with the two Getting Started keys.
 */
function readFrontendKeys(): Record<string, string[]> {
  const source = fs.readFileSync(FRONTEND_SECTIONS_FILE, "utf8");
  const gettingStarted = Array.from(
    source
      .slice(source.indexOf("function gettingStartedSections"), source.indexOf("// ADMIN"))
      .matchAll(/key: "([a-z0-9-]+)"/g),
    (m) => m[1]
  );
  const result: Record<string, string[]> = {};
  for (const role of TUTORIAL_DASHBOARD_ROLES) {
    const start = source.indexOf(`export const ${role}_DASHBOARD_SECTIONS`);
    assert.ok(start >= 0, `frontend is missing ${role}_DASHBOARD_SECTIONS`);
    const end = source.indexOf("];", start);
    const block = source.slice(start, end);
    const helper = ROLE_HELPERS[role];
    const keys = Array.from(block.matchAll(new RegExp(`${helper}\\("([a-z0-9-]+)"`, "g")), (m) => m[1]);
    result[role] = [...gettingStarted, ...keys];
  }
  return result;
}

test("backend section keys match the frontend roleSections, in order", () => {
  const frontend = readFrontendKeys();
  for (const role of TUTORIAL_DASHBOARD_ROLES) {
    assert.deepEqual(
      [...ROLE_SECTION_KEYS[role]],
      frontend[role],
      `${role} keys differ: update backend/src/modules/platform/tutorials/tutorials.sections.ts`
    );
  }
});

test("each role starts with the Getting Started sections and has no duplicate keys", () => {
  for (const role of TUTORIAL_DASHBOARD_ROLES) {
    const keys = ROLE_SECTION_KEYS[role];
    assert.deepEqual(keys.slice(0, 2), ["introduction", "register-login"]);
    assert.equal(new Set(keys).size, keys.length, `${role} has duplicate keys`);
  }
});

test("section keys are validated per role; role ALL accepts any role's key", () => {
  assert.equal(isValidSectionKey("TEACHER", "exams"), true);
  assert.equal(isValidSectionKey("TEACHER", "finance"), false, "finance is admin-only");
  assert.equal(isValidSectionKey("PARENT", "behavior"), true);
  assert.equal(isValidSectionKey("STUDENT", "behavior"), false);
  assert.equal(isValidSectionKey("ALL", "finance"), true);
  assert.equal(isValidSectionKey("ALL", "behavior"), true);
  assert.equal(isValidSectionKey("ALL", "not-a-section"), false);
  assert.ok(getAllowedSectionKeys("ADMIN").has("introduction"));
});

const validCreate = {
  title: "Create a CBT exam",
  summary: "Build and publish an exam.",
  role: "TEACHER",
  sectionKey: "exams",
  videoUrl: "https://bucket.s3.us-east-1.amazonaws.com/platform/tutorials/videos/a.mp4",
};

test("create schema rejects a section that is not on the role's sidebar", () => {
  assert.equal(CreateTutorialSchema.safeParse(validCreate).success, true);
  const result = CreateTutorialSchema.safeParse({ ...validCreate, sectionKey: "finance" });
  assert.equal(result.success, false);
  assert.match(result.error!.issues[0].message, /not a section of the TEACHER dashboard/);
  assert.deepEqual(result.error!.issues[0].path, ["sectionKey"]);
});

test("create schema defaults to an unpublished draft", () => {
  const parsed = CreateTutorialSchema.parse(validCreate);
  assert.equal(parsed.isPublished, false);
  assert.equal(parsed.videoKey, null);
  assert.equal(parsed.thumbnailUrl, null);
});

test("blob: and data: media URLs are refused", () => {
  assert.equal(
    CreateTutorialSchema.safeParse({ ...validCreate, videoUrl: "blob:http://localhost:3000/abc" }).success,
    false
  );
  assert.equal(
    CreateTutorialSchema.safeParse({ ...validCreate, thumbnailUrl: "data:image/jpeg;base64,AAAA" }).success,
    false
  );
  assert.equal(
    CreateTutorialSchema.safeParse({ ...validCreate, thumbnailUrl: "//evil.example/x.jpg" }).success,
    false
  );
});

test("storage keys must use the tutorials prefix", () => {
  assert.equal(
    CreateTutorialSchema.safeParse({ ...validCreate, videoKey: "schools/abc/file.mp4" }).success,
    false
  );
  assert.equal(
    CreateTutorialSchema.safeParse({
      ...validCreate,
      videoKey: "platform/tutorials/videos/../../schools/x.mp4",
    }).success,
    false
  );
});

test("update schema checks the section only when role and section are both sent", () => {
  assert.equal(UpdateTutorialSchema.safeParse({ sectionKey: "finance" }).success, true);
  assert.equal(UpdateTutorialSchema.safeParse({ role: "PARENT", sectionKey: "finance" }).success, false);
});

test("legacy categories map to sensible sections", () => {
  assert.equal(mapLegacyCategoryToSection("TEACHER", "Assessments"), "exams");
  assert.equal(mapLegacyCategoryToSection("PARENT", "Academics"), "exams");
  assert.equal(mapLegacyCategoryToSection("ADMIN", "Communication"), "communication");
  assert.equal(mapLegacyCategoryToSection("STUDENT", "Communication"), "messages");
  assert.equal(mapLegacyCategoryToSection("ADMIN", "Billing"), "subscription");
  assert.equal(mapLegacyCategoryToSection("ADMIN", "Setup"), "introduction");
  assert.equal(mapLegacyCategoryToSection("ALL", "General"), "introduction");
  assert.equal(mapLegacyCategoryToSection("TEACHER", undefined), "introduction");
});
