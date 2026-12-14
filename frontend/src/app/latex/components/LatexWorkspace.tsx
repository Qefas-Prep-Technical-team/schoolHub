"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eraser } from "lucide-react";
import FormulaPalette from "@/app/dashboard/admin/exams/[examId]/papers/[paperId]/components/FormulaPalette";
import AiCheckButton from "./AiCheckButton";
import { copyText } from "./copyText";
import { insertLatex } from "./insertLatex";
import { formatQuestion, parseQuestions } from "./parseQuestions";
import QuestionCard from "./QuestionCard";
import { SAMPLE_QUESTIONS } from "./sampleQuestions";
import { useQuestionReview } from "./useQuestionReview";

/** Keeps the pasted text through a refresh, or a trip to the login page, in this tab only. */
const DRAFT_KEY = "latex-draft";
/** Set when someone leaves to log in for the AI check, so it runs when they come back. */
const CHECK_AFTER_LOGIN_KEY = "latex-check-after-login";

const PLACEHOLDER = `1. What is 2 + 2?
A. 3
B. 4
C. 5
Answer: B`;

const ACTION =
  "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

export default function LatexWorkspace() {
  const [text, setText] = useState("");
  const deferredText = useDeferredValue(text);
  const questions = useMemo(() => parseQuestions(deferredText), [deferredText]);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const review = useQuestionReview(questions, deferredText === text);
  const { requestCheck } = review;
  const isFirstRun = useRef(true);

  useEffect(() => {
    try {
      if (isFirstRun.current) {
        isFirstRun.current = false;
        // Text pasted while the page was still loading is in the box but never reached React.
        const saved = editorRef.current?.value || sessionStorage.getItem(DRAFT_KEY);
        if (saved) setText(saved);
        if (saved && sessionStorage.getItem(CHECK_AFTER_LOGIN_KEY)) requestCheck();
      } else {
        sessionStorage.setItem(DRAFT_KEY, text);
      }
    } catch {
      // Storage can be blocked or full; the page works without a saved draft.
    }
  }, [text, requestCheck]);

  // Cleared only once signed in, so that coming back without logging in keeps the request.
  useEffect(() => {
    if (review.canUseAi) sessionStorage.removeItem(CHECK_AFTER_LOGIN_KEY);
  }, [review.canUseAi]);

  /** Puts a formula where the cursor is (replacing any selection) and keeps the cursor after it. */
  const insert = (latex: string) => {
    const editor = editorRef.current;
    const start = editor?.selectionStart ?? text.length;
    const end = editor?.selectionEnd ?? text.length;
    const { text: nextText, caret } = insertLatex(text, start, end, latex);
    setText(nextText);
    requestAnimationFrame(() => {
      editor?.focus();
      editor?.setSelectionRange(caret, caret);
    });
  };

  const clear = () => {
    setText("");
    editorRef.current?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
      <section className="min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center justify-between gap-3 min-h-12 px-4 py-2 border-b border-slate-200 dark:border-slate-800">
          <label htmlFor="latex-input" className="text-sm font-bold">
            Paste your questions
          </label>
          {text ? (
            <button
              type="button"
              onClick={clear}
              className={`${ACTION} text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
            >
              <Eraser size={14} /> Clear
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setText(SAMPLE_QUESTIONS)}
              className={`${ACTION} text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10`}
            >
              Try an example
            </button>
          )}
        </div>
        <textarea
          id="latex-input"
          ref={editorRef}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            const { inputType } = event.nativeEvent as InputEvent;
            if (inputType === "insertFromPaste" || inputType === "insertFromDrop") requestCheck();
          }}
          rows={18}
          spellCheck={false}
          placeholder={PLACEHOLDER}
          className="block w-full p-4 resize-y bg-transparent font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
        />
      </section>

      {/* Beside the paste box on wide screens; after the questions on phones. */}
      <div className="min-w-0 order-last lg:order-none">
        <FormulaPalette onInsert={insert} />
      </div>

      <section className="min-w-0 lg:col-span-2" aria-label="Questions">
        <div className="flex items-center justify-between gap-3 min-h-12 mb-3">
          <h2 className="text-lg font-bold" aria-live="polite">
            {questions.length === 0
              ? "Questions"
              : `${questions.length} ${questions.length === 1 ? "question" : "questions"}`}
          </h2>
          <div className="flex flex-wrap justify-end gap-2">
            {questions.length > 0 && (
              <AiCheckButton
                isSignedIn={review.isSignedIn}
                canUseAi={review.canUseAi}
                nextBatchSize={review.nextBatchSize}
                uncheckedCount={review.uncheckedCount}
                isChecking={review.isChecking}
                onCheck={review.check}
                onLogin={() => sessionStorage.setItem(CHECK_AFTER_LOGIN_KEY, "1")}
              />
            )}
            {questions.length > 1 && (
              <button
                type="button"
                onClick={() => copyText(review.items.map((item) => formatQuestion(item.question)).join("\n\n"), "All questions copied")}
                className={`${ACTION} border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800`}
              >
                <Copy size={14} /> Copy all
              </button>
            )}
          </div>
        </div>
        {questions.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-white">Your questions will appear here</p>
            <ul className="mt-3 space-y-2 list-disc pl-5">
              <li>Number each question, and start each option with A, B, C or D.</li>
              <li>
                Write the answer under it as <code className="font-mono">Answer: B</code>, or put one
                list of answers at the end.
              </li>
              <li>
                Type maths normally, like <code className="font-mono">x^2</code>, or in LaTeX between{" "}
                <code className="font-mono">$</code> signs.
              </li>
            </ul>
          </div>
        ) : (
          <div className="space-y-6">
            {review.items.map((item, index) => (
              <QuestionCard key={index} question={item.question} review={item.review} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
