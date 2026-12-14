import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { useSignedIn } from "@/app/tutorials/components/useSignedIn";
import type { ParsedQuestion } from "./parseQuestions";
import {
  MAX_REVIEW_QUESTIONS,
  checkLocally,
  questionKey,
  reviewErrorMessage,
  reviewQuestions,
  type QuestionReview,
} from "./reviewQuestions";

/**
 * Formatting reviews for the questions on the page. The AI runs by itself once after
 * `requestCheck` (a paste), not while typing, because each run uses one of the daily AI prompts.
 * `isSettled` is false while `questions` still lags behind the text box.
 */
export function useQuestionReview(questions: ParsedQuestion[], isSettled: boolean) {
  const isSignedIn = useSignedIn();
  const userType = useAuthStore((state) => state.userType);
  const canUseAi = isSignedIn && (userType === "ADMIN" || userType === "TEACHER");
  const [isCheckRequested, setIsCheckRequested] = useState(false);
  const [reviews, setReviews] = useState<Map<string, QuestionReview>>(new Map());
  // Questions the AI could not fix stay in the queue, so checking again retries them.
  const unchecked = questions.filter((question) => {
    const review = reviews.get(questionKey(question));
    return !review || review.status === "failed";
  });
  const nextBatch = unchecked.slice(0, MAX_REVIEW_QUESTIONS);

  const mutation = useMutation({
    mutationFn: reviewQuestions,
    onSuccess: (results) => {
      setReviews((current) => new Map([...current, ...results]));
      const count = (status: QuestionReview["status"]) =>
        [...results.values()].filter((review) => review.status === status).length;
      const failed = count("failed");
      const summary = `${count("pass")} passed, ${count("fixed")} fixed${failed ? `, ${failed} could not be fixed` : ""}`;
      if (failed) toast.warning(summary);
      else toast.success(summary);
    },
    onError: (error) => toast.error(reviewErrorMessage(error)),
  });

  const { mutate, isPending } = mutation;
  useEffect(() => {
    if (!isCheckRequested || !canUseAi || !isSettled || isPending || nextBatch.length === 0) return;
    setIsCheckRequested(false);
    mutate(nextBatch);
  }, [isCheckRequested, canUseAi, isSettled, isPending, nextBatch, mutate]);

  const localReviews = useMemo(() => questions.map(checkLocally), [questions]);

  return {
    /** Each question with its review, already swapped for the corrected version when there is one. */
    items: questions.map((original, index) => {
      const local = localReviews[index];
      const fromAi = reviews.get(questionKey(original));
      // A simple repair by the page is better than nothing when the AI could not help.
      const review = fromAi?.status === "failed" && local?.status === "repaired" ? local : (fromAi ?? local);
      return { review, question: review?.question ?? original };
    }),
    nextBatchSize: nextBatch.length,
    uncheckedCount: unchecked.length,
    isSignedIn,
    canUseAi,
    isChecking: isPending,
    check: () => mutate(nextBatch),
    requestCheck: useCallback(() => setIsCheckRequested(true), []),
  };
}
