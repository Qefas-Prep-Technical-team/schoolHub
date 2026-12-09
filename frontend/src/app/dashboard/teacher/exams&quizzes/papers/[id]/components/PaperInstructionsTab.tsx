"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Eye,
  FileText,
  Loader2,
  Plus,
  Save,
  Tag,
  Trash2,
  Edit3,
  Link2,
} from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { examService } from "@/lib/api/services/examService";
import {
  INSTRUCTION_COLOR_PALETTE,
  getInstructionColorStyle,
  parsePaperInstructions,
  serializePaperInstructions,
  type InstructionColorId,
  type InstructionColorTag,
} from "@/lib/exams/paperInstructions";
import { cn } from "@/lib/utils";

interface QuestionItem {
  id: string;
  question?: string;
  order?: number;
}

interface PaperInstructionsTabProps {
  paperId: string;
  rawInstructions?: string | null;
  questions: QuestionItem[];
  readOnly?: boolean;
}

function createEmptyTag(index: number): InstructionColorTag {
  const paletteItem = INSTRUCTION_COLOR_PALETTE[index % INSTRUCTION_COLOR_PALETTE.length];
  return {
    id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: `Section ${String.fromCharCode(65 + (index % 26))}`,
    color: paletteItem.id,
    content: "",
    questionIds: [],
  };
}

function stripHtmlOrLatex(text?: string): string {
  if (!text) return "";
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export default function PaperInstructionsTab({
  paperId,
  rawInstructions,
  questions,
  readOnly = false,
}: PaperInstructionsTabProps) {
  const queryClient = useQueryClient();
  const parsedInitial = useMemo(
    () => parsePaperInstructions(rawInstructions),
    [rawInstructions]
  );

  const [general, setGeneral] = useState(parsedInitial.general);
  const [tags, setTags] = useState<InstructionColorTag[]>(parsedInitial.tags);
  const [previewTagIds, setPreviewTagIds] = useState<Record<string, boolean>>({});
  const [rangeInputs, setRangeInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    setGeneral(parsedInitial.general);
    setTags(parsedInitial.tags);
  }, [parsedInitial]);

  const currentSerialized = useMemo(
    () => serializePaperInstructions({ version: 1, general, tags }),
    [general, tags]
  );
  const initialSerialized = useMemo(
    () => serializePaperInstructions(parsedInitial),
    [parsedInitial]
  );
  const isDirty = currentSerialized !== initialSerialized;

  const saveMutation = useMutation({
    mutationFn: (instructionsPayload: string) =>
      examService.updateSubjectPaper(paperId, { instructions: instructionsPayload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["paper", paperId] });
      toast.success("Paper instructions saved!");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to save instructions";
      toast.error(msg);
    },
  });

  const handleSave = () => {
    saveMutation.mutate(currentSerialized);
  };

  const handleAddTag = () => {
    setTags((prev) => [...prev, createEmptyTag(prev.length)]);
  };

  const updateTag = (tagId: string, patch: Partial<InstructionColorTag>) => {
    setTags((prev) => prev.map((t) => (t.id === tagId ? { ...t, ...patch } : t)));
  };

  const deleteTag = (tagId: string) => {
    setTags((prev) => prev.filter((t) => t.id !== tagId));
  };

  const toggleQuestionForTag = (tagId: string, questionId: string) => {
    if (readOnly) return;
    setTags((prev) =>
      prev.map((t) => {
        if (t.id !== tagId) return t;
        const exists = t.questionIds.includes(questionId);
        return {
          ...t,
          questionIds: exists
            ? t.questionIds.filter((id) => id !== questionId)
            : [...t.questionIds, questionId],
        };
      })
    );
  };

  const applyRangeToTag = (tagId: string) => {
    const raw = (rangeInputs[tagId] || "").trim();
    if (!raw) return;

    const selectedIndices = new Set<number>();
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
      if (rangeMatch) {
        const start = Math.max(1, Number(rangeMatch[1]));
        const end = Math.min(questions.length, Number(rangeMatch[2]));
        for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
          if (i >= 1 && i <= questions.length) selectedIndices.add(i - 1);
        }
      } else if (/^\d+$/.test(trimmed)) {
        const idx = Number(trimmed) - 1;
        if (idx >= 0 && idx < questions.length) selectedIndices.add(idx);
      }
    }

    if (selectedIndices.size === 0) {
      toast.warning(`Enter valid question numbers between 1 and ${questions.length} (e.g. 1-5 or 1,3,5).`);
      return;
    }

    const ids = Array.from(selectedIndices)
      .sort((a, b) => a - b)
      .map((idx) => questions[idx]?.id)
      .filter((id): id is string => Boolean(id));

    updateTag(tagId, { questionIds: ids });
    toast.success(`Linked ${ids.length} question${ids.length === 1 ? "" : "s"}`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Save Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FileText size={18} className="text-primary" />
            <span>Paper Instructions &amp; Color Tags</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Set general instructions for the entire paper, and create color-tagged instructions linked to specific questions.
          </p>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2.5 shrink-0">
            {isDirty && (
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-2.5 py-1 rounded-full">
                Unsaved changes
              </span>
            )}
            <Button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending || !isDirty}
              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-10 px-5 gap-2 shadow-sm"
            >
              {saveMutation.isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              <span>Save Instructions</span>
            </Button>
          </div>
        )}
      </div>

      {/* General Paper Instructions */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              General Paper Instructions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shown at the top of the paper for all questions (e.g. &ldquo;Answer all questions. Calculators are not allowed.&rdquo;).
            </p>
          </div>
        </div>
        <Textarea
          value={general}
          onChange={(e) => setGeneral(e.target.value)}
          disabled={readOnly}
          placeholder="Answer all questions carefully. Read each section instruction before answering..."
          className="rounded-xl min-h-[110px] border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 text-sm leading-relaxed"
        />
        <p className="text-[11px] text-slate-400">Supports LaTeX ($x^2$) and Markdown formatting.</p>
      </div>

      {/* Color-Tagged Instructions */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Tag size={15} className="text-primary" />
              <span>Color-Tagged Question Instructions ({tags.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each color tag links an instruction block to specific questions. Students see the tagged instruction right above its linked questions.
            </p>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              onClick={handleAddTag}
              className="rounded-xl font-bold text-xs h-9 px-4 gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
            >
              <Plus size={14} />
              <span>Add Color Tag Instruction</span>
            </Button>
          )}
        </div>

        {tags.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-8 text-center space-y-3">
            <div className="mx-auto h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <Tag size={20} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                No color-tagged instructions yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Create a color tag (for example, &ldquo;Section A: Questions 1–5&rdquo; or &ldquo;Use the diagram below for Q6–Q10&rdquo;) and link it to the matching questions.
              </p>
            </div>
            {!readOnly && (
              <Button
                type="button"
                onClick={handleAddTag}
                className="rounded-xl font-bold text-xs h-9 px-4 gap-1.5"
              >
                <Plus size={14} />
                <span>Create First Color Tag</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {tags.map((tag) => {
              const colorStyle = getInstructionColorStyle(tag.color);
              const isPreview = Boolean(previewTagIds[tag.id]);

              return (
                <div
                  key={tag.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs"
                >
                  {/* Color Accent Strip */}
                  <div className={cn("h-1.5 w-full", colorStyle.dot)} />

                  <div className="p-5 sm:p-6 space-y-5">
                    {/* Top Row: Color Picker + Label + Preview/Delete */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border shrink-0",
                            colorStyle.badge
                          )}
                        >
                          <span className={cn("h-2.5 w-2.5 rounded-full", colorStyle.dot)} />
                          {tag.label || "Untitled Tag"}
                        </span>

                        <Input
                          value={tag.label}
                          onChange={(e) => updateTag(tag.id, { label: e.target.value })}
                          disabled={readOnly}
                          placeholder="Tag name (e.g. Section A, Passage 1)"
                          className="h-9 rounded-xl max-w-xs text-sm font-semibold"
                        />

                        {/* Color Swatches */}
                        {!readOnly && (
                          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
                            {INSTRUCTION_COLOR_PALETTE.map((c) => {
                              const active = tag.color === c.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  title={c.name}
                                  onClick={() => updateTag(tag.id, { color: c.id as InstructionColorId })}
                                  className={cn(
                                    "h-5 w-5 rounded-full transition-transform cursor-pointer flex items-center justify-center",
                                    c.dot,
                                    active ? `ring-2 ring-offset-2 dark:ring-offset-slate-950 ${c.ring} scale-110` : "opacity-75 hover:opacity-100"
                                  )}
                                >
                                  {active && <Check size={11} className="text-white" strokeWidth={3} />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewTagIds((prev) => ({ ...prev, [tag.id]: !prev[tag.id] }))
                          }
                          className="h-8 rounded-xl text-xs font-bold gap-1.5"
                        >
                          {isPreview ? <Edit3 size={12} /> : <Eye size={12} />}
                          <span>{isPreview ? "Edit" : "Preview"}</span>
                        </Button>
                        {!readOnly && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteTag(tag.id)}
                            className="h-8 rounded-xl text-xs font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 gap-1.5"
                          >
                            <Trash2 size={13} />
                            <span>Remove</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Instruction Content */}
                    {isPreview ? (
                      <div className={cn("p-4 rounded-xl border", colorStyle.banner)}>
                        {tag.content ? (
                          <LaTeXRenderer content={tag.content} />
                        ) : (
                          <p className="text-xs italic opacity-70">No instruction text entered yet.</p>
                        )}
                      </div>
                    ) : (
                      <Textarea
                        value={tag.content}
                        onChange={(e) => updateTag(tag.id, { content: e.target.value })}
                        disabled={readOnly}
                        placeholder="Write the instruction for the linked questions (e.g. 'For questions 1 to 5, choose the option nearest in meaning to the underlined word.')..."
                        className="rounded-xl min-h-[95px] border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 text-sm"
                      />
                    )}

                    {/* Link Questions Section */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Link2 size={14} className="text-slate-400" />
                          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            Linked Questions ({tag.questionIds.length})
                          </span>
                        </div>

                        {!readOnly && questions.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={rangeInputs[tag.id] || ""}
                                onChange={(e) =>
                                  setRangeInputs((prev) => ({ ...prev, [tag.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    applyRangeToTag(tag.id);
                                  }
                                }}
                                placeholder="e.g. 1-5 or 1,3,5"
                                className="h-8 w-36 rounded-lg text-xs"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => applyRangeToTag(tag.id)}
                                className="h-8 rounded-lg text-xs font-bold px-2.5"
                              >
                                Apply
                              </Button>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                updateTag(tag.id, { questionIds: questions.map((q) => q.id) })
                              }
                              className="h-8 rounded-lg text-xs font-bold text-primary"
                            >
                              Select All
                            </Button>
                            {tag.questionIds.length > 0 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => updateTag(tag.id, { questionIds: [] })}
                                className="h-8 rounded-lg text-xs font-bold text-slate-500"
                              >
                                Clear
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      {questions.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          Add questions in the Questions tab first, then link them to this color tag here.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {questions.map((q, idx) => {
                            const isLinked = tag.questionIds.includes(q.id);
                            const snippet = stripHtmlOrLatex(q.question).slice(0, 60);
                            return (
                              <button
                                key={q.id}
                                type="button"
                                disabled={readOnly}
                                onClick={() => toggleQuestionForTag(tag.id, q.id)}
                                title={snippet ? `Q${idx + 1}: ${snippet}` : `Question ${idx + 1}`}
                                className={cn(
                                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:cursor-not-allowed",
                                  isLinked
                                    ? colorStyle.badge
                                    : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                )}
                              >
                                {isLinked ? (
                                  <span className={cn("h-2 w-2 rounded-full", colorStyle.dot)} />
                                ) : null}
                                <span>Q{idx + 1}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Save Button when dirty */}
      {!readOnly && isDirty && (
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-10 px-6 gap-2 shadow-sm"
          >
            {saveMutation.isPending ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Save size={15} />
            )}
            <span>Save All Instructions</span>
          </Button>
        </div>
      )}
    </div>
  );
}

