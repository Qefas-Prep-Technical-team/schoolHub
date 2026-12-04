-- Same indexes as prisma/migrations/20261204000000_add_query_performance_indexes,
-- built with CONCURRENTLY so reads/writes are not blocked while they build.
--
-- CREATE INDEX CONCURRENTLY cannot run inside a transaction block. The Supabase SQL editor
-- runs a multi-statement script as one transaction, so run these ONE STATEMENT AT A TIME
-- (select a single line and run it), or via psql against DIRECT_URL (port 5432).
--
-- If a build fails it leaves an INVALID index; drop that one index and re-run its line:
--   select indexrelid::regclass from pg_index where not indisvalid;

CREATE INDEX CONCURRENTLY IF NOT EXISTS "refresh_tokens_userId_isValid_deviceModel_idx" ON "refresh_tokens"("userId", "isValid", "deviceModel");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "grades_classId_idx" ON "grades"("classId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "grades_schoolId_idx" ON "grades"("schoolId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "relationship_links_leftEntityId_idx" ON "relationship_links"("leftEntityId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "relationship_links_rightEntityId_idx" ON "relationship_links"("rightEntityId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "notifications_recipientId_status_createdAt_idx" ON "notifications"("recipientId", "status", "createdAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "exam_attempts_status_expiresAt_idx" ON "exam_attempts"("status", "expiresAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "exam_attempts_studentId_idx" ON "exam_attempts"("studentId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "attendances_studentId_idx" ON "attendances"("studentId");

-- Then refresh planner stats for the touched tables:
ANALYZE "refresh_tokens";
CREATE INDEX CONCURRENTLY IF NOT EXISTS "class_enrollments_studentId_idx" ON "class_enrollments"("studentId");

ANALYZE "class_enrollments";
ANALYZE "grades";
ANALYZE "relationship_links";
ANALYZE "notifications";
ANALYZE "exam_attempts";
ANALYZE "attendances";
