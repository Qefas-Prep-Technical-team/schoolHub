import { memo } from "react";
import { AlertTriangle, CheckCircle2, Copy, Sparkles } from "lucide-react";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { copyText } from "./copyText";
import { formatQuestion, type ParsedQuestion } from "./parseQuestions";
import type { QuestionReview } from "./reviewQuestions";
import { toLearnDash } from "./toLearnDash";

const LABEL = "text-xs font-semibold text-slate-500 dark:text-slate-400";
const MATH = "min-w-0 overflow-x-auto overflow-y-hidden py-0.5";
const WARNING = "mt-4 text-xs text-amber-700 dark:text-amber-400";

/** The LearnDash LaTeX for the preview directly above it, with its own copy button. */
function LatexSource({ name, text }: { name: string; text: string }) {
  const latex = toLearnDash(text);
  return (
    <div className="mt-2 flex items-start gap-2 pl-3 pr-1 py-1 rounded-lg bg-slate-100 dark:bg-slate-950/70">
      <code className="flex-1 min-w-0 py-1.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-700 dark:text-slate-300">
        {latex}
      </code>
      <button
        type="button"
        onClick={() => copyText(latex, `${name} copied`)}
        aria-label={`Copy ${name.toLowerCase()}`}
        className="shrink-0 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-semibold text-slate-600 hover:text-blue-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-colors"
      >
        <Copy size={14} /> Copy
      </button>
    </div>
  );
}

const REVIEW_TAG = {
  pass: {
    label: "Passed by AI",
    Icon: CheckCircle2,
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  fixed: {
    label: "Fixed by AI",
    Icon: Sparkles,
    className: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  },
  failed: {
    label: "AI could not fix this",
    Icon: AlertTriangle,
    className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  repaired: {
    label: "Auto-fixed",
    Icon: CheckCircle2,
    className: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  },
  broken: {
    label: "Formula error",
    Icon: AlertTriangle,
    className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

function ReviewTag({ status }: { status: QuestionReview["status"] }) {
  const { label, Icon, className } = REVIEW_TAG[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${className}`}>
      <Icon size={12} /> {label}
    </span>
  );
}

interface QuestionCardProps {
  question: ParsedQuestion;
  review?: QuestionReview;
}

function QuestionCard({ question, review }: QuestionCardProps) {
  const { number, intro, text, options, answer, explanation } = question;
  const hasAnswer = !!answer || options.some((option) => option.isCorrect);

  return (
    <article
      aria-label={`Question ${number}`}
      className="min-w-0 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-blue-700 dark:text-blue-400">Question {number}</h3>
          {review && <ReviewTag status={review.status} />}
        </div>
        <button
          type="button"
          onClick={() => copyText(formatQuestion(question), `Question ${number} copied`)}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
        >
          <Copy size={14} /> Copy whole question
        </button>
      </div>

      {intro && (
        <div className="mb-5">
          <LaTeXRenderer content={intro} className={`${MATH} text-sm`} />
          <LatexSource name="Passage" text={intro} />
        </div>
      )}
      {text && (
        <>
          <LaTeXRenderer content={text} className={`${MATH} text-lg font-medium`} />
          <LatexSource name="Question" text={text} />
        </>
      )}

      {options.length > 0 && (
        <ul className="mt-5 space-y-3">
          {options.map((option) => (
            <li
              key={option.letter}
              className={`p-3 rounded-xl border ${
                option.isCorrect
                  ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">{option.letter}</span>
                <LaTeXRenderer content={option.text} className={`${MATH} flex-1`} />
                {option.isCorrect && (
                  <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 size={16} /> Correct
                  </span>
                )}
              </div>
              {option.text && <LatexSource name={`Option ${option.letter}`} text={option.text} />}
            </li>
          ))}
        </ul>
      )}

      {answer && (
        <div className="mt-5">
          <p className={LABEL}>Answer</p>
          <LaTeXRenderer content={answer} className={`${MATH} mt-1`} />
          <LatexSource name="Answer" text={answer} />
        </div>
      )}
      {answer && options.length > 0 && (
        <p className={WARNING}>This answer does not match any of the options above.</p>
      )}
      {!hasAnswer && (
        <p className={WARNING}>
          No answer found. Add a line like <span className="font-mono">Answer: B</span> under this question.
        </p>
      )}

      {explanation && (
        <div className="mt-5">
          <p className={LABEL}>Explanation</p>
          <LaTeXRenderer content={explanation} className={`${MATH} mt-1 text-sm`} />
          <LatexSource name="Explanation" text={explanation} />
        </div>
      )}
    </article>
  );
}

// Typing re-parses everything; only cards whose question changed need to render their maths again.
export default memo(
  QuestionCard,
  (previous, next) =>
    previous.review === next.review && JSON.stringify(previous.question) === JSON.stringify(next.question),
);
