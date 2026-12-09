/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { examService } from "@/lib/api/services/examService";
import { apiClient } from "@/lib/api/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "react-toastify";
import { Loader2, BookOpen, Clock, FileText, UserCircle, Save, Eye, Edit3, Settings, Check, Building2, Layers } from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import ConnectedExamsSection from "./ConnectedExamsSection";
import { parsePaperInstructions, serializePaperInstructions } from "@/lib/exams/paperInstructions";

const formatDateForInput = (dateStr: string) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  } catch {
    return dateStr;
  }
};

const paperSchema = z.object({
  subjectId: z.string().optional(),
  teacherId: z.string().optional(),
  title: z.string().min(3, "Title is too short"),
  instructions: z.string().min(5, "Please provide instructions"),
  readingContent: z.string().optional(),
  durationMinutes: z.coerce.number().min(1, "Duration must be at least 1 minute"),
  creationMode: z.enum(["MANUAL", "AI", "OMR"]).default("MANUAL"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  allowImmediateResult: z.boolean().optional(),
  allowQuestionReview: z.boolean().optional(),
  resultReleaseAt: z.string().optional(),
  shuffleQuestions: z.boolean().optional(),
  scope: z.enum(["SCHOOL", "CLASS", "DEPARTMENT"]).optional(),
  classId: z.string().optional(),
  departmentIds: z.array(z.string()).default([]),
  sessionId: z.string().optional(),
  term: z.string().optional(),
  examDescription: z.string().optional(),
});

type PaperFormValues = z.infer<typeof paperSchema>;

interface EditPaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  paper: any;
  exam?: any;
  isSinglePaperType?: boolean;
  subjects: any[];
  teachers: any[];
  classes?: any[];
  departments?: any[];
  sessions?: any[];
  isLoadingData: boolean;
  onDetachedExam?: (detachedExamId: string, remainingExamIds: string[]) => void;
}

export default function EditPaperModal({
  isOpen,
  onClose,
  paper,
  exam: propExam,
  isSinglePaperType: propIsSinglePaperType,
  subjects,
  teachers,
  classes: propClasses,
  departments: propDepartments,
  sessions: propSessions,
  isLoadingData,
  onDetachedExam,
}: EditPaperModalProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"edit" | "preview" | "connected">("edit");
  const linkedExams = Array.isArray(paper?.exams) ? paper.exams : [];

  // Resolve linked exam from paper.exams if propExam is not directly provided
  const resolvedExam = propExam || paper?.exams?.[0]?.exam || null;
  const isSinglePaperType = propIsSinglePaperType !== undefined
    ? propIsSinglePaperType
    : !!resolvedExam;

  // Active school ID for fetching supplementary data if not provided in props
  const activeSchoolId = paper?.schoolId || resolvedExam?.schoolId || "";

  const { data: fetchedClasses = [] } = useQuery({
    queryKey: ["school-classes", activeSchoolId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/classes?schoolId=${activeSchoolId}`);
      return data.data || [];
    },
    enabled: !!activeSchoolId && !propClasses && isOpen,
  });

  const { data: fetchedDepartments = [] } = useQuery({
    queryKey: ["school-departments", activeSchoolId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/academic/departments?schoolId=${activeSchoolId}`);
      return data.data || [];
    },
    enabled: !!activeSchoolId && !propDepartments && isOpen,
  });

  const { data: fetchedSessions = [] } = useQuery({
    queryKey: ["school-sessions", activeSchoolId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/academic/sessions?schoolId=${activeSchoolId}`);
      return data.data || [];
    },
    enabled: !!activeSchoolId && !propSessions && isOpen,
  });

  const classes = propClasses || fetchedClasses;
  const departments = propDepartments || fetchedDepartments;
  const sessions = propSessions || fetchedSessions;

  const exam = resolvedExam;

  const initialDeptIds: string[] = (
    exam?.departments?.map((d: any) => d.departmentId || d.department?.id || d.id).filter(Boolean) || []
  );

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<PaperFormValues>({
    resolver: zodResolver(paperSchema) as any,
    defaultValues: {
      subjectId: paper?.subjectId || exam?.subjectId || "",
      teacherId: paper?.teacherId || exam?.teacherId || "",
      title: paper?.title || exam?.title || "",
      instructions: parsePaperInstructions(paper?.instructions).general,
      readingContent: paper?.readingContent || "",
      durationMinutes: paper?.durationMinutes || exam?.durationMinutes || 60,
      creationMode: paper?.creationMode || "MANUAL",
      startDate: formatDateForInput(exam?.startDate) || "",
      endDate: formatDateForInput(exam?.endDate) || "",
      allowImmediateResult: exam?.allowImmediateResult ?? true,
      allowQuestionReview: exam?.allowQuestionReview ?? true,
      resultReleaseAt: formatDateForInput(exam?.resultReleaseAt) || "",
      shuffleQuestions: !!exam?.shuffleQuestions,
      scope: exam?.scope || (exam?.classId ? "CLASS" : (exam?.departments?.length ? "DEPARTMENT" : "SCHOOL")),
      classId: exam?.classId || "",
      departmentIds: initialDeptIds,
      sessionId: exam?.sessionId || "",
      term: exam?.term || "",
      examDescription: exam?.description || "",
    },
  });

  const watchInstructions = watch("instructions");
  const watchReadingContent = watch("readingContent");

  useEffect(() => {
    if (paper || exam) {
      const resolvedDepts: string[] = (
        exam?.departments?.map((d: any) => d.departmentId || d.department?.id || d.id).filter(Boolean) || []
      );
      reset({
        subjectId: paper?.subjectId || exam?.subjectId || "",
        teacherId: paper?.teacherId || exam?.teacherId || "",
        title: paper?.title || exam?.title || "",
        instructions: parsePaperInstructions(paper?.instructions).general,
        readingContent: paper?.readingContent || "",
        durationMinutes: paper?.durationMinutes || exam?.durationMinutes || 60,
        creationMode: paper?.creationMode || "MANUAL",
        startDate: formatDateForInput(exam?.startDate) || "",
        endDate: formatDateForInput(exam?.endDate) || "",
        allowImmediateResult: exam?.allowImmediateResult ?? true,
        allowQuestionReview: exam?.allowQuestionReview ?? true,
        resultReleaseAt: formatDateForInput(exam?.resultReleaseAt) || "",
        shuffleQuestions: !!exam?.shuffleQuestions,
        scope: exam?.scope || (exam?.classId ? "CLASS" : (exam?.departments?.length ? "DEPARTMENT" : "SCHOOL")),
        classId: exam?.classId || "",
        departmentIds: resolvedDepts,
        sessionId: exam?.sessionId || "",
        term: exam?.term || "",
        examDescription: exam?.description || "",
      });
    }
  }, [paper, exam, reset, isOpen, isLoadingData]);

  const { mutate, isPending } = useMutation({
    mutationFn: async (data: PaperFormValues) => {
      // 1. Update subject paper with core fields and forwarding exam-sync fields
      await examService.updateSubjectPaper(paper.id, {
        subjectId: data.subjectId,
        teacherId: data.teacherId,
        title: data.title,
        instructions: serializePaperInstructions({
          version: 1,
          general: data.instructions,
          tags: parsePaperInstructions(paper?.instructions).tags,
        }),
        readingContent: data.readingContent,
        durationMinutes: data.durationMinutes,
        creationMode: data.creationMode,
        startDate: data.startDate || null,
        endDate: data.endDate || null,
        allowImmediateResult: data.allowImmediateResult,
        allowQuestionReview: data.allowQuestionReview,
        resultReleaseAt: !data.allowImmediateResult && data.resultReleaseAt ? data.resultReleaseAt : null,
        scope: data.scope,
        classId: data.scope === "CLASS" ? data.classId : null,
        departmentIds: data.departmentIds || [],
        sessionId: data.sessionId || null,
        term: data.term || null,
        examDescription: data.examDescription,
      });

      // 2. If single paper type and linked exam ID exists, update exam container explicitly too
      // For multiple paper exams, the settings modal modifies only this subject paper alone
      const targetExamId = exam?.id;
      if (isSinglePaperType && targetExamId) {
        await examService.updateExam(targetExamId, {
          title: data.title,
          description: data.examDescription,
          startDate: data.startDate || undefined,
          endDate: data.endDate || undefined,
          durationMinutes: data.durationMinutes,
          teacherId: data.teacherId || undefined,
          allowImmediateResult: data.allowImmediateResult,
          allowQuestionReview: data.allowQuestionReview,
          resultReleaseAt: !data.allowImmediateResult && data.resultReleaseAt ? data.resultReleaseAt : undefined,
          shuffleQuestions: data.shuffleQuestions,
          scope: data.scope,
          classId: data.scope === "CLASS" ? data.classId : undefined,
          departmentIds: data.departmentIds || [],
          sessionId: data.sessionId,
          term: data.term,
        });
      }
    },
    onSuccess: () => {
      toast.success("Settings updated and synchronized successfully!");
      queryClient.invalidateQueries({ queryKey: ["paper", paper.id] });
      if (exam?.id) {
        queryClient.invalidateQueries({ queryKey: ["exam", exam.id] });
      }
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["subject-papers"] });
      onClose();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update settings");
    },
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0 border-none shadow-2xl rounded-[2rem]">
        <div className="bg-gradient-to-br from-primary/5 via-transparent to-primary/5 p-8 pb-4 shrink-0">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black tracking-tight text-gray-900 dark:text-white flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <FileText size={20} />
              </div>
              {isSinglePaperType ? "Edit Assessment & Paper Settings" : "Edit Paper Settings"}
            </DialogTitle>
            <DialogDescription className="text-gray-500 font-medium pt-1">
              {isSinglePaperType
                ? "This is a single-paper assessment. Changes made here automatically synchronize between the subject paper and the main exam."
                : "Refine the subject, timing, and instructions for this paper."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto p-8 pt-2 custom-scrollbar">
          <div className="flex justify-end mb-6">
            <div className="flex flex-wrap bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setActiveTab("edit")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                  activeTab === "edit" ? "bg-white dark:bg-slate-700 text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                )}
              >
                <Edit3 size={12} /> Edit Mode
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("connected")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                  activeTab === "connected" ? "bg-white dark:bg-slate-700 text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                )}
              >
                <Layers size={12} /> Connected Exams ({linkedExams.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                  activeTab === "preview" ? "bg-white dark:bg-slate-700 text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                )}
              >
                <Eye size={12} /> Preview Mode
              </button>
            </div>
          </div>

          {activeTab === "connected" ? (
            <ConnectedExamsSection
              paperId={paper?.id}
              paperStatus={paper?.status}
              linkedExams={linkedExams}
              currentExamId={exam?.id}
              onDetachedExam={onDetachedExam}
            />
          ) : (
            <form id="edit-paper-form" onSubmit={handleSubmit((data) => mutate(data))} className="space-y-8">
              {activeTab === "edit" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Left Column: Basic Details */}
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Paper Title</Label>
                      <Input {...register("title")} placeholder="e.g. Mathematics Midterm" className="rounded-2xl h-12 border-slate-200" />
                      {errors.title && <p className="text-red-500 text-[10px] font-bold">{errors.title.message}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <BookOpen size={12} /> Subject
                      </Label>
                      <div className="relative">
                        {isLoadingData && (
                          <div className="absolute inset-0 z-10 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse flex items-center px-4">
                            <div className="h-3 w-32 bg-slate-300 dark:bg-slate-600 rounded-full animate-pulse" />
                          </div>
                        )}
                        <select
                          {...register("subjectId")}
                          disabled={isLoadingData}
                          className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        >
                          <option value="">No Subject (Optional)</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Settings size={12} /> Creation Mode
                      </Label>
                      <select
                        {...register("creationMode")}
                        disabled={isLoadingData}
                        className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                      >
                        <option value="MANUAL">Manual Setup</option>
                        <option value="AI">Generate with AI</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <UserCircle size={12} /> Assigned Teacher
                      </Label>
                      <div className="relative">
                        {isLoadingData && (
                          <div className="absolute inset-0 z-10 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse flex items-center px-4">
                            <div className="h-3 w-40 bg-slate-300 dark:bg-slate-600 rounded-full animate-pulse" />
                          </div>
                        )}
                        <select
                          {...register("teacherId")}
                          disabled={isLoadingData}
                          className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        >
                          <option value="">No Teacher (Optional)</option>
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Clock size={12} /> Duration (Minutes)
                      </Label>
                      <Input type="number" {...register("durationMinutes")} className="rounded-2xl h-12 border-slate-200" />
                      {errors.durationMinutes && <p className="text-red-500 text-[10px] font-bold">{errors.durationMinutes.message}</p>}
                    </div>

                    {isSinglePaperType && (
                      <>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                            <Clock size={12} /> Start Date & Time
                          </Label>
                          <Input type="datetime-local" {...register("startDate")} className="rounded-2xl h-12 border-slate-200" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                            <Clock size={12} /> End Date & Time
                          </Label>
                          <Input type="datetime-local" {...register("endDate")} className="rounded-2xl h-12 border-slate-200" />
                        </div>

                        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Assessment Scope</Label>
                          <select
                            {...register("scope")}
                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          >
                            <option value="SCHOOL">Whole School</option>
                            <option value="CLASS">Specific Class</option>
                            <option value="DEPARTMENT">Specific Department</option>
                          </select>
                        </div>

                        {/* Multi-Department Selector Component */}
                        {(() => {
                          const currentScope = watch("scope");
                          const selectedDeptIds = watch("departmentIds") || [];
                          const toggleDept = (deptId: string) => {
                            const current = watch("departmentIds") || [];
                            if (current.includes(deptId)) {
                              setValue("departmentIds", current.filter(id => id !== deptId));
                            } else {
                              setValue("departmentIds", [...current, deptId]);
                            }
                          };

                          const labelText = currentScope === "DEPARTMENT"
                            ? "Target Departments"
                            : currentScope === "CLASS"
                              ? "Target Departments (optional - filter within class)"
                              : "Target Departments (optional - filter within school)";

                          return (
                            <div className="space-y-3 pt-2">
                              {currentScope === "CLASS" && (
                                <div className="space-y-2 mb-3">
                                  <Label className="text-[10px] font-black uppercase tracking-widest text-blue-500">Target Class</Label>
                                  <select
                                    {...register("classId")}
                                    className="w-full h-12 rounded-2xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                  >
                                    <option value="">Select a class...</option>
                                    {(classes || []).map((c: any) => (
                                      <option key={c.id} value={c.id}>{`${c.name} ${c.section || ""}`.trim()}</option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              <div className="flex items-center justify-between">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                                  <Building2 size={13} />
                                  {labelText}
                                </Label>
                                {selectedDeptIds.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setValue("departmentIds", [])}
                                    className="text-[10px] font-bold text-slate-400 hover:text-rose-500 transition-colors"
                                  >
                                    Clear selection ({selectedDeptIds.length})
                                  </button>
                                )}
                              </div>

                              {departments && departments.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                                  {departments.map((d: any) => {
                                    const isSelected = selectedDeptIds.includes(d.id);
                                    return (
                                      <div
                                        key={d.id}
                                        onClick={() => toggleDept(d.id)}
                                        className={`cursor-pointer group flex items-center gap-2.5 p-2.5 rounded-xl border-2 transition-all duration-200 select-none ${isSelected
                                            ? "bg-purple-50 dark:bg-purple-900/20 border-purple-500 text-purple-700 dark:text-purple-300 shadow-sm"
                                            : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300"
                                          }`}
                                      >
                                        <div
                                          className={`w-4 h-4 rounded-md flex items-center justify-center transition-colors shrink-0 ${isSelected ? "bg-purple-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-transparent"
                                            }`}
                                        >
                                          <Check size={10} strokeWidth={4} />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                          <span className="text-xs font-bold truncate leading-tight">{d.name}</span>
                                          {d.code && (
                                            <span className="text-[9px] uppercase font-bold opacity-50 tracking-wider">
                                              {d.code}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800">
                                  No departments configured for this school.
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Academic Session</Label>
                          <select
                            {...register("sessionId")}
                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          >
                            <option value="">No Session (Select to link)</option>
                            {((Array.isArray(sessions) ? sessions : (sessions as any)?.data || [])).map((s: any) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Term / Semester</Label>
                          <select
                            {...register("term")}
                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          >
                            <option value="">None</option>
                            <option value="FIRST">First Term</option>
                            <option value="SECOND">Second Term</option>
                            <option value="THIRD">Third Term</option>
                          </select>
                        </div>

                        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Result Visibility</Label>
                          <select
                            {...register("allowImmediateResult", {
                              setValueAs: (v) => v === "true" || v === true
                            })}
                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          >
                            <option value="true">Immediate Visibility</option>
                            <option value="false">Hidden (Delay till release date)</option>
                          </select>
                        </div>

                        {String(watch("allowImmediateResult")) === "false" && (
                          <div className="space-y-2 animate-in fade-in slide-in-from-left-2 duration-300">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <Clock size={12} /> Result Release Date
                            </Label>
                            <Input type="datetime-local" {...register("resultReleaseAt")} className="rounded-2xl h-12 border-slate-200" />
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Question Review</Label>
                          <select
                            {...register("allowQuestionReview", {
                              setValueAs: (v) => v === "true" || v === true
                            })}
                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                          >
                            <option value="true">Allowed (students can review questions)</option>
                            <option value="false">Off (scores only, no questions or answers)</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Right Column: Content */}
                  <div className="space-y-6">
                    {isSinglePaperType && (
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Exam Description</Label>
                        <Textarea
                          {...register("examDescription")}
                          placeholder="General exam description..."
                          className="rounded-2xl min-h-[80px] border-slate-200 resize-none font-medium leading-relaxed"
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Instructions</Label>
                      <Textarea
                        {...register("instructions")}
                        placeholder="Answer all questions..."
                        className="rounded-2xl min-h-[120px] border-slate-200 resize-none font-medium leading-relaxed"
                      />
                      {errors.instructions && <p className="text-red-500 text-[10px] font-bold">{errors.instructions.message}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Reading Passage (Optional)</Label>
                      <Textarea
                        {...register("readingContent")}
                        placeholder="Paste comprehension passage here..."
                        className="rounded-2xl min-h-[160px] border-slate-200 resize-none font-medium leading-relaxed bg-slate-50/30"
                      />
                      <p className="text-[10px] text-slate-400 italic">Supports LaTeX ($x^2$) and Markdown.</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-12">
                  <div className="space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest text-primary border-b border-primary/10 pb-2">Instructions Preview</h4>
                    <div className="p-8 rounded-[2rem] bg-slate-50 dark:bg-slate-900 shadow-inner min-h-[100px]">
                      {watchInstructions ? (
                        <LaTeXRenderer content={watchInstructions} />
                      ) : (
                        <p className="text-sm text-slate-400 italic">No instructions provided.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest text-primary border-b border-primary/10 pb-2">Reading Passage Preview</h4>
                    <div className="p-8 rounded-[2.5rem] bg-slate-50 dark:bg-slate-900 shadow-inner min-h-[200px]">
                      {watchReadingContent ? (
                        <LaTeXRenderer content={watchReadingContent} />
                      ) : (
                        <p className="text-sm text-slate-400 italic">No reading passage provided.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        <div className="p-8 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 shrink-0">
          {activeTab === "connected" ? (
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-2xl font-bold h-12 px-6 border-slate-200"
            >
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={onClose}
                className="rounded-2xl font-bold h-12 px-6 border-slate-200"
              >
                Cancel
              </Button>
              <Button
                form="edit-paper-form"
                type="submit"
                disabled={isPending}
                className="rounded-2xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25 h-12 px-8 flex items-center gap-2"
              >
                {isPending ? (
                  <Loader2 className="animate-spin h-4 w-4" />
                ) : (
                  <Save size={18} />
                )}
                Save All Changes
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
