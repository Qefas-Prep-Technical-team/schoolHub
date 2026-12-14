import { isAxiosError } from "axios";
import katex from "katex";
import { apiClient } from "@/lib/api/client";
import type { ParsedQuestion } from "./parseQuestions";
import { lowerRaised, raiseLowered } from "./scripts";

/** Matches MAX_REVIEW_QUESTIONS in the backend's exam-ai-review.schemas.ts. */
export const MAX_REVIEW_QUESTIONS = 20;

export interface QuestionReview {
  /**
   * pass, fixed, failed: what the AI did (failed means it had no usable correction).
   * repaired, broken: found by the page itself, before or without the AI.
   */
  status: "pass" | "fixed" | "failed" | "repaired" | "broken";
  /** The corrected question to show instead, when fixed or repaired. */
  question?: ParsedQuestion;
}

interface ReviewFields {
  id: number;
  text: string;
  options: string[];
  answer: string;
  explanation: string;
}

/** Identifies a question by its content, so editing it makes its old review stop applying. */
export const questionKey = (question: ParsedQuestion) => JSON.stringify(question);

const allText = (question: ParsedQuestion) =>
  [question.text, ...question.options.map((option) => option.text), question.answer, question.explanation].join("\n");

/** Whether any formula would show as an error instead of maths. */
export function hasBrokenMath(text: string): boolean {
  const formulas = text.matchAll(/\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g);
  for (const [, block, inline] of formulas) {
    try {
      katex.renderToString(block ?? inline, { throwOnError: true, strict: "ignore" });
    } catch {
      return true;
    }
  }
  const leftover = text.replace(/\$\$[\s\S]+?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$/g, "");
  return /(?<!\\)\$|\\(?:frac|sqrt|times|int|sum|begin|mathrm)\b/.test(leftover);
}

/** Closes braces left open in a formula: `$\frac{1}{2$` becomes `$\frac{1}{2}$`. */
const closeBraces = (text: string) =>
  text.replace(/(\$\$)([\s\S]+?)\$\$|(?<!\\)(\$)([^$\n]+?)(?<!\\)\$/g, (match, block, blockBody, inline, inlineBody) => {
    const fence: string = block ?? inline;
    const body: string = blockBody ?? inlineBody;
    const missing = (body.match(/(?<!\\)\{/g)?.length ?? 0) - (body.match(/(?<!\\)\}/g)?.length ?? 0);
    return missing > 0 ? `${fence}${body.trimEnd()}${"}".repeat(missing)}${fence}` : match;
  });

/** What the page can tell without the AI: nothing wrong, a simple repair, or an error it cannot repair. */
export function checkLocally(original: ParsedQuestion): QuestionReview | undefined {
  if (!hasBrokenMath(allText(original))) return undefined;
  const question: ParsedQuestion = {
    ...original,
    text: closeBraces(original.text),
    options: original.options.map((option) => ({ ...option, text: closeBraces(option.text) })),
    answer: closeBraces(original.answer),
    explanation: closeBraces(original.explanation),
  };
  return hasBrokenMath(allText(question)) ? { status: "broken" } : { status: "repaired", question };
}

const numbersIn = (text: string) => raiseLowered(lowerRaised(text)).match(/\d+/g) ?? [];

/** Formatting never removes a number, so a correction that does has changed the question itself. */
export function losesNumber(before: string, after: string): boolean {
  const left: string[] = [...numbersIn(after)];
  return numbersIn(before).some((number) => {
    const index = left.indexOf(number);
    if (index >= 0) left.splice(index, 1);
    return index < 0;
  });
}

type ReviewReply = ReviewFields & { status: "pass" | "fixed" };

function toReview(original: ParsedQuestion, result?: ReviewReply): QuestionReview {
  if (!result || result.options.length !== original.options.length) {
    return { status: "failed" };
  }
  if (result.status === "pass") {
    return { status: hasBrokenMath(allText(original)) ? "failed" : "pass" };
  }
  // Letters and the marked answer always come from the original, never from the AI.
  const question: ParsedQuestion = {
    ...original,
    text: result.text,
    options: original.options.map((option, index) => ({ ...option, text: result.options[index] })),
    answer: result.answer,
    explanation: result.explanation,
  };
  const isUsable = !hasBrokenMath(allText(question)) && !losesNumber(allText(original), allText(question));
  return isUsable ? { status: "fixed", question } : { status: "failed" };
}

/** Sends questions to the AI and returns a review for each, keyed by `questionKey`. */
export async function reviewQuestions(questions: ParsedQuestion[]): Promise<Map<string, QuestionReview>> {
  const { data } = await apiClient.post<{
    data: { reviews: ReviewReply[] };
  }>(
    "/exams/ai/review-questions",
    {
      questions: questions.map((question, id): ReviewFields => ({
        id,
        text: question.text,
        options: question.options.map((option) => option.text),
        answer: question.answer,
        explanation: question.explanation,
      })),
    },
    { timeout: 120_000 },
  );
  return new Map(
    questions.map((question, id) => [
      questionKey(question),
      toReview(question, data.data.reviews.find((review) => review.id === id)),
    ]),
  );
}

export function reviewErrorMessage(error: unknown): string {
  if (isAxiosError<{ message?: string; error?: string }>(error)) {
    if (error.response?.status === 403) {
      return error.response.data?.message ?? "Your plan does not include AI tools. Upgrade to check questions with AI.";
    }
    if (error.response?.status === 429 || error.response?.status === 400) {
      return error.response.data?.message ?? "The AI could not check these questions.";
    }
  }
  return "The AI check did not finish. Please try again.";
}
