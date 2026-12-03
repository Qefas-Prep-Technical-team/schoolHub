"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  RotateCcw,
  BookOpen,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { AxiosError } from "axios";
import { toast } from "react-toastify";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { studentService } from "@/lib/api/services/studentService";
import { useClasses } from "@/lib/api/hooks/useClasses";

interface SchoolClassOption {
  id: string;
  name: string;
  section?: string | null;
  level?: string | null;
}

interface UngraduateStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  studentAvatar?: string;
  studentCode?: string;
  schoolId?: string;
  previousClassId?: string | null;
  previousClassName?: string | null;
}

const UNASSIGNED_VALUE = "__UNASSIGNED__";

export function UngraduateStudentModal({
  isOpen,
  onClose,
  studentId,
  studentName,
  studentAvatar,
  studentCode,
  schoolId,
  previousClassId,
  previousClassName,
}: UngraduateStudentModalProps) {
  const queryClient = useQueryClient();
  const { data: rawClasses } = useClasses(schoolId);

  const classes = useMemo<SchoolClassOption[]>(() => {
    if (!Array.isArray(rawClasses)) return [];
    return rawClasses as SchoolClassOption[];
  }, [rawClasses]);

  const [selectedClassId, setSelectedClassId] = useState<string>(UNASSIGNED_VALUE);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (previousClassId && classes.some((c) => c.id === previousClassId)) {
      setSelectedClassId(previousClassId);
    } else {
      setSelectedClassId(UNASSIGNED_VALUE);
    }
    setReason("");
  }, [isOpen, previousClassId, classes]);

  const ungraduateMutation = useMutation({
    mutationFn: async () => {
      return studentService.ungraduateStudent(studentId, {
        classId: selectedClassId === UNASSIGNED_VALUE ? null : selectedClassId,
        reason: reason.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      toast.success(
        res.message || `${studentName} has been restored to active enrollment.`
      );
      queryClient.invalidateQueries({ queryKey: ["student-details", studentId] });
      queryClient.invalidateQueries({ queryKey: ["student-history", studentId] });
      queryClient.invalidateQueries({ queryKey: ["school-students"] });
      queryClient.invalidateQueries({ queryKey: ["school-students-stats"] });
      queryClient.invalidateQueries({ queryKey: ["classes"] });
      onClose();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to ungraduate student"
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    ungraduateMutation.mutate();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !ungraduateMutation.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 sm:p-8 shadow-2xl">
        <DialogHeader className="mb-4 text-left">
          <div className="flex items-center gap-3 mb-2">
            <div className="size-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <RotateCcw size={24} strokeWidth={2.2} />
            </div>
            <div>
              <DialogTitle className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Ungraduate Student
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Reverse graduation status and restore {studentName} to active school enrollment.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Student Snapshot */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3.5 mb-5">
          <div className="size-11 rounded-full overflow-hidden border-2 border-indigo-400/40 shrink-0 bg-white">
            <img
              src={
                studentAvatar ||
                `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(studentName)}&backgroundColor=2563eb`
              }
              alt={studentName}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
              {studentName}
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {studentCode && <span>ID: {studentCode}</span>}
              {previousClassName && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                    <BookOpen size={11} /> Last class: {previousClassName}
                  </span>
                </>
              )}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            Graduated
          </span>
        </div>

        {/* Info Banner */}
        <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 text-xs leading-relaxed text-indigo-900 dark:text-indigo-200 space-y-1 mb-5">
          <div className="font-bold flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
            <AlertCircle size={14} />
            What happens when you ungraduate:
          </div>
          <p className="text-[11px]">
            The student&apos;s status switches back from <strong>Graduated</strong> to{" "}
            <strong>Active</strong>, they return to active enrollment lists, and a reversal audit record is saved in their academic timeline. All existing results and transcripts remain intact.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Optional Class Re-enrollment */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400 flex items-center gap-1">
              <BookOpen size={12} className="text-indigo-500" />
              Re-enroll Into Class (Optional)
            </label>
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger className="w-full h-11 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white">
                <SelectValue placeholder="Choose a class or leave unassigned" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl z-[100]">
                <SelectItem
                  value={UNASSIGNED_VALUE}
                  className="text-slate-600 dark:text-slate-300 font-medium"
                >
                  Leave Unassigned (Assign class later)
                </SelectItem>
                {classes.map((cls) => {
                  const label = [cls.name, cls.section].filter(Boolean).join(" ");
                  return (
                    <SelectItem
                      key={cls.id}
                      value={cls.id}
                      className="text-slate-900 dark:text-white font-semibold"
                    >
                      {label}
                      {cls.level ? ` (${cls.level})` : ""}
                      {cls.id === previousClassId ? " — Previous Class" : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400">
              Reason for Reversal (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Marked as graduated in error, or returning for an extra term..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={ungraduateMutation.isPending}
              className="px-5 h-11 rounded-xl text-xs font-black uppercase tracking-widest text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={ungraduateMutation.isPending}
              className="px-6 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-600/20 cursor-pointer"
            >
              {ungraduateMutation.isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Restoring...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} /> Confirm Ungraduate
                </>
              )}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

