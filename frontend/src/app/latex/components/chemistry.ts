import { lowerRaised, raiseLowered } from "./scripts";

const ELEMENTS =
  "He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Sc|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|Np|Pu|Am|Cm|Bk|Cf|Es|Fm|Md|No|Lr|H|B|C|N|O|F|P|S|K|V|Y|I|W|U";
const DIGITS = "[\\d₀-₉]*";
const ATOMS = `(?:(?:${ELEMENTS})${DIGITS})+`;
const FORMULA = `(?:(?:${ELEMENTS})${DIGITS}|\\(${ATOMS}\\)${DIGITS})+(?:[.·]\\d*${ATOMS})?`;
// A typed + or - is a charge only at the end of a word, so "H2+O2" is still an addition.
const CHARGE = "(?:\\^\\{?\\d*[+-]\\}?|[⁰¹²³⁴-⁹]*[⁺⁻]|[+-](?=[\\s.,;:?!)]|$))";
const STATE = "(?: ?\\((?:s|l|g|aq)\\))";
const MASS_NUMBER = "[⁰¹²³⁴-⁹]+[₀-₉]*";
const SPECIES = `(?:e(?:[⁻]|\\^?-(?=\\s|$))|(?:\\d+ ?)?(?:${MASS_NUMBER})?${FORMULA}${CHARGE}?${STATE}?)`;
const ARROW = "(?:→|-+>|⇌|⇄|<=+>|<-+>|=)";
const CHEMISTRY = new RegExp(
  `(?<![\\w$\\\\^⁰¹²³⁴-⁹₀-₉.-])${SPECIES}(?:\\s*(?:\\+|${ARROW})\\s*${SPECIES})*(?![\\w$^²³⁴-⁹₀-₉-])`,
  "g",
);
const PARTS = new RegExp(`^(\\d*) ?(${MASS_NUMBER})?(${FORMULA}|e)(${CHARGE})?(${STATE})?$`);
const SPLIT = new RegExp(`(\\s+\\+\\s+|\\+(?=[\\dA-Z(])|\\s*${ARROW}\\s*)`);

/** Elements that exist as simple molecules. Other single-element names (B12, C4, N95) are not chemistry. */
const MOLECULES = /^(?:H2|O2|O3|N2|F2|Cl2|Br2|I2|P4|S8)$/;
const SIMPLE_IONS = /^(?:(?:H|Li|Na|K|Rb|Cs|Ag|Cu|Au)\+|(?:F|Cl|Br|I|OH|CN|SCN)-)$/;
const NOT_CHEMISTRY = /^(?:PS|KS|US|IP|UN|HP|UK|PH|NO|OS)\d+$/;
const REAL_EXCEPTIONS = /^(?:PH3|NO2|NO3)$/;

/** Whether a formula is recognisable on its own, without an equation around it. */
function isClearlyChemical(species: string, line: string): boolean {
  const parts = PARTS.exec(species);
  if (!parts) return false;
  const [, , massNumber, rawFormula, rawCharge = "", state] = parts;
  const formula = raiseLowered(rawFormula);
  const charge = lowerRaised(rawCharge).replace(/[\^{}]/g, "");
  if (massNumber || state) return true;
  if (SIMPLE_IONS.test(formula + charge)) return true;
  if (/[⁺⁻^]/.test(rawCharge)) return true;
  if (!/\d/.test(formula)) return false;

  const elements = new Set(formula.match(new RegExp(ELEMENTS, "g")));
  if (charge) return elements.size > 1 || /^[A-Z][a-z]?[1-4]$/.test(formula);
  if (/(?:^|\D)1(?!\d)/.test(formula)) return false; // H1N1, P1V1: a formula never writes a 1
  if (elements.size === 1) {
    // "F1 and F2" are two forces, not fluorine.
    const [element] = elements;
    return MOLECULES.test(formula) && !new RegExp(`${element}[1₁](?!\\d)`).test(line);
  }
  if (NOT_CHEMISTRY.test(formula) && !REAL_EXCEPTIONS.test(formula)) return false;
  return [...elements].some((element) => element !== "P" && element !== "V"); // P2V2 is gas law
}

function formatSpecies(species: string): string {
  const parts = PARTS.exec(species);
  if (!parts) return species;
  const [, coefficient, massNumber = "", rawFormula, rawCharge = "", state = ""] = parts;
  let formula = raiseLowered(rawFormula);
  let charge = lowerRaised(rawCharge).replace(/[\^{}]/g, "");
  if (/^[+-]$/.test(rawCharge)) {
    // Typed without raising: Fe2+ has charge 2+, SO42- is SO4 with charge 2-, NH4+ just +.
    const typed = /^[A-Z][a-z]?([1-4])$/.exec(formula) ?? /\d([1-4])$/.exec(formula);
    if (typed) {
      formula = formula.slice(0, -1);
      charge = typed[1] + charge;
    }
  }
  const mass = massNumber.replace(/^([^₀-₉]+)([₀-₉]*)$/, (_, top: string, bottom: string) =>
    `{}^{${lowerRaised(top)}}${bottom && `_{${raiseLowered(bottom)}}`}`);
  const body = formula
    .replace(/([A-Za-z)])(\d+)/g, "$1_{$2}")
    .replace(/[.·](?=\d*[A-Z])/, " \\cdot ");
  return `${coefficient}${mass}${body}${charge && `^{${charge}}`}${state.trim()}`;
}

function formatOperator(operator: string): string {
  const sign = operator.trim();
  if (sign === "+" || sign === "=") return ` ${sign} `;
  return /[⇌⇄<]/.test(sign) ? " \\rightleftharpoons " : " \\rightarrow ";
}

/** Wraps chemical formulas and equations in a line of plain text in `$\mathrm{...}$`. */
export function wrapChemistry(line: string): string {
  return line.replace(CHEMISTRY, (match) => {
    const pieces = match.split(SPLIT);
    const species = pieces.filter((_, index) => index % 2 === 0);
    const hasArrow = pieces.some((piece, index) => index % 2 === 1 && /[→⇌⇄>]/.test(piece));
    const isChemical =
      species.some((item) => isClearlyChemical(item, line)) ||
      (hasArrow && species.some((item) => new RegExp(`(?:${ELEMENTS}){2}`).test(item)));
    if (!isChemical) return match;
    return `$\\mathrm{${pieces.map((piece, index) => (index % 2 ? formatOperator(piece) : formatSpecies(piece))).join("")}}$`;
  });
}
