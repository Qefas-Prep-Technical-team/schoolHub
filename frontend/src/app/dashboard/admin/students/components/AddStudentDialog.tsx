"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  GraduationCap,
  Loader2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useClasses } from "@/lib/api/hooks/useClasses";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/lib/hooks/useToast";
import { adminService } from "@/lib/api/services/adminService";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import StudentCredentialsCard, {
  type CreatedStudentCredentials,
} from "./StudentCredentialsCard";

export interface ClassOption {
  id: string;
  name: string;
  section?: string | null;
  level?: string | null;
}

interface AddStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId?: string;
  classes?: ClassOption[];
  defaultClassId?: string;
}

const UNASSIGNED_CLASS_VALUE = "__UNASSIGNED__";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const GENDER_OPTIONS: Array<{ value: "MALE" | "FEMALE" | "OTHER"; label: string }> = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

export default function AddStudentDialog({
  open,
  onOpenChange,
  schoolId: schoolIdProp,
  classes: classesProp,
  defaultClassId = "",
}: AddStudentDialogProps) {
  const { user } = useAuthStore();
  const resolvedSchoolId =
    (schoolIdProp && UUID_REGEX.test(schoolIdProp) ? schoolIdProp : "") ||
    user?.schools?.[0]?.schoolId ||
    "";

  const { data: classesResponse, isLoading: isClassesLoading } = useClasses(resolvedSchoolId);

  const classes = useMemo<ClassOption[]>(() => {
    const fetched: ClassOption[] = Array.isArray(classesResponse)
      ? classesResponse
      : Array.isArray(classesResponse?.data)
        ? classesResponse.data
        : [];
    const source = fetched.length > 0 ? fetched : classesProp || [];
    return source.filter((c): c is ClassOption => Boolean(c && c.id && c.name));
  }, [classesResponse, classesProp]);

  const isLoadingClasses = isClassesLoading && classes.length === 0;
  const toast = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    fullName: "",
    classId: defaultClassId,
    gender: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [createdCredentials, setCreatedCredentials] =
    useState<CreatedStudentCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && !createdCredentials && defaultClassId && !formData.classId) {
      setFormData((prev) => ({ ...prev, classId: defaultClassId }));
    }
  }, [open, createdCredentials, defaultClassId, formData.classId]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === formData.classId) || null,
    [classes, formData.classId],
  );

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedName = formData.fullName.trim();
    if (!trimmedName) {
      toast.error.show("Please enter the student's full name.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: {
        fullName: string;
        classId?: string;
        schoolId?: string;
        gender?: string;
      } = {
        fullName: trimmedName,
      };

      if (formData.classId && UUID_REGEX.test(formData.classId)) {
        payload.classId = formData.classId;
      }
      if (resolvedSchoolId && UUID_REGEX.test(resolvedSchoolId)) {
        payload.schoolId = resolvedSchoolId;
      }
      if (formData.gender) {
        payload.gender = formData.gender;
      }

      const res = await adminService.createStudent(payload);

      if (res.success && res.data) {
        toast.success.show("Student created successfully!");
        const assignedClassLabel = selectedClass
          ? `${selectedClass.name}${selectedClass.section ? ` (${selectedClass.section})` : ""}`
          : undefined;
        setCreatedCredentials({
          fullName: trimmedName,
          studentCode: res.data.student.studentCode,
          email: res.data.email,
          passwordPlaintext: res.data.password,
          className: assignedClassLabel,
        });

        queryClient.invalidateQueries({ queryKey: ["school-students"] });
        queryClient.invalidateQueries({ queryKey: ["school-students-stats"] });
        queryClient.invalidateQueries({ queryKey: ["classes"] });
      } else {
        toast.error.show(res.message || "Failed to create student.");
      }
    } catch (error: unknown) {
      console.error("Failed to create student:", error);
      const errObj = error as {
        response?: { data?: { message?: string; error?: string } };
        message?: string;
      };
      const errMsg =
        errObj.response?.data?.message ||
        errObj.response?.data?.error ||
        errObj.message ||
        "Failed to create student.";
      toast.error.show(errMsg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCredentials) return;
    const lines = [
      `Full Name: ${createdCredentials.fullName}`,
      ...(createdCredentials.className ? [`Class: ${createdCredentials.className}`] : []),
      `Student Code: ${createdCredentials.studentCode}`,
      `Email: ${createdCredentials.email}`,
      `Password: ${createdCredentials.passwordPlaintext}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast.success.show("Credentials copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error.show("Failed to copy credentials.");
    }
  };

  const handleClose = (newOpen: boolean) => {
    if (!newOpen) {
      setCreatedCredentials(null);
      setCopied(false);
      setFormData({ fullName: "", classId: "", gender: "" });
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg p-0 gap-0 overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl dark:shadow-black/60"
      >
        {/* Header */}
        <DialogHeader className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 text-left">
              <div
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
                  createdCredentials
                    ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                    : "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-400",
                )}
              >
                {createdCredentials ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <UserPlus className="w-5 h-5" />
                )}
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {createdCredentials ? "Student Credentials Ready" : "Add New Student"}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {createdCredentials
                    ? "Account created and ready to share with the student."
                    : "Create a student record and optionally assign them to a class."}
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleClose(false)}
              aria-label="Close modal"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-5">
          {createdCredentials ? (
            <StudentCredentialsCard
              credentials={createdCredentials}
              copied={copied}
              onCopy={handleCopyCredentials}
              onDone={() => handleClose(false)}
            />
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {isLoadingClasses ? (
                <div className="space-y-4">
                  <Skeleton className="h-11 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <Skeleton className="h-11 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <Skeleton className="h-11 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
                </div>
              ) : (
                <>
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="add-student-fullname"
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      id="add-student-fullname"
                      placeholder="e.g. Amina Bello"
                      value={formData.fullName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, fullName: e.target.value }))
                      }
                      disabled={isSaving}
                      required
                      className="h-11 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-indigo-500/30 focus-visible:border-indigo-500"
                    />
                  </div>

                  {/* Class Selection */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                        Assign Class{" "}
                        <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                          (Optional)
                        </span>
                      </label>
                      {classes.length > 0 && (
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {classes.length} {classes.length === 1 ? "class" : "classes"} available
                        </span>
                      )}
                    </div>

                    <Select
                      value={formData.classId || UNASSIGNED_CLASS_VALUE}
                      onValueChange={(val) =>
                        setFormData((prev) => ({
                          ...prev,
                          classId: val === UNASSIGNED_CLASS_VALUE ? "" : val,
                        }))
                      }
                      disabled={isSaving}
                    >
                      <SelectTrigger className="w-full h-11 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:bg-slate-100/80 dark:hover:bg-slate-900 focus-visible:ring-indigo-500/30 focus-visible:border-indigo-500">
                        <SelectValue placeholder="Select a class or assign later" />
                      </SelectTrigger>
                      <SelectContent
                        position="popper"
                        className="z-[120] max-h-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xl"
                      >
                        <SelectItem
                          value={UNASSIGNED_CLASS_VALUE}
                          className="rounded-lg text-slate-500 dark:text-slate-400 focus:bg-slate-100 dark:focus:bg-slate-800 focus:text-slate-900 dark:focus:text-white cursor-pointer"
                        >
                          Assign class later (Unassigned)
                        </SelectItem>
                        {classes.map((cls) => (
                          <SelectItem
                            key={cls.id}
                            value={cls.id}
                            className="rounded-lg text-slate-800 dark:text-slate-100 focus:bg-indigo-50 dark:focus:bg-indigo-500/20 focus:text-indigo-700 dark:focus:text-indigo-200 cursor-pointer"
                          >
                            <span className="font-medium">{cls.name}</span>
                            {cls.section && (
                              <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                                ({cls.section})
                              </span>
                            )}
                            {cls.level && (
                              <span className="ml-1.5 text-[11px] text-indigo-600 dark:text-indigo-400">
                                &bull; {cls.level}
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {classes.length === 0 && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed pt-0.5">
                        No classes found yet. You can still add this student now and assign a class later, or{" "}
                        <Link
                          href="/dashboard/admin/classes"
                          onClick={() => handleClose(false)}
                          className="font-semibold underline underline-offset-2 hover:opacity-80"
                        >
                          create a class
                        </Link>
                        .
                      </p>
                    )}
                  </div>

                  {/* Gender Segmented Pills */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Gender{" "}
                      <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                        (Optional)
                      </span>
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {GENDER_OPTIONS.map((option) => {
                        const isSelected = formData.gender === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                gender: prev.gender === option.value ? "" : option.value,
                              }))
                            }
                            className={cn(
                              "h-10 rounded-xl text-xs font-semibold border transition-all cursor-pointer",
                              isSelected
                                ? "bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                                : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:text-slate-900 dark:hover:text-white",
                            )}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Footer Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleClose(false)}
                  disabled={isSaving}
                  className="h-10 px-4 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isLoadingClasses || isSaving || !formData.fullName.trim()}
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-600/25 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Saving...
                    </>
                  ) : (
                    <>
                      <UserPlus size={15} />
                      Save Student
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
