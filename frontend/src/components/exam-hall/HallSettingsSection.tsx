"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AxiosError } from "axios";
import { toast } from "react-toastify";
import { Loader2, Lock, MonitorPlay } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { hallAdminApi } from "@/lib/exam-hall/hallApi";

/**
 * Exam settings block for Exam Hall Mode (docs/EXAM_HALL_MODE.md, 9.7). Saves immediately through
 * the hall settings endpoint, independent of the rest of the settings form.
 */
export function HallSettingsSection({
  examId,
  requiresAccessCode,
  deviceChangePolicy,
  hallHref,
  onChanged,
}: {
  examId: string;
  requiresAccessCode?: boolean;
  deviceChangePolicy?: "BLOCK" | "AUTO_SUBMIT";
  hallHref: string;
  onChanged?: () => void;
}) {
  const [supervised, setSupervised] = useState(!!requiresAccessCode);
  const [policy, setPolicy] = useState<"BLOCK" | "AUTO_SUBMIT">(deviceChangePolicy || "BLOCK");
  // Which change is waiting for the server: turning supervision on/off, or the device policy.
  const [pending, setPending] = useState<"toggle" | "policy" | null>(null);
  const saving = pending !== null;

  useEffect(() => setSupervised(!!requiresAccessCode), [requiresAccessCode]);
  useEffect(() => setPolicy(deviceChangePolicy || "BLOCK"), [deviceChangePolicy]);

  const save = async (body: { requiresAccessCode?: boolean; deviceChangePolicy?: "BLOCK" | "AUTO_SUBMIT" }) => {
    setPending(body.requiresAccessCode !== undefined ? "toggle" : "policy");
    try {
      const data = await hallAdminApi.updateSettings(examId, body);
      setSupervised(data.requiresAccessCode);
      setPolicy(data.deviceChangePolicy);
      toast.success("Supervised exam settings saved");
      onChanged?.();
    } catch (e) {
      // Put the controls back to what the server has.
      setSupervised(!!requiresAccessCode);
      setPolicy(deviceChangePolicy || "BLOCK");
      toast.error((e as AxiosError<{ message?: string }>)?.response?.data?.message || "Could not save");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" /> Supervised exam (requires one-time code)
          </p>
          <p className="text-[11px] text-slate-500 font-medium">
            Students start with their student code and the code shown on the Hall Screen. The exam is locked to their
            device and their dashboard is paused until they submit.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {pending === "toggle" && <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Saving" />}
          <Switch
          checked={supervised}
          disabled={saving}
          onCheckedChange={(checked) => {
            setSupervised(checked);
            void save({ requiresAccessCode: checked });
          }}
          />
        </div>
      </div>
      {supervised && pending === "toggle" && (
        // Placeholder until the server confirms, so nobody tries to use controls that are not ready yet.
        <div className="space-y-3" aria-busy="true">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-40 rounded-full" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      )}
      {supervised && pending !== "toggle" && (
        <>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              If a student switches device
              {pending === "policy" && <Loader2 className="h-3 w-3 animate-spin" aria-label="Saving" />}
            </p>
            <select
              value={policy}
              disabled={saving}
              onChange={(e) => {
                const value = e.target.value as "BLOCK" | "AUTO_SUBMIT";
                setPolicy(value);
                void save({ deviceChangePolicy: value });
              }}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-3 text-sm font-medium"
            >
              <option value="BLOCK">Block and alert me (recommended)</option>
              <option value="AUTO_SUBMIT">Submit automatically</option>
            </select>
          </div>
          <Link
            href={hallHref}
            className="flex items-center justify-center gap-2 h-11 rounded-xl bg-primary text-white text-sm font-bold"
          >
            <MonitorPlay className="h-4 w-4" /> Open Hall Screen
          </Link>
        </>
      )}
    </div>
  );
}
