import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseDataUrl,
  parseLegacyDuration,
  planLegacyMigration,
} from "../src/modules/platform/tutorials/tutorials.legacy-migration";
import { DEFAULT_TUTORIALS } from "../src/modules/platform/tutorials/tutorials.defaults";

const base = {
  summary: "Summary",
  difficulty: "Beginner",
  steps: [],
  keyTakeaways: [],
};

test("plans legacy items into sections, drafts blob videos and extracts base64 thumbnails", () => {
  const raw = [
    {
      ...base,
      id: "t1",
      title: "Build a CBT exam",
      role: "TEACHER",
      category: "Assessments",
      duration: "5:20",
      videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
      thumbnail: "data:image/jpeg;base64,/9j/4AAQ",
    },
    {
      ...base,
      id: "t2",
      title: "Local upload",
      role: "ADMIN",
      category: "Setup",
      videoUrl: "blob:http://localhost:3000/123",
      thumbnail: "/image/backgroundSchool.jpg",
    },
    {
      ...base,
      id: "t3",
      title: "Second exam guide",
      role: "TEACHER",
      category: "Assessments",
      videoUrl: "https://cdn.example.com/v.mp4",
      isPublished: false,
    },
    { id: "broken" },
  ];

  const plan = planLegacyMigration(raw, []);
  assert.equal(plan.toInsert.length, 3);
  assert.equal(plan.skipped.length, 1);

  const [exam, local, second] = plan.toInsert;
  assert.equal(exam.sectionKey, "exams");
  assert.equal(exam.order, 0);
  assert.equal(exam.durationSec, 320);
  assert.equal(exam.isPublished, true);
  assert.equal(exam.thumbnailUrl, null);
  assert.deepEqual(exam.thumbnailDataUrl, { contentType: "image/jpeg", base64: "/9j/4AAQ" });

  assert.equal(local.sectionKey, "introduction");
  assert.equal(local.isPublished, false, "blob: video must be a draft");
  assert.equal(local.thumbnailUrl, "/image/backgroundSchool.jpg");
  assert.ok(plan.warnings.some((w) => w.includes("Local upload")));

  assert.equal(second.order, 1, "second item in the same section goes after the first");
  assert.equal(second.isPublished, false);
});

test("skips untouched legacy dummies and slugs already migrated", () => {
  const dummy = DEFAULT_TUTORIALS[0];
  const plan = planLegacyMigration(
    [
      dummy,
      { ...base, id: "x", title: "Already Here", role: "ALL", videoUrl: "https://a.b/c.mp4" },
    ],
    ["already-here"]
  );
  assert.equal(plan.toInsert.length, 0);
  assert.deepEqual(
    plan.skipped.map((s) => s.reason.split(" ")[0]),
    ["untouched", "slug"]
  );
});

test("duration and data URL parsing", () => {
  assert.equal(parseLegacyDuration("1:02:03"), 3723);
  assert.equal(parseLegacyDuration("abc"), null);
  assert.equal(parseLegacyDuration(undefined), null);
  assert.equal(parseDataUrl("data:text/html;base64,AAAA"), null, "only images");
});
