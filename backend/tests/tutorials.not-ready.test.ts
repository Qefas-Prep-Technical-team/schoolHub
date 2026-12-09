import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// Simulates a server whose Prisma client was generated before the PlatformTutorial model
// existed (no `platformTutorial` delegate), and one whose database lacks the table (P2021).
// Both must answer 503 with setup instructions, never a TypeError or a 500 stack trace.
/* eslint-disable @typescript-eslint/no-require-imports */
const databasePath = require.resolve("../src/config/database");
let missingTable = false;
const fakePrisma: Record<string, unknown> = {};
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { __esModule: true, default: fakePrisma, withRetry: (op: () => unknown) => op() },
} as unknown as NodeJS.Module;

const express = require("express") as typeof import("express");
const tutorialRoutes = (require("../src/modules/platform/tutorials/tutorials.route") as typeof import("../src/modules/platform/tutorials/tutorials.route")).default;
const { TUTORIALS_NOT_READY_MESSAGE } = require("../src/modules/platform/tutorials/tutorials.service") as typeof import("../src/modules/platform/tutorials/tutorials.service");
/* eslint-enable @typescript-eslint/no-require-imports */

let server: Server;
let baseUrl = "";

before(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/platform/tutorials", tutorialRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/platform/tutorials`;
});

after(() => new Promise<void>((resolve) => server.close(() => resolve())));

async function getJson(path: string) {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, body: (await res.json()) as { success: boolean; message: string } };
}

test("outdated Prisma client (no platformTutorial delegate): public list answers 503", async () => {
  delete fakePrisma.platformTutorial;
  const { status, body } = await getJson("/");
  assert.equal(status, 503);
  assert.equal(body.success, false);
  assert.equal(body.message, TUTORIALS_NOT_READY_MESSAGE);
});

test("outdated Prisma client: single tutorial answers 503 too", async () => {
  delete fakePrisma.platformTutorial;
  const { status } = await getJson("/some-slug");
  assert.equal(status, 503);
});

test("table missing (P2021): public list answers 503 with setup instructions", async () => {
  missingTable = true;
  fakePrisma.platformTutorial = {
    findMany: async () => {
      if (missingTable) {
        throw Object.assign(new Error("The table `public.platform_tutorials` does not exist"), {
          code: "P2021",
          name: "PrismaClientKnownRequestError",
        });
      }
      return [];
    },
  };
  const { status, body } = await getJson("/");
  assert.equal(status, 503);
  assert.equal(body.message, TUTORIALS_NOT_READY_MESSAGE);
});

test("once the table exists, an empty catalogue is a normal 200 with no items", async () => {
  missingTable = false;
  const { status, body } = await getJson("/");
  assert.equal(status, 200);
  assert.deepEqual((body as unknown as { data: unknown[] }).data, []);
});
