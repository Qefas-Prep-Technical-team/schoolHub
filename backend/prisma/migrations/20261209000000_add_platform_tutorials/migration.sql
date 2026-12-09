-- Tutorials library moves out of the single platform_settings JSON value
-- (key "platform_tutorials_catalog") into its own table, organised by role and dashboard
-- sidebar section. Additive only: platform_settings is left untouched; copy the old catalogue
-- across with backend/scripts/migrate-tutorials-to-table.ts after this runs.
-- Safe to run more than once.

DO $$ BEGIN
  CREATE TYPE "TutorialAudience" AS ENUM ('ALL', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "TutorialDifficulty" AS ENUM ('Beginner', 'Intermediate', 'Advanced');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "platform_tutorials" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "role" "TutorialAudience" NOT NULL DEFAULT 'ALL',
  "sectionKey" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "difficulty" "TutorialDifficulty" NOT NULL DEFAULT 'Beginner',
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "videoUrl" TEXT NOT NULL,
  "videoKey" TEXT,
  "thumbnailUrl" TEXT,
  "thumbnailKey" TEXT,
  "durationSec" INTEGER,
  "steps" JSONB NOT NULL DEFAULT '[]',
  "keyTakeaways" JSONB NOT NULL DEFAULT '[]',
  "faqs" JSONB,
  "richTextGuide" TEXT,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "platform_tutorials_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "platform_tutorials_slug_key" ON "platform_tutorials"("slug");
CREATE INDEX IF NOT EXISTS "platform_tutorials_role_sectionKey_order_idx" ON "platform_tutorials"("role", "sectionKey", "order");
CREATE INDEX IF NOT EXISTS "platform_tutorials_isPublished_idx" ON "platform_tutorials"("isPublished");
