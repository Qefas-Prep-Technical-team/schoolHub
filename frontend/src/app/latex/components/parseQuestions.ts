import { escapeMoney } from "./money";
import { toLatex } from "./toLatex";
import { toLearnDash } from "./toLearnDash";

export interface ParsedOption {
  letter: string;
  text: string;
  isCorrect: boolean;
}

export interface ParsedQuestion {
  number: number;
  /** Heading, instructions or reading passage found before a question, e.g. "Section B". */
  intro: string;
  text: string;
  options: ParsedOption[];
  /** The written answer when it does not match an option (short answer, true/false). */
  answer: string;
  explanation: string;
}

interface Draft {
  number?: number;
  intro: string;
  text: string;
  options: { text: string; marked: boolean }[];
  answer: string;
  explanation: string;
}

type Target = "text" | "option" | "answer" | "explanation";

const LETTERS = "ABCDEFGH";
const QUESTION = /^(?:(?:question|q)\s*\.?\s*(\d{1,3})\s*[.):-]?|\(?(\d{1,3})\s*[.)](?!\d))\s*(.*)$/i;
const ANSWER = /^(?:the\s+)?(?:correct\s+)?(?:answer|ans|key|correct\s+option)\s*(?:is\b\s*:?|[:.=–-])\s*(.*)$/i;
const INLINE_ANSWER = /\s[([]?(?:correct\s+answer|answer|ans)\s*[:=]/i;
const EXPLANATION = /^(?:explanation|solution|reason|workings?)\s*[:–-]\s*(.*)$/i;
const KEY_HEADING = /^(?:answers?(?:\s+key)?|marking\s+(?:guide|scheme)|key)\s*:?\s*/i;
const KEY_ENTRY = /(\d{1,3})\s*[.):-]?\s*\(?([A-H])\)?(?![A-Za-z0-9])/gi;
const KEY_LINE = /^(?:\d{1,3}\s*[.):-]?\s*\(?[A-H]\)?(?![A-Za-z0-9])[\s,;|]*)+$/i;
const CORRECT_MARK = /^\s*[*✓✔✅]\s*|\s*(?:[*✓✔✅]|\((?:correct|answer|right)(?:\s+answer)?\))\s*$/i;

/** Same-length copy of a line with maths blanked out, so markers inside formulas are not matched. */
const hideMath = (line: string) =>
  line.replace(/\$\$.*?\$\$|(?<!\\)\$[^$]*\$|\\\(.*?\\\)|\\\[.*?\\\]/g, (m) => "\u0001".repeat(m.length));

const countMathFences = (line: string) =>
  (line.match(/\$\$/g)?.length ?? 0) + (line.match(/\\\[|\\\]/g)?.length ?? 0);

/** Splits "A. 2  B. 3  C. 4" into its options, starting at option number `from`. */
function splitOptions(line: string, from: number): { before: string; options: string[] } | null {
  const masked = hideMath(line);
  const starts: { at: number; textAt: number }[] = [];
  let cursor = 0;
  for (let i = from; i < LETTERS.length; i += 1) {
    const letter = `[${LETTERS[i]}${LETTERS[i].toLowerCase()}]`;
    const atLineStart = cursor === 0 && new RegExp(`^\\s*[*✓✔✅]?\\s*(?:\\(${letter}\\)|${letter}\\s*[.):])\\s*(?=\\S)`).exec(masked);
    const match =
      atLineStart ||
      new RegExp(`(?<=\\s)[*✓✔✅]?\\s?(?:\\(${letter}\\)|${letter}[.)])\\s+(?=\\S)`).exec(masked.slice(cursor));
    if (!match) break;
    const at = cursor + match.index;
    starts.push({ at, textAt: at + match[0].length });
    cursor = at + match[0].length;
  }
  if (starts.length === 0) return null;
  // Mid-sentence, a lone "a. " is just text: only a run of at least two letters is a set of options.
  if (line.slice(0, starts[0].at).trim() && starts.length < 2) return null;
  return {
    before: line.slice(0, starts[0].at).trim(),
    options: starts.map(({ at, textAt }, i) => {
      const mark = /[*✓✔✅]/.test(line.slice(at, textAt)) ? "*" : "";
      return mark + line.slice(textAt, starts[i + 1]?.at).trim();
    }),
  };
}

const normalise = (text: string) => text.toLowerCase().replace(/[\s$.]+/g, "");

/** Which options an answer such as "B", "(b) 4", "A and C" or the option's own words refers to. */
function matchAnswer(answer: string, options: string[]): number[] {
  if (!answer || options.length === 0) return [];
  const exists = (index: number) => index >= 0 && index < options.length;
  const list = answer.replace(/[.\s]+$/, "");
  if (/^[A-H](?:\s*(?:,|and|&|\/)\s*[A-H])+$/i.test(list)) {
    return list.split(/\s*(?:,|and|&|\/)\s*/i).map((l) => LETTERS.indexOf(l.toUpperCase())).filter(exists);
  }
  const byText = options.findIndex((option) => normalise(option) === normalise(answer));
  if (byText >= 0) return [byText];
  const letter = /^(?:option\s*)?(?:\(([A-H])\)|([A-H])(?=$|\s*[.):,–-]))/i.exec(list);
  const index = letter ? LETTERS.indexOf((letter[1] ?? letter[2]).toUpperCase()) : -1;
  return exists(index) ? [index] : [];
}

/** Turns pasted text into a list of questions with their options and correct answers. */
export function parseQuestions(source: string): ParsedQuestion[] {
  const drafts: Draft[] = [];
  const answerKey = new Map<number, string>();
  let current: Draft | null = null;
  let target: Target = "text";
  let afterBlank = false;
  let inMathBlock = false;
  let inKey = false;

  const start = (text: string, number?: number) => {
    let intro = "";
    // Unnumbered text with no options before a numbered question was a heading, not a question.
    if (number !== undefined && current && current.number === undefined && !current.options.length && !current.answer) {
      intro = current.text.trim();
      drafts.pop();
    }
    current = { number, intro, text, options: [], answer: "", explanation: "" };
    drafts.push(current);
    target = "text";
  };

  const append = (draft: Draft, line: string) => {
    if (target === "option") {
      const option = draft.options[draft.options.length - 1];
      option.text += `${inMathBlock ? "\n" : " "}${line}`;
    } else {
      draft[target] += `${draft[target] ? "\n" : ""}${line}`;
    }
  };

  const addOption = (draft: Draft, raw: string, bold: boolean) => {
    const text = raw.replace(CORRECT_MARK, "").replace(CORRECT_MARK, "");
    draft.options.push({ text, marked: bold || text !== raw });
    target = "option";
  };

  const readLine = (raw: string) => {
    const isBold = /^\s*\*\*.+\*\*\s*$/.test(raw);
    const line = raw.replace(/\*\*/g, "").trim();

    if (inMathBlock && current) return append(current, line);
    if (!line) {
      if (current && target === "text" && current.text) current.text += "\n";
      afterBlank = true;
      return;
    }
    const wasBlank = afterBlank;
    afterBlank = false;

    // Answer key at the end: "Answers: 1. B  2. C", or the same on the lines below the heading.
    if (drafts.length > 0) {
      const heading = KEY_HEADING.exec(line);
      const rest = heading ? line.slice(heading[0].length) : line;
      if (heading && !rest) {
        inKey = true;
        target = "answer";
        return;
      }
      if ((heading || inKey) && KEY_LINE.test(rest)) {
        for (const [, number, letter] of rest.matchAll(KEY_ENTRY)) answerKey.set(Number(number), letter);
        inKey = true;
        return;
      }
      inKey = false;
    }

    const inlineAnswer = ANSWER.test(line) ? null : INLINE_ANSWER.exec(hideMath(line));
    if (inlineAnswer) {
      readLine(line.slice(0, inlineAnswer.index));
      readLine(line.slice(inlineAnswer.index).trim().replace(/^[([](.*)[)\]]$/, "$1"));
      return;
    }

    const question = QUESTION.exec(line);
    if (question) {
      const number = Number(question[1] ?? question[2]);
      const isNext =
        !current ||
        current.number === undefined ||
        current.options.length > 0 ||
        !!current.answer ||
        number === current.number + 1;
      if (isNext) {
        start("", number);
        if (question[3]) readText(question[3]);
        return;
      }
    }

    const answer = current && ANSWER.exec(line);
    if (current && answer) {
      current.answer = answer[1].trim();
      target = "answer";
      return;
    }
    const explanation = current && EXPLANATION.exec(line);
    if (current && explanation) {
      current.explanation = explanation[1];
      target = "explanation";
      return;
    }

    const answered = !!current && (current.options.length > 0 || !!current.answer);
    const options = current && splitOptions(line, current.options.length);
    if (current && options && !options.before) {
      options.options.forEach((option) => addOption(current as Draft, option, isBold));
      return;
    }
    if (!current || (wasBlank && answered)) {
      start("");
    }
    readText(line);
  };

  /** Question wording, which may carry its options on the same line. */
  const readText = (line: string) => {
    const draft = current as Draft;
    const inline = draft.options.length === 0 ? splitOptions(line, 0) : null;
    if (inline?.before) append(draft, inline.before);
    if (inline) inline.options.forEach((option) => addOption(draft, option, false));
    else append(draft, line);
  };

  for (const raw of escapeMoney(source.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ")).split("\n")) {
    readLine(raw);
    if (countMathFences(raw) % 2 === 1) inMathBlock = !inMathBlock;
  }

  return drafts
    .filter((draft) => draft.text.trim() || draft.options.length > 0)
    .map((draft, index) => {
      const number = draft.number ?? index + 1;
      const answer = (draft.answer || answerKey.get(number) || "").trim();
      const matches = matchAnswer(answer, draft.options.map((option) => option.text));
      const options = draft.options.map((option, i) => ({
        letter: LETTERS[i],
        text: toLatex(option.text.trim()),
        isCorrect: answer ? matches.includes(i) : option.marked,
      }));
      return {
        number,
        intro: toLatex(draft.intro),
        text: toLatex(draft.text.trim()),
        options,
        answer: matches.length > 0 ? "" : toLatex(answer),
        explanation: toLatex(draft.explanation.trim()),
      };
    });
}

/** The whole question as text, with its maths written for LearnDash. */
export function formatQuestion(question: ParsedQuestion): string {
  const correct = question.options.filter((option) => option.isCorrect).map((option) => option.letter).join(", ");
  const answer = correct || question.answer;
  return [
    question.intro && `${toLearnDash(question.intro)}\n`,
    `${question.number}. ${toLearnDash(question.text)}`,
    ...question.options.map((option) => `${option.letter}. ${toLearnDash(option.text)}`),
    answer && `Answer: ${toLearnDash(answer)}`,
    question.explanation && `Explanation: ${toLearnDash(question.explanation)}`,
  ]
    .filter(Boolean)
    .join("\n");
}
