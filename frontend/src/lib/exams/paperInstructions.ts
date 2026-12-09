export type InstructionColorId =
  | "blue"
  | "emerald"
  | "violet"
  | "amber"
  | "rose"
  | "cyan"
  | "indigo"
  | "orange";

export interface InstructionColorStyle {
  id: InstructionColorId;
  name: string;
  dot: string;
  badge: string;
  banner: string;
  ring: string;
}

export const INSTRUCTION_COLOR_PALETTE: InstructionColorStyle[] = [
  {
    id: "blue",
    name: "Blue",
    dot: "bg-blue-500",
    badge:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
    banner:
      "bg-blue-50/80 border-blue-200 text-blue-950 dark:bg-blue-950/35 dark:border-blue-800/70 dark:text-blue-100",
    ring: "ring-blue-500",
  },
  {
    id: "emerald",
    name: "Emerald",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    banner:
      "bg-emerald-50/80 border-emerald-200 text-emerald-950 dark:bg-emerald-950/35 dark:border-emerald-800/70 dark:text-emerald-100",
    ring: "ring-emerald-500",
  },
  {
    id: "violet",
    name: "Violet",
    dot: "bg-violet-500",
    badge:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
    banner:
      "bg-violet-50/80 border-violet-200 text-violet-950 dark:bg-violet-950/35 dark:border-violet-800/70 dark:text-violet-100",
    ring: "ring-violet-500",
  },
  {
    id: "amber",
    name: "Amber",
    dot: "bg-amber-500",
    badge:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    banner:
      "bg-amber-50/80 border-amber-200 text-amber-950 dark:bg-amber-950/35 dark:border-amber-800/70 dark:text-amber-100",
    ring: "ring-amber-500",
  },
  {
    id: "rose",
    name: "Rose",
    dot: "bg-rose-500",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    banner:
      "bg-rose-50/80 border-rose-200 text-rose-950 dark:bg-rose-950/35 dark:border-rose-800/70 dark:text-rose-100",
    ring: "ring-rose-500",
  },
  {
    id: "cyan",
    name: "Cyan",
    dot: "bg-cyan-500",
    badge:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30",
    banner:
      "bg-cyan-50/80 border-cyan-200 text-cyan-950 dark:bg-cyan-950/35 dark:border-cyan-800/70 dark:text-cyan-100",
    ring: "ring-cyan-500",
  },
  {
    id: "indigo",
    name: "Indigo",
    dot: "bg-indigo-500",
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    banner:
      "bg-indigo-50/80 border-indigo-200 text-indigo-950 dark:bg-indigo-950/35 dark:border-indigo-800/70 dark:text-indigo-100",
    ring: "ring-indigo-500",
  },
  {
    id: "orange",
    name: "Orange",
    dot: "bg-orange-500",
    badge:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
    banner:
      "bg-orange-50/80 border-orange-200 text-orange-950 dark:bg-orange-950/35 dark:border-orange-800/70 dark:text-orange-100",
    ring: "ring-orange-500",
  },
];

export interface InstructionColorTag {
  id: string;
  label: string;
  color: InstructionColorId;
  content: string;
  questionIds: string[];
}

export interface StructuredPaperInstructions {
  version: 1;
  general: string;
  tags: InstructionColorTag[];
}

const PREFIX = "__QEFAS_INSTRUCTIONS_V1__:";

export function getInstructionColorStyle(color?: string): InstructionColorStyle {
  return (
    INSTRUCTION_COLOR_PALETTE.find((c) => c.id === color) ||
    INSTRUCTION_COLOR_PALETTE[0]
  );
}

export function parsePaperInstructions(
  raw?: string | null
): StructuredPaperInstructions {
  if (!raw || typeof raw !== "string") {
    return { version: 1, general: "", tags: [] };
  }

  if (raw.startsWith(PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(PREFIX.length)) as Partial<StructuredPaperInstructions>;
      const tags: InstructionColorTag[] = Array.isArray(parsed?.tags)
        ? parsed.tags
            .filter((t): t is InstructionColorTag => Boolean(t && typeof t.id === "string"))
            .map((t) => ({
              id: t.id,
              label: typeof t.label === "string" ? t.label : "Instruction",
              color: INSTRUCTION_COLOR_PALETTE.some((c) => c.id === t.color)
                ? t.color
                : "blue",
              content: typeof t.content === "string" ? t.content : "",
              questionIds: Array.isArray(t.questionIds)
                ? t.questionIds.filter((qid): qid is string => typeof qid === "string")
                : [],
            }))
        : [];
      return {
        version: 1,
        general: typeof parsed?.general === "string" ? parsed.general : "",
        tags,
      };
    } catch {
      return { version: 1, general: raw, tags: [] };
    }
  }

  return { version: 1, general: raw, tags: [] };
}

export function serializePaperInstructions(
  data: StructuredPaperInstructions
): string {
  const cleanGeneral = (data.general || "").trim();
  const cleanTags = (data.tags || []).map((t) => ({
    ...t,
    label: t.label.trim() || "Section Instruction",
    content: t.content.trim(),
    questionIds: Array.from(new Set(t.questionIds)),
  }));

  if (cleanTags.length === 0) {
    return cleanGeneral;
  }

  return `${PREFIX}${JSON.stringify({
    version: 1,
    general: cleanGeneral,
    tags: cleanTags,
  })}`;
}

export function getTagsForQuestion(
  parsed: StructuredPaperInstructions,
  questionId?: string | null
): InstructionColorTag[] {
  if (!questionId || !parsed.tags.length) return [];
  return parsed.tags.filter((tag) => tag.questionIds.includes(questionId));
}

