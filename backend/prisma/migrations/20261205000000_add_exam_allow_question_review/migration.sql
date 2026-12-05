-- Lets admins/teachers turn off question review for students and parents. Defaults to true (current behaviour).
ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "allowQuestionReview" BOOLEAN NOT NULL DEFAULT true;
