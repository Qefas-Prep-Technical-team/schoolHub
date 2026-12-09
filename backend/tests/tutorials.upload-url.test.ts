import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// Signing a presigned URL is purely local: dummy credentials and bucket are enough.
process.env.AWS_S3_BUCKET_NAME = "qefas-test-bucket";
process.env.AWS_REGION = "eu-west-2";
process.env.AWS_ACCESS_KEY_ID = "AKIATESTTESTTEST";
process.env.AWS_SECRET_ACCESS_KEY = "test-secret";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "tutorials-test-secret";
delete process.env.AWS_S3_ENDPOINT;
delete process.env.AWS_S3_PUBLIC_BASE_URL;

/* eslint-disable @typescript-eslint/no-require-imports */
const express = require("express") as typeof import("express");
const { authorizePlatformRole } = require("../src/middleware/platformAuthMiddleware") as typeof import("../src/middleware/platformAuthMiddleware");
const { getTutorialUploadUrl } = require("../src/modules/platform/tutorials/tutorials.controller") as typeof import("../src/modules/platform/tutorials/tutorials.controller");
const tutorialRoutes = (require("../src/modules/platform/tutorials/tutorials.route") as typeof import("../src/modules/platform/tutorials/tutorials.route")).default;
const { TUTORIAL_EDITOR_ROLES } = require("../src/modules/platform/tutorials/tutorials.route") as typeof import("../src/modules/platform/tutorials/tutorials.route");
/* eslint-enable @typescript-eslint/no-require-imports */

let server: Server;
let baseUrl = "";

before(async () => {
  const app = express();
  app.use(express.json());

  // Real router: proves upload-url sits behind authenticatePlatformStaff.
  app.use("/api/platform/tutorials", tutorialRoutes);

  // Handler with the real role guard, behind a stand-in for authenticatePlatformStaff
  // (which needs a database to look the staff member up).
  app.post(
    "/as/:role/upload-url",
    (req, _res, next) => {
      (req as unknown as { staff: { id: string; role: string } }).staff = {
        id: "staff-1",
        role: String(req.params.role),
      };
      next();
    },
    authorizePlatformRole(TUTORIAL_EDITOR_ROLES),
    getTutorialUploadUrl
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

interface ApiJson {
  success: boolean;
  message: string;
  data: {
    key: string;
    publicUrl: string;
    method: string;
    headers: Record<string, string>;
    uploadUrl: string;
  };
}

async function post(pathname: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as ApiJson };
}

const video = { kind: "video", fileName: "Exam setup walkthrough.mp4", contentType: "video/mp4", size: 5_000_000 };

test("upload-url requires a platform staff token", async () => {
  const anonymous = await post("/api/platform/tutorials/upload-url", video);
  assert.equal(anonymous.status, 401);

  const forged = await post("/api/platform/tutorials/upload-url", video, {
    Authorization: "Bearer not-a-real-token",
  });
  assert.equal(forged.status, 401);
});

test("upload-discard also requires a platform staff token", async () => {
  const anonymous = await post("/api/platform/tutorials/upload-discard", {
    keys: ["platform/tutorials/videos/x.mp4"],
  });
  assert.equal(anonymous.status, 401);
});

test("staff roles outside OWNER / TECH_ADMIN / SUPPORT_AGENT are refused", async () => {
  const res = await post("/as/FINANCE_ADMIN/upload-url", video);
  assert.equal(res.status, 403);
});

test("returns a presigned PUT URL under platform/tutorials/videos/", async () => {
  for (const role of ["OWNER", "TECH_ADMIN", "SUPPORT_AGENT"]) {
    const res = await post(`/as/${role}/upload-url`, video);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    const data = res.json.data;
    assert.match(data.key, /^platform\/tutorials\/videos\/[0-9a-f-]{36}-Exam-setup-walkthrough\.mp4$/);
    assert.equal(
      data.publicUrl,
      `https://qefas-test-bucket.s3.eu-west-2.amazonaws.com/${data.key}`
    );
    assert.equal(data.method, "PUT");
    assert.deepEqual(data.headers, { "Content-Type": "video/mp4" });
    const signed = new URL(data.uploadUrl);
    assert.equal(signed.hostname, "qefas-test-bucket.s3.eu-west-2.amazonaws.com");
    assert.equal(decodeURIComponent(signed.pathname.slice(1)), data.key);
    assert.ok(signed.searchParams.get("X-Amz-Signature"), "URL is signed");
    assert.equal(signed.searchParams.get("X-Amz-Expires"), "3600");
  }
});

test("thumbnails go under platform/tutorials/thumbnails/", async () => {
  const res = await post("/as/OWNER/upload-url", {
    kind: "thumbnail",
    fileName: "poster.webp",
    contentType: "image/webp",
    size: 150_000,
  });
  assert.equal(res.status, 200);
  assert.match(res.json.data.key, /^platform\/tutorials\/thumbnails\/[0-9a-f-]{36}-poster\.webp$/);
});

test("rejects unsupported content types", async () => {
  const cases = [
    { ...video, contentType: "video/quicktime" },
    { ...video, kind: "thumbnail", contentType: "image/png", size: 1000 },
    { ...video, contentType: "image/jpeg" },
  ];
  for (const body of cases) {
    const res = await post("/as/OWNER/upload-url", body);
    assert.equal(res.status, 400, `${body.kind} ${body.contentType}`);
    assert.equal(res.json.success, false);
    assert.match(res.json.message, /Unsupported/);
  }
});

test("rejects files over the size limit (1 GB video, 2 MB thumbnail)", async () => {
  const bigVideo = await post("/as/OWNER/upload-url", { ...video, size: 1024 * 1024 * 1024 + 1 });
  assert.equal(bigVideo.status, 400);
  assert.match(bigVideo.json.message, /too large/);

  const okVideo = await post("/as/OWNER/upload-url", { ...video, size: 1024 * 1024 * 1024 });
  assert.equal(okVideo.status, 200);

  const bigThumb = await post("/as/OWNER/upload-url", {
    kind: "thumbnail",
    fileName: "t.jpg",
    contentType: "image/jpeg",
    size: 2 * 1024 * 1024 + 1,
  });
  assert.equal(bigThumb.status, 400);
});

test("rejects malformed bodies", async () => {
  for (const body of [{}, { ...video, size: -1 }, { ...video, kind: "audio" }, { ...video, fileName: "" }]) {
    const res = await post("/as/OWNER/upload-url", body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("strips path characters from file names", async () => {
  const res = await post("/as/OWNER/upload-url", { ...video, fileName: "../../schools/x/evil name.mp4" });
  assert.equal(res.status, 200);
  assert.ok(!res.json.data.key.includes(".."));
  assert.ok(res.json.data.key.startsWith("platform/tutorials/videos/"));
  assert.equal(res.json.data.key.split("/").length, 4);
});

test("returns 503 when storage is not configured", async () => {
  const saved = process.env.AWS_S3_BUCKET_NAME;
  delete process.env.AWS_S3_BUCKET_NAME;
  try {
    const res = await post("/as/OWNER/upload-url", video);
    assert.equal(res.status, 503);
  } finally {
    process.env.AWS_S3_BUCKET_NAME = saved;
  }
});
