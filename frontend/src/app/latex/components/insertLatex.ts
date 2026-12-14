/** Whether the end of `text` falls inside an unclosed `$...$` or `$$...$$`. */
function endsInsideMath(text: string): boolean {
  let open = "";
  for (const [token] of text.matchAll(/\\\$|\$\$|\$/g)) {
    if (token === "\\$") continue; // an escaped dollar sign is plain text
    if (!open) open = token;
    else if (open === token) open = "";
  }
  return open !== "";
}

/**
 * Replaces `start..end` of `text` with a `$`-wrapped formula and returns the new text and cursor.
 * Inside existing maths the formula's own `$` signs are dropped; next to another formula a space
 * is added. Otherwise the `$` signs would run together and break both formulas.
 */
export function insertLatex(text: string, start: number, end: number, latex: string) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const formula = endsInsideMath(before)
    ? ` ${latex.replace(/^\$+|\$+$/g, "")} `
    : `${before.endsWith("$") ? " " : ""}${latex}${after.startsWith("$") ? " " : ""}`;
  return { text: before + formula + after, caret: start + formula.length };
}
