import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanReviews } from "../src/modules/exam/exam-ai-review.service";
import {
  MAX_REVIEW_QUESTIONS,
  reviewQuestionsSchema,
  type QuestionReview,
} from "../src/modules/exam/schemas/exam-ai-review.schemas";

const question = { id: 0, text: "Solve x squared = 9", options: ["3", "9"], answer: "", explanation: "" };
const review = (changes: Partial<QuestionReview>): QuestionReview => ({ ...question, status: "fixed", note: "Fixed", ...changes });

test("a corrected question is returned as fixed", () => {
  const [result] = cleanReviews([question], [review({ text: "Solve $x^{2} = 9$", note: " Put the equation in LaTeX. " })]);
  assert.equal(result.status, "fixed");
  assert.equal(result.text, "Solve $x^{2} = 9$");
  assert.equal(result.note, "Put the equation in LaTeX.");
});

test("a pass never changes the question, whatever the reply contains", () => {
  const [result] = cleanReviews([question], [review({ status: "pass", text: "Something else" })]);
  assert.deepEqual(result, { ...question, status: "pass", note: "" });
});

test("'fixed' with no change is a pass", () => {
  assert.equal(cleanReviews([question], [review({})])[0].status, "pass");
});

test("replies that drop options, empty the text or skip a question are ignored", () => {
  assert.deepEqual(cleanReviews([question], [review({ options: ["3"] })]), []);
  assert.deepEqual(cleanReviews([question], [review({ text: " " })]), []);
  assert.deepEqual(cleanReviews([question], [review({ options: ["3", ""] })]), []);
  assert.deepEqual(cleanReviews([question], [review({ id: 7 })]), []);
});

test("LaTeX commands broken by JSON escapes are restored", () => {
  const [result] = cleanReviews([question], [review({ text: "$\frac{1}{2} \times 3 \rightarrow \beta$" })]);
  assert.equal(result.text, "$\\frac{1}{2} \\times 3 \\rightarrow \\beta$");
});

test("the request must hold between 1 and the maximum number of questions", () => {
  assert.equal(reviewQuestionsSchema.safeParse({ questions: [question] }).success, true);
  assert.equal(reviewQuestionsSchema.safeParse({ questions: [] }).success, false);
  assert.equal(reviewQuestionsSchema.safeParse({ questions: Array(MAX_REVIEW_QUESTIONS + 1).fill(question) }).success, false);
  assert.equal(reviewQuestionsSchema.safeParse({ questions: [{ ...question, options: "A" }] }).success, false);
});
