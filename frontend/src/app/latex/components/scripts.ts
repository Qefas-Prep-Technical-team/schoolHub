/** Raised and lowered characters, as produced by Word and phone keyboards: x², H₂O, Fe³⁺. */
const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ";
const RAISED_VALUES = "0123456789+-n";
const LOWERED = "₀₁₂₃₄₅₆₇₈₉";

/** "²⁻" to "2-" */
export const lowerRaised = (text: string) =>
  text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]/g, (c) => RAISED_VALUES[RAISED.indexOf(c)]);

/** "₁₂" to "12" */
export const raiseLowered = (text: string) =>
  text.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => String(LOWERED.indexOf(c)));
