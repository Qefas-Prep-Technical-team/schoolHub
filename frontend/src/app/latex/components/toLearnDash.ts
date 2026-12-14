/** LaTeX environments that are laid out over several lines. */
const TALL_ENVIRONMENT = /\\begin\{(?:cases|align|aligned|gather|gathered|split|array)\*?\}/;
const ENVIRONMENT = /\\begin\{(\w+\*?)\}[\s\S]*?\\end\{\1\}/g;

/** Maths typed over several lines, or with `\\` line breaks that are not just rows of a matrix. */
const isMultiLine = (body: string) =>
  body.includes("\n") || TALL_ENVIRONMENT.test(body) || body.replace(ENVIRONMENT, "").includes("\\\\");

/**
 * Rewrites `$` maths in the form LearnDash displays:
 *  - one line: `\(x + 1\)`, with no space inside the brackets;
 *  - several lines: `\[ ... \]`, also used for a formula on a line of its own in a longer question.
 *    Formulas on consecutive lines share one pair of brackets: `\[ x + y = 7 \\ x - y = 3 \]`.
 * The result never has a line break inside the brackets, because WordPress turns those into HTML
 * that stops the formula from displaying. LaTeX treats them as spaces, so nothing changes.
 */
export function toLearnDash(text: string): string {
  const isLongText = text.trim().includes("\n");
  return text
    .split(/(\$\$[\s\S]+?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$)/)
    .map((part, index, parts) => {
      if (index % 2 === 0) return part.replace(/\\\$/g, "$");
      const body = part.replace(/^\$+|\$+$/g, "").trim();
      const before = parts[index - 1];
      const after = parts[index + 1];
      const isAlone =
        (/\n[ \t]*$/.test(before) || (index === 1 && !before.trim())) &&
        (/^[ \t]*\n/.test(after) || (index === parts.length - 2 && !after.trim()));
      const formula = body.replace(/\s*\n\s*/g, " ");
      return isMultiLine(body) || (isLongText && isAlone) ? `\\[ ${formula} \\]` : `\\(${formula}\\)`;
    })
    .join("")
    .replace(/ \\\][ \t]*\n[ \t]*\\\[ /g, " \\\\ ");
}
