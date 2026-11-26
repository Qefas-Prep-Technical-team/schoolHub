"use client";

import React, { useRef } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Code,
  ListOrdered,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "react-toastify";
import type { TutorialStep } from "@/lib/tutorials/tutorialData";

interface EditorChecklistStepProps {
  steps: TutorialStep[];
  onStepsChange: (steps: TutorialStep[]) => void;
  stepsInputMode: "form" | "json";
  onStepsInputModeChange: (mode: "form" | "json") => void;
  stepsJsonRaw: string;
  onStepsJsonRawChange: (val: string) => void;
  stepsJsonError: string | null;
  onStepsJsonErrorChange: (err: string | null) => void;
  takeaways: string[];
  onTakeawaysChange: (items: string[]) => void;
  takeawaysInputMode: "form" | "json";
  onTakeawaysInputModeChange: (mode: "form" | "json") => void;
  takeawaysJsonRaw: string;
  onTakeawaysJsonRawChange: (val: string) => void;
  takeawaysJsonError: string | null;
  onTakeawaysJsonErrorChange: (err: string | null) => void;
}

export default function EditorChecklistStep({
  steps,
  onStepsChange,
  stepsInputMode,
  onStepsInputModeChange,
  stepsJsonRaw,
  onStepsJsonRawChange,
  stepsJsonError,
  onStepsJsonErrorChange,
  takeaways,
  onTakeawaysChange,
  takeawaysInputMode,
  onTakeawaysInputModeChange,
  takeawaysJsonRaw,
  onTakeawaysJsonRawChange,
  takeawaysJsonError,
  onTakeawaysJsonErrorChange,
}: EditorChecklistStepProps) {
  const stepsFileRef = useRef<HTMLInputElement>(null);
  const takeawaysFileRef = useRef<HTMLInputElement>(null);

  const parseStepsJson = (raw: string): TutorialStep[] | null => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        onStepsJsonErrorChange("JSON must be an array of objects: [{ title, description, tips }]");
        return null;
      }
      const normalized: TutorialStep[] = parsed.map((entry, idx) => {
        const obj = (entry ?? {}) as Record<string, unknown>;
        return {
          title: String(obj.title || `Step ${idx + 1}`),
          description: String(obj.description || ""),
          tips: obj.tips ? String(obj.tips) : undefined,
        };
      });
      onStepsJsonErrorChange(null);
      return normalized;
    } catch (err) {
      onStepsJsonErrorChange(
        `Invalid JSON: ${err instanceof Error ? err.message : "Check syntax"}`
      );
      return null;
    }
  };

  const parseTakeawaysJson = (raw: string): string[] | null => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        onTakeawaysJsonErrorChange('JSON must be an array of strings: ["Point 1", "Point 2"]');
        return null;
      }
      onTakeawaysJsonErrorChange(null);
      return parsed.map((item) => (typeof item === "string" ? item : JSON.stringify(item)));
    } catch (err) {
      onTakeawaysJsonErrorChange(
        `Invalid JSON: ${err instanceof Error ? err.message : "Check syntax"}`
      );
      return null;
    }
  };

  const handleSwitchStepsMode = (mode: "form" | "json") => {
    if (mode === "json") {
      onStepsJsonRawChange(JSON.stringify(steps, null, 2));
      onStepsJsonErrorChange(null);
      onStepsInputModeChange("json");
      return;
    }
    const parsed = parseStepsJson(stepsJsonRaw);
    if (parsed) {
      onStepsChange(parsed);
      onStepsInputModeChange("form");
    }
  };

  const handleSwitchTakeawaysMode = (mode: "form" | "json") => {
    if (mode === "json") {
      onTakeawaysJsonRawChange(JSON.stringify(takeaways, null, 2));
      onTakeawaysJsonErrorChange(null);
      onTakeawaysInputModeChange("json");
      return;
    }
    const parsed = parseTakeawaysJson(takeawaysJsonRaw);
    if (parsed) {
      onTakeawaysChange(parsed);
      onTakeawaysInputModeChange("form");
    }
  };

  const handleStepsFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "");
      const parsed = parseStepsJson(text);
      if (parsed) {
        onStepsChange(parsed);
        onStepsJsonRawChange(JSON.stringify(parsed, null, 2));
        onStepsInputModeChange("form");
        toast.success(`Imported ${parsed.length} steps from ${file.name}`);
      } else {
        toast.error("Invalid steps JSON file");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  const handleTakeawaysFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "");
      const parsed = parseTakeawaysJson(text);
      if (parsed) {
        onTakeawaysChange(parsed);
        onTakeawaysJsonRawChange(JSON.stringify(parsed, null, 2));
        onTakeawaysInputModeChange("form");
        toast.success(`Imported ${parsed.length} takeaways from ${file.name}`);
      } else {
        toast.error("Invalid takeaways JSON file");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Action Steps Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ListOrdered size={17} className="text-indigo-500" />
              <span>Step-by-Step Action Checklist</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ordered steps displayed directly beneath the video walkthrough.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleSwitchStepsMode("form")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  stepsInputMode === "form"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Visual
              </button>
              <button
                type="button"
                onClick={() => handleSwitchStepsMode("json")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  stepsInputMode === "json"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Code size={12} />
                <span>JSON</span>
              </button>
            </div>

            {stepsInputMode === "form" ? (
              <button
                type="button"
                onClick={() =>
                  onStepsChange([
                    ...steps,
                    { title: `Step ${steps.length + 1}`, description: "", tips: "" },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Step</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => stepsFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={stepsFileRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleStepsFileUpload}
                  className="hidden"
                />
              </>
            )}
          </div>
        </div>

        {stepsInputMode === "form" ? (
          <div className="space-y-3.5">
            {steps.map((step, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Step {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (steps.length <= 1) {
                        toast.warning("Keep at least one step");
                        return;
                      }
                      onStepsChange(steps.filter((_, i) => i !== idx));
                    }}
                    className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Remove step"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => {
                    const next = [...steps];
                    next[idx] = { ...next[idx], title: e.target.value };
                    onStepsChange(next);
                  }}
                  placeholder="Step heading..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <textarea
                  rows={2}
                  value={step.description}
                  onChange={(e) => {
                    const next = [...steps];
                    next[idx] = { ...next[idx], description: e.target.value };
                    onStepsChange(next);
                  }}
                  placeholder="Explain what the user should do..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={step.tips || ""}
                  onChange={(e) => {
                    const next = [...steps];
                    next[idx] = { ...next[idx], tips: e.target.value };
                    onStepsChange(next);
                  }}
                  placeholder="Optional Pro Tip..."
                  className="w-full px-3.5 py-1.5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={9}
              value={stepsJsonRaw}
              onChange={(e) => {
                onStepsJsonRawChange(e.target.value);
                onStepsJsonErrorChange(null);
              }}
              spellCheck={false}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-emerald-400 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {stepsJsonError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{stepsJsonError}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Key Takeaways Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BookmarkCheck size={17} className="text-indigo-500" />
              <span>Key Learning Takeaways</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Short bullet highlights shown on the spotlight card and detail page.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleSwitchTakeawaysMode("form")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  takeawaysInputMode === "form"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Visual
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTakeawaysMode("json")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  takeawaysInputMode === "json"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Code size={12} />
                <span>JSON</span>
              </button>
            </div>

            {takeawaysInputMode === "form" ? (
              <button
                type="button"
                onClick={() => onTakeawaysChange([...takeaways, ""])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Takeaway</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => takeawaysFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={takeawaysFileRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleTakeawaysFileUpload}
                  className="hidden"
                />
              </>
            )}
          </div>
        </div>

        {takeawaysInputMode === "form" ? (
          <div className="space-y-2.5">
            {takeaways.map((takeaway, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                <input
                  type="text"
                  value={takeaway}
                  onChange={(e) => {
                    const next = [...takeaways];
                    next[idx] = e.target.value;
                    onTakeawaysChange(next);
                  }}
                  placeholder="Key outcome or takeaway..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() =>
                    onTakeawaysChange(takeaways.filter((_, i) => i !== idx))
                  }
                  className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={7}
              value={takeawaysJsonRaw}
              onChange={(e) => {
                onTakeawaysJsonRawChange(e.target.value);
                onTakeawaysJsonErrorChange(null);
              }}
              spellCheck={false}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-emerald-400 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {takeawaysJsonError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{takeawaysJsonError}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

