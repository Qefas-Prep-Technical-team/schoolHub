-- Speeds up "which classes is this student in" lookups (student filter, student dashboards).
CREATE INDEX IF NOT EXISTS "class_enrollments_studentId_idx" ON "class_enrollments"("studentId");
