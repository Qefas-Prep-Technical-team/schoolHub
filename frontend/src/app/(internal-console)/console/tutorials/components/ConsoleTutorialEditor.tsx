"use client";

import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ListOrdered,
  Loader2,
  Save,
  Sigma,
  Video,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  generateTutorialSlug,
  type TutorialItem,
  type TutorialStep,
} from "@/lib/tutorials/tutorialData";
import EditorBasicStep from "./EditorBasicStep";
import EditorMediaStep from "./EditorMediaStep";
import EditorGuideStep from "./EditorGuideStep";
import EditorChecklistStep from "./EditorChecklistStep";

type EditorTabId = "basic" | "media" | "guide" | "checklist";

const EDITOR_TABS: { id: EditorTabId; label: string; icon: typeof FileText }[] = [
  { id: "basic", label: "1. Details", icon: FileText },
  { id: "media", label: "2. Video & Poster", icon: Video },
  { id: "guide", label: "3. Written Guide", icon: Sigma },
  { id: "checklist", label: "4. Steps & Takeaways", icon: ListOrdered },
];

interface ConsoleTutorialEditorProps {
  initialTutorial: TutorialItem | null;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (payload: TutorialItem) => Promise<void>;
}

export default function ConsoleTutorialEditor({
  initialTutorial,
  isSaving,
  onCancel,
  onSave,
}: ConsoleTutorialEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTabId>("basic");

  const [title, setTitle] = useState(initialTutorial?.title ?? "");
  const [summary, setSummary] = useState(initialTutorial?.summary ?? "");
  const [role, setRole] = useState<TutorialItem["role"]>(
    initialTutorial?.role ?? "ADMIN"
  );
  const [category, setCategory] = useState<TutorialItem["category"]>(
    initialTutorial?.category ?? "Setup"
  );
  const [duration, setDuration] = useState(initialTutorial?.duration ?? "5:00");
  const [difficulty, setDifficulty] = useState<TutorialItem["difficulty"]>(
    initialTutorial?.difficulty ?? "Beginner"
  );
  const [featured, setFeatured] = useState(Boolean(initialTutorial?.featured));
  const [videoUrl, setVideoUrl] = useState(initialTutorial?.videoUrl ?? "");
  const [thumbnail, setThumbnail] = useState(
    initialTutorial?.thumbnail ?? "/image/backgroundSchool.jpg"
  );
  const [extractedThumbnails, setExtractedThumbnails] = useState<string[]>(
    initialTutorial?.thumbnail ? [initialTutorial.thumbnail] : []
  );
  const [richText, setRichText] = useState(initialTutorial?.richTextGuide ?? "");

  const [steps, setSteps] = useState<TutorialStep[]>(
    initialTutorial?.steps && initialTutorial.steps.length > 0
      ? [...initialTutorial.steps]
      : [{ title: "", description: "", tips: "" }]
  );
  const [stepsInputMode, setStepsInputMode] = useState<"form" | "json">("form");
  const [stepsJsonRaw, setStepsJsonRaw] = useState("");
  const [stepsJsonError, setStepsJsonError] = useState<string | null>(null);

  const [takeaways, setTakeaways] = useState<string[]>(
    initialTutorial?.keyTakeaways && initialTutorial.keyTakeaways.length > 0
      ? [...initialTutorial.keyTakeaways]
      : [""]
  );
  const [takeawaysInputMode, setTakeawaysInputMode] = useState<"form" | "json">("form");
  const [takeawaysJsonRaw, setTakeawaysJsonRaw] = useState("");
  const [takeawaysJsonError, setTakeawaysJsonError] = useState<string | null>(null);

  const activeIndex = EDITOR_TABS.findIndex((t) => t.id === activeTab);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let finalSteps = steps;
    if (stepsInputMode === "json") {
      try {
        const parsed: unknown = JSON.parse(stepsJsonRaw);
        if (Array.isArray(parsed)) {
          finalSteps = parsed.map((entry, idx) => {
            const obj = (entry ?? {}) as Record<string, unknown>;
            return {
              title: String(obj.title || `Step ${idx + 1}`),
              description: String(obj.description || ""),
              tips: obj.tips ? String(obj.tips) : undefined,
            };
          });
        }
      } catch (err) {
        toast.error(
          `Invalid steps JSON: ${err instanceof Error ? err.message : "Fix JSON syntax"}`
        );
        setActiveTab("checklist");
        return;
      }
    }

    let finalTakeaways = takeaways;
    if (takeawaysInputMode === "json") {
      try {
        const parsed: unknown = JSON.parse(takeawaysJsonRaw);
        if (Array.isArray(parsed)) {
          finalTakeaways = parsed.map((item) =>
            typeof item === "string" ? item : JSON.stringify(item)
          );
        }
      } catch (err) {
        toast.error(
          `Invalid takeaways JSON: ${err instanceof Error ? err.message : "Fix JSON syntax"}`
        );
        setActiveTab("checklist");
        return;
      }
    }

    if (!title.trim()) {
      toast.error("Please enter a tutorial title");
      setActiveTab("basic");
      return;
    }
    if (!summary.trim()) {
      toast.error("Please enter a short summary");
      setActiveTab("basic");
      return;
    }
    if (!videoUrl.trim()) {
      toast.error("Please enter a video URL or upload a video file");
      setActiveTab("media");
      return;
    }

    const slug = generateTutorialSlug(title.trim());
    const payload: TutorialItem = {
      id: initialTutorial?.id || slug,
      slug,
      title: title.trim(),
      summary: summary.trim(),
      role,
      category,
      duration: duration.trim() || "5:00",
      difficulty,
      featured,
      videoUrl: videoUrl.trim(),
      thumbnail: thumbnail.trim() || "/image/backgroundSchool.jpg",
      steps: finalSteps.filter((s) => s.title.trim() && s.description.trim()),
      keyTakeaways: finalTakeaways.filter((k) => k.trim()),
      richTextGuide: richText.trim(),
    };

    await onSave(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-in fade-in duration-200">
      {/* Guided Stepper Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {EDITOR_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 transition-all disabled:opacity-75 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>{initialTutorial ? "Save Changes" : "Publish Tutorial"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Section Panel */}
      {activeTab === "basic" && (
        <EditorBasicStep
          title={title}
          onTitleChange={setTitle}
          summary={summary}
          onSummaryChange={setSummary}
          role={role}
          onRoleChange={setRole}
          category={category}
          onCategoryChange={setCategory}
          duration={duration}
          onDurationChange={setDuration}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          featured={featured}
          onFeaturedChange={setFeatured}
        />
      )}

      {activeTab === "media" && (
        <EditorMediaStep
          title={title}
          videoUrl={videoUrl}
          onVideoUrlChange={setVideoUrl}
          thumbnail={thumbnail}
          onThumbnailChange={setThumbnail}
          extractedThumbnails={extractedThumbnails}
          onExtractedThumbnailsChange={setExtractedThumbnails}
        />
      )}

      {activeTab === "guide" && (
        <EditorGuideStep richText={richText} onRichTextChange={setRichText} />
      )}

      {activeTab === "checklist" && (
        <EditorChecklistStep
          steps={steps}
          onStepsChange={setSteps}
          stepsInputMode={stepsInputMode}
          onStepsInputModeChange={setStepsInputMode}
          stepsJsonRaw={stepsJsonRaw}
          onStepsJsonRawChange={setStepsJsonRaw}
          stepsJsonError={stepsJsonError}
          onStepsJsonErrorChange={setStepsJsonError}
          takeaways={takeaways}
          onTakeawaysChange={setTakeaways}
          takeawaysInputMode={takeawaysInputMode}
          onTakeawaysInputModeChange={setTakeawaysInputMode}
          takeawaysJsonRaw={takeawaysJsonRaw}
          onTakeawaysJsonRawChange={setTakeawaysJsonRaw}
          takeawaysJsonError={takeawaysJsonError}
          onTakeawaysJsonErrorChange={setTakeawaysJsonError}
        />
      )}

      {/* Bottom Step Navigation Footer */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => setActiveTab(EDITOR_TABS[activeIndex - 1].id)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft size={15} />
          <span>Previous Section</span>
        </button>

        {activeIndex < EDITOR_TABS.length - 1 ? (
          <button
            type="button"
            onClick={() => setActiveTab(EDITOR_TABS[activeIndex + 1].id)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Next: {EDITOR_TABS[activeIndex + 1].label}</span>
            <ChevronRight size={15} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/25 disabled:opacity-75 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{initialTutorial ? "Update & Publish" : "Save & Publish"}</span>
              </>
            )}
          </button>
        )}
      </div>
    </form>
  );
}

