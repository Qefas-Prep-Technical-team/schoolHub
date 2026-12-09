import type { TutorialStep } from "@/lib/tutorials/tutorialData";

export const DEFAULT_LATEX_TEMPLATE = `# Module Walkthrough Guide

Write clear instructions, checklists, and optional formulas below.

---

### 1. Key Steps
1. Open the target module from your Qefas Hub sidebar.
2. Verify the active academic session and term settings.
3. Save and publish your changes.

---

### 2. Optional Formula (LaTeX)
Inline formula: $S_i \\in [0, 100]$

Display formula:
$$\\text{Term Aggregate} = \\sum_{i=1}^{n} (w_i \\cdot s_i) \\quad \\text{where } \\sum w_i = 1.0$$

> **Tip:** Use clear headings and bullet points so staff and students can scan the guide quickly.`;

export function getConsoleRoleBadge(role: string): string {
  switch (role) {
    case "ALL":
      return "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30";
    case "ADMIN":
      return "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30";
    case "TEACHER":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    case "STUDENT":
      return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
    case "PARENT":
      return "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Parses the Steps JSON editor input into tutorial steps. */
export function parseStepsJson(raw: string): ParseResult<TutorialStep[]> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { ok: false, error: "Expected a JSON array" };
    return {
      ok: true,
      value: parsed.map((entry, idx) => {
        const obj = (entry ?? {}) as Record<string, unknown>;
        return {
          title: String(obj.title || `Step ${idx + 1}`),
          description: String(obj.description || ""),
          tips: obj.tips ? String(obj.tips) : undefined,
        };
      }),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Fix JSON syntax" };
  }
}

/** Parses the Takeaways JSON editor input into a list of strings. */
export function parseTakeawaysJson(raw: string): ParseResult<string[]> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { ok: false, error: "Expected a JSON array" };
    return {
      ok: true,
      value: parsed.map((item) => (typeof item === "string" ? item : JSON.stringify(item))),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Fix JSON syntax" };
  }
}
