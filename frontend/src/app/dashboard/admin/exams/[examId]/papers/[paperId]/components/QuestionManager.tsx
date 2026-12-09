"use client";

import { useState, useEffect, useMemo } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { Plus, Sparkles, FileText, Trash2, Edit2, GripVertical, Check, Loader2, Image as ImageIcon, Info } from "lucide-react";
import {
  getInstructionColorStyle,
  getTagsForQuestion,
  parsePaperInstructions,
  type InstructionColorTag,
} from "@/lib/exams/paperInstructions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toast } from "react-toastify";
import { apiClient } from "@/lib/api/client";
import { examService } from "@/lib/api/services/examService";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import {
  saveEncryptedDraft,
  loadEncryptedDraft,
  clearEncryptedDraft,
} from "@/utils/secureDraftStorage";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import ManualAddForm from "./ManualAddForm";
import AITools from "./AITools";
import DeleteConfirmationModal from "./DeleteConfirmationModal";
import StudentResultsList from "./StudentResultsList";

interface Question {
  id: string;
  type: string;
  question: string;
  marks: number;
  correctAnswer: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  explanation?: string;
}

export default function QuestionManager({
  paperId,
  examId,
  paper
}: {
  paperId: string;
  examId: string;
  paper: any;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState(() => {
    if (paper?.questions?.length === 0) {
      if (paper?.creationMode === "AI") return "ai";
      if (paper?.creationMode === "MANUAL") return "add";
    }
    return "list";
  });
  const [editingQuestion, setEditingQuestion] = useState<any>(null);
  const [hasRestoredSession, setHasRestoredSession] = useState(false);
  const parsedInstructions = useMemo(
    () => parsePaperInstructions(paper?.instructions),
    [paper?.instructions]
  );

  // Restore active workspace tab & editing question from encrypted browser draft on page reload
  useEffect(() => {
    if (hasRestoredSession || !paperId || paper?.status === "PUBLISHED") return;
    let isMounted = true;

    loadEncryptedDraft<{
      activeTab: string;
      editingQuestionId?: string | null;
      editingQuestionSnapshot?: any;
    }>(user?.id, paperId, "workspace-session").then((restored) => {
      if (!isMounted) return;
      if (restored?.data) {
        const { activeTab: savedTab, editingQuestionId, editingQuestionSnapshot } = restored.data;
        if (savedTab === "edit" && (editingQuestionId || editingQuestionSnapshot)) {
          const matchedQuestion =
            (paper?.questions || []).find((q: any) => q.id === editingQuestionId) ||
            editingQuestionSnapshot;
          if (matchedQuestion) {
            setEditingQuestion(matchedQuestion);
            setActiveTab("edit");
          }
        } else if (savedTab === "add" || savedTab === "ai") {
          setActiveTab(savedTab);
        }
      }
      setHasRestoredSession(true);
    });

    return () => {
      isMounted = false;
    };
  }, [hasRestoredSession, paperId, paper?.status, paper?.questions, user?.id]);

  // Persist workspace tab & editing question state when changed
  useEffect(() => {
    if (!hasRestoredSession || !paperId) return;
    if (activeTab === "list") {
      clearEncryptedDraft(user?.id, paperId, "workspace-session");
      return;
    }
    saveEncryptedDraft(user?.id, paperId, "workspace-session", {
      activeTab,
      editingQuestionId: editingQuestion?.id || null,
      editingQuestionSnapshot: editingQuestion || null,
    });
  }, [activeTab, editingQuestion, hasRestoredSession, paperId, user?.id]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteType, setBulkDeleteType] = useState<"selected" | "all" | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const deleteQuestionMutation = useMutation({
    mutationFn: (questionId: string) => examService.deleteQuestion(questionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["paper", paperId] });
      toast.success("Question deleted successfully!");
      setDeletingId(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to delete question");
      setDeletingId(null);
    }
  });

  const questions = paper?.questions || [];
  const [localQuestions, setLocalQuestions] = useState<Question[]>(questions);

  // Keep local state in sync when paper data updates (e.g. from React Query)
  useEffect(() => {
    if (paper?.questions) {
      setLocalQuestions(paper.questions);
    }
  }, [paper?.questions]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const reorderMutation = useMutation({
    mutationFn: (reorderedIds: string[]) =>
      apiClient.patch(`/exams/${examId}/papers/${paperId}/questions/reorder`, { reorderedIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["paper", paperId] });
      toast.success("Question order updated!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update order");
      // Revert local state on error to the last valid state from the server
      setLocalQuestions(paper?.questions || []);
    }
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = localQuestions.findIndex((q) => q.id === active.id);
      const newIndex = localQuestions.findIndex((q) => q.id === over.id);

      const newOrder = arrayMove(localQuestions, oldIndex, newIndex);
      setLocalQuestions(newOrder);

      // Persist to backend
      reorderMutation.mutate(newOrder.map(q => q.id));
    }
  };

  const totalPages = Math.ceil(localQuestions.length / itemsPerPage);
  const paginatedQuestions = localQuestions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleEdit = (question: any) => {
    setEditingQuestion(question);
    setActiveTab("edit");
  };

  const handleDelete = (questionId: string) => {
    setDeletingId(questionId);
  };

  const handleBulkDelete = async () => {
    if (bulkDeleteType === "selected" && selectedIds.length === 0) return;

    const idsToDelete = bulkDeleteType === "all" ? Math.random() < 2 ? questions.map((q: any) => q.id) : [] : selectedIds;
    if (idsToDelete.length === 0) return;

    setIsBulkDeleting(true);
    try {
      await Promise.all(idsToDelete.map((id: string) => examService.deleteQuestion(id)));
      queryClient.invalidateQueries({ queryKey: ["paper", paperId] });
      toast.success(`Successfully deleted ${idsToDelete.length} questions!`);
      setSelectedIds([]);
      setBulkDeleteType(null);
    } catch (error: any) {
      toast.error("Some questions failed to delete.");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const selectAll = () => {
    if (selectedIds.length === questions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(questions.map((q: any) => q.id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Questions</h2>
          <p className="text-sm text-gray-500">Manage questions for this subject paper</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {paper?.status === 'PUBLISHED' && (
            <div className="bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 px-3.5 py-1.5 rounded-xl text-xs font-bold w-full md:w-auto flex items-center gap-1.5 shadow-xs">
              <Info size={14} className="shrink-0" />
              <span>Paper is published. Unpublish to edit.</span>
            </div>
          )}
          {selectedIds.length > 0 && paper?.status !== 'PUBLISHED' && (
            <Button
              onClick={() => setBulkDeleteType("selected")}
              variant="destructive"
              className="h-9 px-3.5 rounded-xl gap-2 font-bold shadow-sm text-xs"
            >
              <Trash2 size={14} /> Delete Selected ({selectedIds.length})
            </Button>
          )}
          {questions.length > 0 && paper?.status !== 'PUBLISHED' && (
            <Button
              onClick={() => setBulkDeleteType("all")}
              variant="outline"
              className="h-9 px-3.5 rounded-xl text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-500/10 font-bold shadow-sm text-xs"
            >
              Delete All
            </Button>
          )}
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
            {[
              { id: 'list', label: 'List', icon: FileText },
              { id: 'add', label: 'Add', icon: Plus },
              { id: 'ai', label: 'AI Tools', icon: Sparkles, color: 'text-primary' },
              ...(activeTab === 'edit' ? [{ id: 'edit', label: 'Editing', icon: Edit2 }] : [])
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== 'edit') setEditingQuestion(null);
                }}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 sm:px-6 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${activeTab === tab.id
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
              >
                <tab.icon size={14} className={tab.color || ''} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Paper Metrics Strip */}
      <div className="xl:hidden grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Questions</span>
          <span className="text-sm font-black text-slate-900 dark:text-white">{questions.length}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Marks</span>
          <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
            {questions.reduce((acc: number, q: Question) => acc + (q.marks || 0), 0)} Marks
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Duration</span>
          <span className="text-sm font-black text-slate-900 dark:text-white">{paper?.durationMinutes || 0} mins</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Subject</span>
          <span className="text-sm font-black text-slate-900 dark:text-white truncate" title={paper?.subject?.name || 'General'}>
            {paper?.subject?.name || 'General'}
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        <div className="xl:col-span-3">
          {activeTab === "list" && (
            <div className="space-y-4">
              {questions.length === 0 ? (
                <div className="bg-white dark:bg-gray-900 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl p-16 text-center shadow-sm">
                  <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                    <FileText className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-bold">No questions yet</h3>
                  <p className="text-gray-500 text-sm max-w-xs mx-auto mb-6">
                    Get started by adding questions manually or use our AI tools to generate them in seconds.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <Button onClick={() => setActiveTab("add")} variant="outline" className="rounded-xl">
                      Add Manually
                    </Button>
                    <Button onClick={() => setActiveTab("ai")} className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                      <Sparkles size={16} /> Use AI Tools
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="flex items-center justify-between mb-2 px-2">
                      <label className={cn("flex items-center gap-2 text-sm font-bold text-gray-500 cursor-pointer", paper?.status === 'PUBLISHED' && "hidden")}>
                        <input
                          type="checkbox"
                          checked={selectedIds.length === questions.length && questions.length > 0}
                          onChange={selectAll}
                          disabled={paper?.status === 'PUBLISHED'}
                          className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary disabled:opacity-50"
                        />
                        Select All
                      </label>
                      <span className="text-xs text-amber-500 md:hidden ml-auto font-bold">{paper?.status === 'PUBLISHED' ? "Unpublish to edit" : "Reorder dragging via the handle grip"}</span>
                      <span className="text-xs text-gray-400 font-medium hidden md:block">{paper?.status === 'PUBLISHED' ? "Read-only: Unpublish this paper to reorder or edit" : "Reorder dragging via the handle grip"}</span>
                    </div>
                    <SortableContext
                      items={paginatedQuestions.map(q => q.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {paginatedQuestions.map((q: Question, idx: number) => (
                        <SortableQuestionCard
                          key={q.id}
                          q={q}
                          idx={(currentPage - 1) * itemsPerPage + idx}
                          onEdit={handleEdit}
                          onDelete={handleDelete}
                          isSelected={selectedIds.includes(q.id)}
                          onToggleSelect={() => toggleSelection(q.id)}
                          isDeleting={deleteQuestionMutation.isPending || isBulkDeleting}
                          isPublished={paper?.status === 'PUBLISHED'}
                          instructionTags={getTagsForQuestion(parsedInstructions, q.id)}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-4 mt-2 border-t border-gray-100 dark:border-gray-800">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="rounded-xl font-bold h-9"
                      >
                        Previous
                      </Button>
                      <span className="text-sm text-gray-500 font-medium">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="rounded-xl font-bold h-9"
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "add" && (
            <div className="w-full">
              <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden rounded-2xl p-0">
                <ManualAddForm
                  paperId={paperId}
                  examId={examId}
                  rawInstructions={paper?.instructions}
                  onCancel={() => setActiveTab("list")}
                />
              </Card>
            </div>
          )}

          {activeTab === "edit" && editingQuestion && (
            <div className="w-full">
              <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden rounded-2xl p-0">
                <ManualAddForm
                  paperId={paperId}
                  examId={examId}
                  initialData={editingQuestion}
                  rawInstructions={paper?.instructions}
                  onCancel={() => {
                    setActiveTab("list");
                    setEditingQuestion(null);
                  }}
                />
              </Card>
            </div>
          )}

          {activeTab === "ai" && (
            <div className="w-full">
              <Card className="p-8 border-gray-100 dark:border-gray-800 shadow-xl overflow-hidden rounded-2xl">
                <AITools
                  paperId={paperId}
                  examId={examId}
                  paper={paper}
                  onCancel={() => setActiveTab("list")}
                />
              </Card>
            </div>
          )}
        </div>

        {/* Sticky Details Sidebar */}
        <div className="hidden xl:block xl:col-span-1 sticky top-6 space-y-6">
          <Card className="p-5 border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-4">Paper Details</h3>
            <div className="space-y-4 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Exam Link</span>
                {(!paper?.exams || paper.exams.length === 0) ? (
                  <span className="font-bold px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-widest bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    Not linked
                  </span>
                ) : (
                  <span className={cn("font-bold px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-widest",
                    (paper?.exams?.[0]?.exam?.status === 'PUBLISHED' || paper?.exams?.[0]?.exam?.status === 'ONGOING' || paper?.exams?.[0]?.exam?.status === 'COMPLETED') ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                  )}>
                    {paper?.exams?.[0]?.exam?.status || 'N/A'}
                    {paper?.exams?.[0]?.exam?.category === 'EXAM' ? ' (Admin)' : ''}
                  </span>
                )}
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Paper Status</span>
                <span className={cn("font-bold px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-widest",
                  paper?.status === 'PUBLISHED' ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                )}>{paper?.status || 'DRAFT'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Total Questions</span>
                <span className="font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-lg">{questions.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Total Marks</span>
                <span className="font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 px-2 py-0.5 rounded-lg">{questions.reduce((acc: number, q: Question) => acc + (q.marks || 0), 0)}</span>
              </div>
              {paper?.durationMinutes ? (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Duration</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{paper.durationMinutes} mins</span>
                </div>
              ) : null}
              {paper?.subject?.name ? (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Subject</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[120px]" title={paper.subject.name}>{paper.subject.name}</span>
                </div>
              ) : null}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                {paper?.status === 'PUBLISHED'
                  ? "This paper is live. Unpublish it to edit or reorder questions."
                  : "Draft mode. You can add, edit, or reorder questions freely."}
              </p>
            </div>
          </Card>

          {paper?.status === 'PUBLISHED' && (
            <Card className="p-5 border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl">
              <StudentResultsList examId={examId} paperId={paperId} />
            </Card>
          )}
        </div>
      </div>

      <DeleteConfirmationModal
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={() => deletingId && deleteQuestionMutation.mutate(deletingId)}
        isPending={deleteQuestionMutation.isPending}
      />

      <DeleteConfirmationModal
        isOpen={!!bulkDeleteType}
        onClose={() => setBulkDeleteType(null)}
        onConfirm={handleBulkDelete}
        isPending={isBulkDeleting}
        title={bulkDeleteType === "all" ? "Delete All Questions" : "Delete Selected Questions"}
        description={bulkDeleteType === "all" ? "Are you extremely sure you want to permanently delete every single question in this paper? This action cannot be undone." : `Are you sure you want to delete the ${selectedIds.length} selected questions?`}
      />
    </div>
  );
}

function SortableQuestionCard({ q, idx, onEdit, onDelete, isSelected, onToggleSelect, isDeleting, isPublished, instructionTags = [] }: any) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: q.id, disabled: isPublished });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 0,
    opacity: isDragging ? 0.5 : 1,
    touchAction: 'none' // Ensures touch drag works on mobile properly
  };

  return (
    <div ref={setNodeRef} style={style}>
      <Card className={cn(
        "p-5 border-gray-100 dark:border-gray-800 shadow-sm transition-all group overflow-visible relative",
        isDragging ? 'border-primary shadow-xl ring-2 ring-primary/20 scale-[1.02]' : 'hover:shadow-md cursor-default',
        isSelected ? 'bg-primary/5 border-primary/30 ring-1 ring-primary/30' : ''
      )}>
        <div className="absolute top-4 left-4 z-10">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelect}
            disabled={isPublished}
            className={cn("w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed", isPublished && "hidden")}
          />
        </div>
        <div className={cn("flex gap-4", !isPublished && "pl-8")}>
          <div className="flex flex-col items-center gap-2 mt-1">
            <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold border border-primary/20">
              {idx + 1}
            </span>
            <div
              {...attributes}
              {...listeners}
              className={`cursor-grab active:cursor-grabbing p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 ${isPublished ? 'hidden' : ''}`}
            >
              <GripVertical className="text-gray-300 group-hover:text-gray-400 transition-colors" size={16} />
            </div>
          </div>

          <div className="flex-1">
            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-primary bg-primary/5 px-2 py-0.5 rounded">
                  {q.type.replace('_', ' ')}
                </span>
                {(instructionTags as InstructionColorTag[]).map((tag) => {
                  const colorStyle = getInstructionColorStyle(tag.color);
                  return (
                    <div key={tag.id} className="relative group/qtag inline-block">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-default",
                          colorStyle.badge
                        )}
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", colorStyle.dot)} />
                        {tag.label}
                      </span>
                      <div className="pointer-events-none opacity-0 group-hover/qtag:opacity-100 transition-opacity duration-150 absolute left-0 top-full mt-2 z-50 w-72 sm:w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3.5 space-y-2">
                        <div className={cn("h-1 w-full rounded-full", colorStyle.dot)} />
                        <div className="flex items-center gap-1.5">
                          <span className={cn("h-2 w-2 rounded-full", colorStyle.dot)} />
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                            {tag.label}
                          </span>
                        </div>
                        {tag.content ? (
                          <div className="text-xs text-slate-600 dark:text-slate-300 max-h-48 overflow-y-auto">
                            <LaTeXRenderer content={tag.content} />
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No instruction text set.</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  onClick={() => onEdit(q)}
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-400 hover:text-primary rounded-full"
                >
                  <Edit2 size={14} />
                </Button>
                <Button
                  onClick={() => onDelete(q.id)}
                  disabled={isDeleting}
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-400 hover:text-red-500 rounded-full"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>

            <div className="text-gray-900 dark:text-gray-100 font-semibold mb-3 leading-relaxed">
              <LaTeXRenderer content={q.question} />
            </div>

            {q.images && q.images.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4 mt-2">
                {q.images.map((url: string, i: number) => (
                  <div key={i} className="flex flex-col gap-1.5 cursor-pointer" onClick={() => setPreviewImage(url)}>
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm bg-gray-50 dark:bg-gray-900 group/img transition-all hover:shadow-md hover:ring-2 ring-primary/20">
                      <img src={url} alt={q.imageLabels?.[i] || "Question image"} className="w-full h-full object-contain" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                        <div className="h-8 w-8 rounded-full bg-white/20 text-white backdrop-blur-sm flex items-center justify-center">
                          <ImageIcon size={14} />
                        </div>
                      </div>
                    </div>
                    {q.imageLabels?.[i] && (
                      <p className="text-[10px] font-bold text-center text-gray-500 uppercase tracking-widest truncate px-1">{q.imageLabels[i]}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {q.type === 'MULTIPLE_CHOICE' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                {['A', 'B', 'C', 'D'].map(opt => (
                  <div key={opt} className={`group/opt flex items-center gap-3 text-sm p-3 rounded-xl border transition-all ${q.correctAnswer === opt ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/20 dark:border-emerald-800' : 'bg-gray-50/50 border-gray-100 text-gray-600 dark:bg-gray-900/50 dark:border-gray-800'}`}>
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${q.correctAnswer === opt ? 'bg-emerald-500 text-white' : 'bg-white border border-gray-200 text-gray-400'}`}>
                      {opt}
                    </span>
                    <div className="flex-1 line-clamp-1">
                      <LaTeXRenderer content={(q as any)[`option${opt}`]} className="text-sm" />
                    </div>
                    {q.correctAnswer === opt && <Check className="text-emerald-500 h-4 w-4" />}
                  </div>
                ))}
              </div>
            )}

            {q.type === 'TRUE_FALSE' && (
              <div className="flex gap-4 mt-3">
                <div className={`px-4 py-2 rounded-xl border text-sm font-bold ${q.correctAnswer === 'TRUE' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold border-emerald-500' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                  TRUE
                </div>
                <div className={`px-4 py-2 rounded-xl border text-sm font-bold ${q.correctAnswer === 'FALSE' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold border-emerald-500' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                  FALSE
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-4">
              <div className="flex items-center gap-4">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider">
                  MARKS: <span className="text-gray-900 dark:text-white font-black">{q.marks}</span>
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-600 tracking-wider flex items-center gap-1 uppercase">
                <Check size={12} /> Correct Answer: <span className="font-black underline underline-offset-4">{q.correctAnswer}</span>
              </span>
            </div>
          </div>
        </div>
      </Card>

      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-4xl p-1 bg-white dark:bg-gray-900 border-none shadow-2xl rounded-2xl overflow-hidden">
          <DialogTitle className="sr-only">Image Preview</DialogTitle>
          <div className="relative w-full h-[80vh] flex items-center justify-center bg-gray-50/50 dark:bg-gray-900/50">
            {previewImage && (
              <img src={previewImage} alt="Preview" className="max-w-full max-h-full object-contain rounded-xl" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
