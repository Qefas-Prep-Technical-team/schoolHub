import { wrapChemistry } from "./chemistry";
import { lowerRaised, raiseLowered } from "./scripts";

const SYMBOLS: Record<string, string> = {
  "×": "\\times ", "÷": "\\div ", "±": "\\pm ", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "≈": "\\approx ",
  "→": "\\rightarrow ", "∞": "\\infty ", "−": "-",
  "½": "\\frac{1}{2}", "¼": "\\frac{1}{4}", "¾": "\\frac{3}{4}", "⅓": "\\frac{1}{3}", "⅔": "\\frac{2}{3}",
  "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "δ": "\\delta ", "ε": "\\varepsilon ", "η": "\\eta ",
  "θ": "\\theta ", "λ": "\\lambda ", "μ": "\\mu ", "µ": "\\mu ", "π": "\\pi ", "ρ": "\\rho ", "σ": "\\sigma ",
  "τ": "\\tau ", "φ": "\\phi ", "ω": "\\omega ", "Δ": "\\Delta ", "Σ": "\\Sigma ", "Φ": "\\Phi ", "Ω": "\\Omega ",
};
const SYMBOL = new RegExp(`[${Object.keys(SYMBOLS).join("")}]`, "g");

/** Something that can only be maths: a LaTeX command, a power, a root, or raised/lowered digits. */
const IS_MATH = /\\[a-zA-Z]+|[\w)\]}]\^[\w({+-]|√|\bsqrt\(|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ₀₁₂₃₄₅₆₇₈₉]/;
const IS_OPERATOR = /^(?:[-+=<>/*×÷±≤≥≠≈→−]|->|\\(?:times|div|pm|le|ge|leq|geq|ne|neq|approx|rightarrow|to|cdot))$/;
/** A number, variable or bracketed part such as 5x, f(x), ½mv, λ or 22/7. Longer runs of letters are words. */
const IS_OPERAND = /^(?!.*[a-zA-Z]{3})[-+−]?[\da-zA-Zα-ωΔΣΦΩµ½¼¾⅓⅔∞.()[\]/]+$/;
const IS_RELATION = /^(?:[=<>≤≥≠≈]|\\(?:le|ge|leq|geq|ne|neq|approx))$/;
/** Units after a number, such as m/s² or kgm⁻³. They are written upright. */
const UNIT = "[kcdmnMGμµ]?(?:mol|Pa|Hz|m|g|s|N|J|W|V|A|K|C|L|h)";
const IS_UNIT = new RegExp(`^(?=.{1,14}$)${UNIT}(?:(?:[⁻¹²³]+|\\^-?\\d|[/·])?${UNIT})*(?:[⁻¹²³]+|\\^-?\\d)$`);
const TRAILING_PUNCTUATION = /[.,;:?!]+$/;

function formatFormula(source: string): string {
  return source
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+/g, (run) => `^{${lowerRaised(run)}}`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, (run) => `_{${raiseLowered(run)}}`)
    .replace(/(?:√|\bsqrt)\(([^()]*)\)/g, "\\sqrt{$1}")
    .replace(/√\s*(\d+(?:\.\d+)?|[a-zA-Z])/g, "\\sqrt{$1}")
    .replace(/\^\(([^()]*)\)/g, "^{$1}")
    .replace(/\^([+-]?\d+|-[a-zA-Z])/g, "^{$1}")
    .replace(/->/g, "→")
    .replace(SYMBOL, (c) => SYMBOLS[c])
    .replace(/ {2,}/g, " ")
    .trim();
}

const braceDepth = (text: string) =>
  (text.match(/(?<!\\)\{/g)?.length ?? 0) - (text.match(/(?<!\\)\}/g)?.length ?? 0);

/** Without a power, root or command, a run such as "3x - 7 = 11" is maths but "2 - 3" may be prose. */
function isFormula(run: string[]): boolean {
  if (run.some((word) => IS_MATH.test(word))) return true;
  if (run.length === 1) return /^[-+−]?\d+[xyz]\W*$/.test(run[0]); // 6x, but not 5m or 7s
  const text = run.join("");
  return run.some((word) => IS_RELATION.test(word)) || (/[a-zA-Z]/.test(text) && /\d/.test(text));
}

/** Wraps the maths in a line of plain text in `$...$`, leaving the words around it alone. */
function wrapPlainMath(line: string): string {
  // Words, with `\frac{a + b}{c}` kept together as one.
  const words: string[] = [];
  let depth = 0;
  for (const word of line.split(/ +/)) {
    if (depth > 0) words[words.length - 1] += ` ${word}`;
    else words.push(word);
    depth = Math.max(0, depth + braceDepth(word));
  }

  const isOperator = (word?: string) => !!word && IS_OPERATOR.test(word);
  const isOperand = (word?: string) =>
    !!word && !isOperator(word) && (IS_MATH.test(word) || IS_OPERAND.test(word.replace(TRAILING_PUNCTUATION, "")));

  const out: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    // A formula is one operand, or several joined by operators: "x^2", "3x - 7 = 11".
    const run = [words[i]];
    const isUnit = IS_UNIT.test(words[i].replace(TRAILING_PUNCTUATION, "")) && /\d\$?$/.test(out[out.length - 1] ?? "");
    while (isOperand(words[i]) && !TRAILING_PUNCTUATION.test(words[i]) && isOperator(words[i + 1]) && isOperand(words[i + 2])) {
      run.push(words[i + 1], words[i + 2]);
      i += 2;
      // "1/2 mv^2": a fraction multiplies the term written after it.
      if (/^\d+\/\d+$/.test(words[i]) && words[i + 1] && IS_MATH.test(words[i + 1]) && !isOperator(words[i + 1])) {
        run.push(words[i + 1]);
        i += 1;
      }
    }
    if (!isOperand(run[0]) || !isFormula(run)) {
      out.push(...run);
      continue;
    }
    let formula = run.join(" ");
    let before = "";
    let after = formula.match(TRAILING_PUNCTUATION)?.[0] ?? "";
    formula = formula.slice(0, formula.length - after.length);
    // Brackets that belong to the sentence, as in "(take x = 3)", stay outside the formula.
    const count = (bracket: string) => formula.split(bracket).length - 1;
    while (formula.endsWith(")") && count(")") > count("(")) {
      formula = formula.slice(0, -1);
      after = `)${after}`;
    }
    while (formula.startsWith("(") && count("(") > count(")")) {
      formula = formula.slice(1);
      before += "(";
    }
    out.push(`${before}$${isUnit ? `\\mathrm{${formatFormula(formula)}}` : formatFormula(formula)}$${after}`);
  }
  return out.join(" ");
}

const MATH = /(\$\$[\s\S]+?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$)/;

function wrapLine(line: string): string {
  // "6.02 x 10^23" uses the letter x as a times sign.
  const scientific = line.replace(/(\d) ?[xX*] ?(?=10(?:\^|[⁻¹²³⁴-⁹]))/g, "$1 × ");
  return wrapChemistry(scientific)
    .split(MATH)
    .map((part, index) => (index % 2 ? part : wrapPlainMath(part)))
    .join("");
}

/**
 * Makes pasted text display correctly on Qefas Hub: `\(...\)` and `\[...\]` become `$` delimiters,
 * and maths or chemistry typed without any delimiters (x^2, √3, H2SO4, \frac{1}{2}) is wrapped in `$`.
 */
export function toLatex(text: string): string {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `$$${body}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body.trim()}$`)
    .split(MATH)
    .map((part, index) => (index % 2 ? part : part.split("\n").map(wrapLine).join("\n")))
    .join("");
}
