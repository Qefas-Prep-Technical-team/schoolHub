"use client";

import React, { useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { toast } from "react-toastify";
import {
  getTutorialErrorMessage,
  type TutorialInput,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import {
  useDeleteTutorial,
  useManagedTutorials,
  useMoveTutorial,
  useReorderTutorials,
  useSaveTutorial,
  useSetTutorialPublished,
} from "@/lib/tutorials/useTutorials";
import { findRoleSection, type DashboardRole } from "@/lib/navigation/roleSections";
import ConsoleTutorialsHeader, {
  type ConsoleTutorialsView,
} from "./components/ConsoleTutorialsHeader";
import ConsoleTutorialEditor from "./components/ConsoleTutorialEditor";
import SectionsView from "./components/SectionsView";
import LibraryView from "./components/LibraryView";
import {
  DeleteTutorialModal,
  TutorialPreviewModal,
} from "./components/ConsoleTutorialModals";

/** What the editor was opened for: an existing tutorial, or a new one (optionally pre-placed). */
type EditorState =
  | { mode: "closed" }
  | { mode: "edit"; tutorial: TutorialItem }
  | { mode: "create"; role?: DashboardRole; sectionKey?: string };

export default function ConsoleTutorialsPage() {
  const [view, setView] = useState<ConsoleTutorialsView>("TEACHER");
  const [editor, setEditor] = useState<EditorState>({ mode: "closed" });
  const [previewTutorial, setPreviewTutorial] = useState<TutorialItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const tutorialsQuery = useManagedTutorials();
  const tutorials = tutorialsQuery.data ?? [];
  const saveMutation = useSaveTutorial();
  const publishMutation = useSetTutorialPublished();
  const moveMutation = useMoveTutorial();
  const reorderMutation = useReorderTutorials();
  const deleteMutation = useDeleteTutorial();

  const isBusy =
    publishMutation.isPending || moveMutation.isPending || deleteMutation.isPending;

  const closeEditor = () => setEditor({ mode: "closed" });

  const handleSave = async (input: TutorialInput): Promise<boolean> => {
    const id = editor.mode === "edit" ? editor.tutorial.id : undefined;
    try {
      const saved = await saveMutation.mutateAsync({ id, input });
      toast.success(
        saved.isPublished
          ? `“${saved.title}” is live.`
          : `“${saved.title}” saved as a draft.`
      );
      if (saved.role !== "ALL") setView(saved.role);
      closeEditor();
      return true;
    } catch (err) {
      toast.error(getTutorialErrorMessage(err, "Could not save the tutorial."));
      return false;
    }
  };

  const handleTogglePublish = (item: TutorialItem) => {
    publishMutation.mutate(
      { id: item.id, isPublished: !item.isPublished },
      {
        onSuccess: (saved) =>
          toast.success(saved.isPublished ? `Published “${saved.title}”.` : `Unpublished “${saved.title}”.`),
        onError: (err) => toast.error(getTutorialErrorMessage(err, "Could not change publish status.")),
      }
    );
  };

  const handleMove = (item: TutorialItem, sectionKey: string) => {
    if (sectionKey === item.sectionKey) return;
    moveMutation.mutate(
      { id: item.id, sectionKey },
      {
        onSuccess: (saved) => {
          const role = view === "LIBRARY" ? undefined : view;
          const label = role ? findRoleSection(role, sectionKey)?.label : undefined;
          toast.success(`Moved “${saved.title}”${label ? ` to ${label}` : ""}.`);
        },
        onError: (err) => toast.error(getTutorialErrorMessage(err, "Could not move the tutorial.")),
      }
    );
  };

  const handleReorder = (sectionKey: string, orderedIds: string[]) => {
    if (view === "LIBRARY") return;
    reorderMutation.mutate(
      { role: view, sectionKey, orderedIds },
      { onError: (err) => toast.error(getTutorialErrorMessage(err, "Could not save the new order.")) }
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget || deleteMutation.isPending) return;
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted “${deleteTarget.title}”.`);
        setDeleteTarget(null);
      },
      onError: (err) => toast.error(getTutorialErrorMessage(err, "Could not delete the tutorial.")),
    });
  };

  const askDelete = (item: TutorialItem) => setDeleteTarget({ id: item.id, title: item.title });
  const startCreate = () =>
    setEditor(view === "LIBRARY" ? { mode: "create" } : { mode: "create", role: view });

  return (
    <div className="space-y-6 pb-16">
      <ConsoleTutorialsHeader
        tutorials={tutorials}
        isEditing={editor.mode !== "closed"}
        view={view}
        onSelectView={setView}
        onStartCreate={startCreate}
        onExitEditor={closeEditor}
      />

      {editor.mode !== "closed" ? (
        <ConsoleTutorialEditor
          key={editor.mode === "edit" ? editor.tutorial.id : `new-${editor.role ?? "any"}-${editor.sectionKey ?? ""}`}
          initialTutorial={editor.mode === "edit" ? editor.tutorial : null}
          defaultRole={editor.mode === "create" ? editor.role : undefined}
          defaultSectionKey={editor.mode === "create" ? editor.sectionKey : undefined}
          isSaving={saveMutation.isPending}
          onCancel={closeEditor}
          onSave={handleSave}
        />
      ) : tutorialsQuery.isError ? (
        <div className="py-14 px-6 text-center rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60">
          <AlertTriangle className="mx-auto mb-3 text-rose-500" size={28} />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Could not load tutorials</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {getTutorialErrorMessage(tutorialsQuery.error, "The tutorials service did not respond.")}
          </p>
          <button
            type="button"
            onClick={() => tutorialsQuery.refetch()}
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Try again</span>
          </button>
        </div>
      ) : view === "LIBRARY" ? (
        <LibraryView
          tutorials={tutorials}
          isLoading={tutorialsQuery.isLoading}
          onCreate={startCreate}
          onPreview={setPreviewTutorial}
          onEdit={(tutorial) => setEditor({ mode: "edit", tutorial })}
          onDelete={askDelete}
        />
      ) : (
        <SectionsView
          role={view}
          tutorials={tutorials}
          isLoading={tutorialsQuery.isLoading}
          isBusy={isBusy}
          onUpload={(sectionKey) => setEditor({ mode: "create", role: view, sectionKey })}
          onPreview={setPreviewTutorial}
          onEdit={(tutorial) => setEditor({ mode: "edit", tutorial })}
          onTogglePublish={handleTogglePublish}
          onMove={handleMove}
          onDelete={askDelete}
          onReorder={handleReorder}
        />
      )}

      <TutorialPreviewModal tutorial={previewTutorial} onClose={() => setPreviewTutorial(null)} />

      <DeleteTutorialModal
        target={deleteTarget}
        isDeleting={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
