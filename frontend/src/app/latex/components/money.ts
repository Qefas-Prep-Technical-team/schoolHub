/**
 * Escapes `$` signs that are prices, so "from $5 to $10" is not read as a formula between two `$`.
 * A price is a `$` before a number whose next `$` could not end a formula: it has a space before
 * it or another number after it. `$5$` and `$2 + 3$` are still maths.
 */
export function escapeMoney(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      let out = "";
      let rest = line;
      for (;;) {
        const open = /(?<![\\$])\$(?!\$)/.exec(rest);
        if (!open) return out + rest;
        const afterOpen = rest.slice(open.index + 1);
        const close = /(?<!\\)\$/.exec(afterOpen);
        const isPrice =
          /^\d/.test(afterOpen) &&
          (!close || /\s$/.test(afterOpen.slice(0, close.index)) || /^\d/.test(afterOpen.slice(close.index + 1)));
        if (isPrice) {
          out += `${rest.slice(0, open.index)}\\$`;
          rest = afterOpen;
        } else if (close) {
          const end = open.index + 1 + close.index + 1;
          out += rest.slice(0, end);
          rest = rest.slice(end);
        } else {
          return out + rest;
        }
      }
    })
    .join("\n");
}
