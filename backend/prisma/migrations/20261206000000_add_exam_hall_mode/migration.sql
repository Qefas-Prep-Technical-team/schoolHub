-- Exam Hall Mode (docs/EXAM_HALL_MODE.md). Additive only: every new column is nullable or defaulted,
-- so existing exams, attempts and students are unaffected (supervision is off by default).
-- Safe to run more than once. On production, create the two indexes on existing tables with
-- CREATE INDEX CONCURRENTLY (see the commented statements at the end) instead of the plain ones.

DO $$ BEGIN
  CREATE TYPE "ExamDeviceChangePolicy" AS ENUM ('BLOCK', 'AUTO_SUBMIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ExamEntryMode" AS ENUM ('DASHBOARD', 'HALL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ExamDeviceRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "requiresAccessCode" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "accessCodeSecret" TEXT;
ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "deviceChangePolicy" "ExamDeviceChangePolicy" NOT NULL DEFAULT 'BLOCK';

ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "examLockExamId" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "examLockUntil" TIMESTAMP(3);

ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "entryMode" "ExamEntryMode" NOT NULL DEFAULT 'DASHBOARD';
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "deviceTokenHash" TEXT;
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "lastActivityAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "exam_device_change_requests" (
  "id" TEXT NOT NULL,
  "attemptId" TEXT NOT NULL,
  "examId" TEXT NOT NULL,
  "deviceTokenHash" TEXT NOT NULL,
  "deviceLabel" TEXT,
  "ipAddress" TEXT,
  "status" "ExamDeviceRequestStatus" NOT NULL DEFAULT 'PENDING',
  "resolvedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "exam_device_change_requests_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "exam_device_change_requests"
    ADD CONSTRAINT "exam_device_change_requests_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "exam_device_change_requests_attemptId_status_idx"
  ON "exam_device_change_requests"("attemptId", "status");
CREATE INDEX IF NOT EXISTS "exam_device_change_requests_examId_updatedAt_idx"
  ON "exam_device_change_requests"("examId", "updatedAt");

CREATE TABLE IF NOT EXISTS "exam_hall_events" (
  "id" TEXT NOT NULL,
  "examId" TEXT NOT NULL,
  "studentId" TEXT,
  "attemptId" TEXT,
  "type" TEXT NOT NULL,
  "detail" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exam_hall_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "exam_hall_events_examId_createdAt_idx"
  ON "exam_hall_events"("examId", "createdAt");

-- Index on an existing (possibly large) table. On production run this instead, outside a transaction:
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "exam_attempts_examId_updatedAt_idx" ON "exam_attempts"("examId", "updatedAt");
CREATE INDEX IF NOT EXISTS "exam_attempts_examId_updatedAt_idx" ON "exam_attempts"("examId", "updatedAt");
