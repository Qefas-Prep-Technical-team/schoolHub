-- Add indexes for hot WHERE / ORDER BY columns (generated with `prisma migrate diff`,
-- made idempotent with IF NOT EXISTS). Adds indexes only; nothing is dropped or renamed.
-- On a busy production database prefer docs/db-perf-indexes-concurrently.sql, which builds
-- the same indexes without blocking writes.

-- Auth middleware session check: userId + isValid (+ deviceModel), every request
CREATE INDEX IF NOT EXISTS "refresh_tokens_userId_isValid_deviceModel_idx" ON "refresh_tokens"("userId", "isValid", "deviceModel");

-- Grades by class / school (dashboards, records)
CREATE INDEX IF NOT EXISTS "grades_classId_idx" ON "grades"("classId");
CREATE INDEX IF NOT EXISTS "grades_schoolId_idx" ON "grades"("schoolId");

-- Relationship lookups by entity id without entity type (school member filters)
CREATE INDEX IF NOT EXISTS "relationship_links_leftEntityId_idx" ON "relationship_links"("leftEntityId");
CREATE INDEX IF NOT EXISTS "relationship_links_rightEntityId_idx" ON "relationship_links"("rightEntityId");

-- Notification lists / unread counts ordered by createdAt
CREATE INDEX IF NOT EXISTS "notifications_recipientId_status_createdAt_idx" ON "notifications"("recipientId", "status", "createdAt");

-- Expired-attempt sweeper (status = IN_PROGRESS AND expiresAt <= now) and per-student attempts
CREATE INDEX IF NOT EXISTS "exam_attempts_status_expiresAt_idx" ON "exam_attempts"("status", "expiresAt");
CREATE INDEX IF NOT EXISTS "exam_attempts_studentId_idx" ON "exam_attempts"("studentId");

-- Attendance by student (classId is already covered by the (classId, studentId, date) unique index)
CREATE INDEX IF NOT EXISTS "attendances_studentId_idx" ON "attendances"("studentId");
