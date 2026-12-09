"use client";

import React, { useCallback, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ListOrdered,
  Loader2,
  Save,
  Send,
  Sigma,
  Video,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  discardTutorialUploads,
  type TutorialInput,
  type TutorialItem,
  type TutorialStep,
  type UserRoleCategory,
} from "@/lib/tutorials/tutorialData";
import EditorBasicStep from "./EditorBasicStep";
import EditorMediaStep, { type TutorialMediaValue } from "./EditorMediaStep";
import EditorGuideStep from "./EditorGuideStep";
import EditorChecklistStep from "./EditorChecklistStep";
import { parseStepsJson, parseTakeawaysJson } from "./tutorialEditorUtils";

type EditorTabId = "basic" | "media" | "guide" | "checklist";

const EDITOR_TABS: { id: EditorTabId; label: string; icon: typeof FileText }[] = [
  { id: "basic", label: "1. Details", icon: FileText },
  { id: "media", label: "2. Video & Poster", icon: Video },
  { id: "guide", label: "3. Written Guide", icon: Sigma },
  { id: "checklist", label: "4. Steps & Takeaways", icon: ListOrdered },
];

interface ConsoleTutorialEditorProps {
  initialTutorial: TutorialItem | null;
  /** Pre-filled when the editor is opened from a section row. */
  defaultRole?: UserRoleCategory;
  defaultSectionKey?: string;
  isSaving: boolean;
  onCancel: () => void;
  /** Resolves true when the tutorial was saved. */
  onSave: (input: TutorialInput) => Promise<boolean>;
}

export default function ConsoleTutorialEditor({
  initialTutorial,
  defaultRole,
  defaultSectionKey,
  isSaving,
  onCancel,
  onSave,
}: ConsoleTutorialEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTabId>("basic");

  const [title, setTitle] = useState(initialTutorial?.title ?? "");
  const [summary, setSummary] = useState(initialTutorial?.summary ?? "");
  const [role, setRole] = useState<UserRoleCategory>(initialTutorial?.role ?? defaultRole ?? "ADMIN");
  const [sectionKey, setSectionKey] = useState(
    initialTutorial?.sectionKey ?? defaultSectionKey ?? "introduction"
  );
  const [difficulty, setDifficulty] = useState<TutorialItem["difficulty"]>(
    initialTutorial?.difficulty ?? "Beginner"
  );
  const [featured, setFeatured] = useState(Boolean(initialTutorial?.featured));
  const [media, setMedia] = useState<TutorialMediaValue>({
    videoUrl: initialTutorial?.videoUrl ?? "",
    videoKey: initialTutorial?.videoKey ?? null,
    thumbnailUrl: initialTutorial?.thumbnailUrl ?? null,
    thumbnailKey: initialTutorial?.thumbnailKey ?? null,
    durationSec: initialTutorial?.durationSec ?? null,
  });
  const [mediaBusy, setMediaBusy] = useState(false);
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

  // Files uploaded while this editor is open; unused ones are deleted on save or cancel.
  const sessionKeys = useRef<Set<string>>(new Set());
  const handleKeyUploaded = useCallback((key: string) => {
    sessionKeys.current.add(key);
  }, []);
  const handleMediaChange = useCallback(
    (patch: Partial<TutorialMediaValue>) => setMedia((prev) => ({ ...prev, ...patch })),
    []
  );

  const activeIndex = EDITOR_TABS.findIndex((t) => t.id === activeTab);

  const discardUnused = (keep: Array<string | null>) => {
    const unused = Array.from(sessionKeys.current).filter((key) => !keep.includes(key));
    sessionKeys.current = new Set();
    void discardTutorialUploads(unused);
  };

  const handleCancel = () => {
    if (mediaBusy && !window.confirm("An upload is still running. Cancel it and close the editor?")) return;
    discardUnused([]);
    onCancel();
  };

  const submit = async (isPublished: boolean) => {
    if (mediaBusy) {
      toast.warning("Wait for the upload to finish before saving");
      setActiveTab("media");
      return;
    }

    let finalSteps = steps;
    if (stepsInputMode === "json") {
      const parsed = parseStepsJson(stepsJsonRaw);
      if (!parsed.ok) {
        toast.error(`Invalid steps JSON: ${parsed.error}`);
        setActiveTab("checklist");
        return;
      }
      finalSteps = parsed.value;
    }

    let finalTakeaways = takeaways;
    if (takeawaysInputMode === "json") {
      const parsed = parseTakeawaysJson(takeawaysJsonRaw);
      if (!parsed.ok) {
        toast.error(`Invalid takeaways JSON: ${parsed.error}`);
        setActiveTab("checklist");
        return;
      }
      finalTakeaways = parsed.value;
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
    if (!media.videoUrl.trim() || /^(blob|data):/i.test(media.videoUrl)) {
      toast.error("Upload a video file or paste a YouTube / video link");
      setActiveTab("media");
      return;
    }

    const input: TutorialInput = {
      title: title.trim(),
      summary: summary.trim(),
      role,
      sectionKey,
      difficulty,
      featured,
      videoUrl: media.videoUrl.trim(),
      videoKey: media.videoKey,
      thumbnailUrl: media.thumbnailUrl,
      thumbnailKey: media.thumbnailKey,
      durationSec: media.durationSec,
      steps: finalSteps
        .map((s) => ({ ...s, title: s.title.trim(), description: s.description.trim() }))
        .filter((s) => s.title && s.description),
      keyTakeaways: finalTakeaways.map((k) => k.trim()).filter(Boolean),
      faqs: initialTutorial?.faqs ?? null,
      richTextGuide: richText.trim() || null,
      isPublished,
    };

    const saved = await onSave(input);
    if (saved) discardUnused([media.videoKey, media.thumbnailKey]);
  };

  const wasPublished = Boolean(initialTutorial?.isPublished);
  const disabled = isSaving || mediaBusy;

  const actionButtons = (
    <>
      <button
        type="button"
        onClick={() => submit(false)}
        disabled={disabled}
        title={mediaBusy ? "Wait for the upload to finish" : undefined}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <Save size={14} />
        <span>{wasPublished ? "Unpublish & save draft" : "Save as draft"}</span>
      </button>
      <button
        type="button"
        onClick={() => submit(true)}
        disabled={disabled}
        title={mediaBusy ? "Wait for the upload to finish" : undefined}
        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        <span>{isSaving ? "Saving..." : wasPublished ? "Save & keep published" : "Publish"}</span>
      </button>
    </>
  );

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-6 animate-in fade-in duration-200">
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

        <div className="flex items-center justify-end gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {actionButtons}
        </div>
      </div>

      {mediaBusy && (
        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl px-4 py-2.5">
          An upload is running. Saving is disabled until it finishes or you cancel it.
        </p>
      )}

      {/* The media step stays mounted so an upload keeps running while other tabs are open. */}
      <div className={activeTab === "media" ? "" : "hidden"}>
        <EditorMediaStep
          title={title}
          value={media}
          onChange={handleMediaChange}
          onKeyUploaded={handleKeyUploaded}
          onBusyChange={setMediaBusy}
        />
      </div>

      {activeTab === "basic" && (
        <EditorBasicStep
          title={title}
          onTitleChange={setTitle}
          summary={summary}
          onSummaryChange={setSummary}
          role={role}
          onRoleChange={setRole}
          sectionKey={sectionKey}
          onSectionKeyChange={setSectionKey}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          featured={featured}
          onFeaturedChange={setFeatured}
        />
      )}

      {activeTab === "guide" && <EditorGuideStep richText={richText} onRichTextChange={setRichText} />}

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

      <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => setActiveTab(EDITOR_TABS[activeIndex - 1].id)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft size={15} />
          <span>Previous</span>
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
          <div className="flex items-center gap-2">{actionButtons}</div>
        )}
      </div>
    </form>
  );
}
