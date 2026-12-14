import { z } from "zod";

/** Questions checked per AI call. Keeps a call inside the request timeout. */
export const MAX_REVIEW_QUESTIONS = 20;

const reviewQuestionSchema = z.object({
  id: z.number().int().min(0),
  text: z.string().max(4000),
  options: z.array(z.string().max(1000)).max(8),
  answer: z.string().max(1000),
  explanation: z.string().max(4000),
});

export const reviewQuestionsSchema = z.object({
  questions: z
    .array(reviewQuestionSchema)
    .min(1, "Add at least one question to check")
    .max(MAX_REVIEW_QUESTIONS, `Check up to ${MAX_REVIEW_QUESTIONS} questions at a time`),
});

export type ReviewQuestion = z.infer<typeof reviewQuestionSchema>;

export interface QuestionReview extends ReviewQuestion {
  status: "pass" | "fixed";
  /** What was wrong, in one short sentence. Empty when the question passed. */
  note: string;
}
