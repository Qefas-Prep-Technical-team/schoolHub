import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";

// Some admin sessions only hold the school's tenantId. Adding departments, subjects and sessions
// with it must work and must save the school's real id. Uses a fake Prisma client, no database.
/* eslint-disable @typescript-eslint/no-require-imports */
const SCHOOL = { id: "school-uuid", tenantId: "sch-123456" };
const created: Record<string, { schoolId: string }> = {};

const matches = (schoolId: string) => schoolId === SCHOOL.id;
const academicModel = (name: string) => ({
  findFirst: async () => null,
  create: async ({ data }: { data: { schoolId: string } }) => (created[name] = data),
});
const fakePrisma = {
  school: {
    findFirst: async ({ where }: { where: { OR: { id?: string; tenantId?: string }[] } }) =>
      where.OR.some((c) => c.id === SCHOOL.id || c.tenantId === SCHOOL.tenantId) ? { id: SCHOOL.id } : null,
  },
  schoolAdmin: {
    findFirst: async ({ where }: { where: { adminId: string; schoolId: string } }) =>
      where.adminId === "admin" && matches(where.schoolId) ? { id: "link" } : null,
  },
  relationshipLink: { findFirst: async () => null },
  department: academicModel("department"),
  subject: academicModel("subject"),
  session: { ...academicModel("session"), updateMany: async () => ({ count: 0 }) },
};
const databasePath = require.resolve("../src/config/database");
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { __esModule: true, default: fakePrisma, withRetry: (op: () => unknown) => op() },
} as unknown as NodeJS.Module;

// The real handler appends to backend/error-log.txt.
const errorHandlerPath = require.resolve("../src/utils/error-handler");
require.cache[errorHandlerPath] = {
  id: errorHandlerPath,
  filename: errorHandlerPath,
  loaded: true,
  exports: {
    __esModule: true,
    handleError: (res: Response, error: Error) => res.status(400).json({ success: false, message: error.message }),
  },
} as unknown as NodeJS.Module;

const { createDepartment } = require("../src/modules/academic/department.controller");
const { createSubject } = require("../src/modules/academic/subject.controller");
const { createSession } = require("../src/modules/session/session.controller");
/* eslint-enable @typescript-eslint/no-require-imports */

type Handler = (req: Request, res: Response) => Promise<unknown>;

async function post(handler: Handler, schoolId: string, userId = "admin") {
  const result = { status: 200, body: {} as { message?: string } };
  const res = {
    status(code: number) {
      result.status = code;
      return res;
    },
    json(body: { message?: string }) {
      result.body = body;
      return res;
    },
  };
  const body = { name: "Science", code: "SCI", scope: "SCHOOL", schoolId, startDate: "2026-09-01", endDate: "2027-07-01" };
  await handler({ user: { id: userId, userType: "ADMIN" }, body, query: {}, params: {} } as unknown as Request, res as unknown as Response);
  return result;
}

const handlers: [string, Handler][] = [
  ["department", createDepartment],
  ["subject", createSubject],
  ["session", createSession],
];

for (const [name, handler] of handlers) {
  for (const schoolId of [SCHOOL.tenantId, SCHOOL.id]) {
    test(`an admin can add a ${name} using ${schoolId}`, async () => {
      delete created[name];
      const { status, body } = await post(handler, schoolId);
      assert.equal(status, 201, body.message);
      assert.equal(created[name].schoolId, SCHOOL.id);
    });
  }

  test(`an admin of another school still cannot add a ${name}`, async () => {
    delete created[name];
    const { status } = await post(handler, SCHOOL.tenantId, "someone-else");
    assert.notEqual(status, 201);
    assert.equal(created[name], undefined);
  });
}

test("an unknown school is rejected", async () => {
  const { status, body } = await post(createDepartment, "sch-000000");
  assert.equal(status, 400);
  assert.equal(body.message, "You are not linked to this school");
});
