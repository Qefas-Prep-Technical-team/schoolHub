"use client";

import { ReactNode, useEffect, useState } from "react";
import { AlertTriangle, Clock, KeyRound, Loader2, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type HallConfirmTone = "danger" | "warning" | "info";

export interface HallConfirmRequest {
  title: string;
  description: ReactNode;
  confirmText: string;
  tone?: HallConfirmTone;
  icon?: "key" | "clock" | "submit" | "alert";
  /** Ask for a number of minutes (1–180) before confirming. */
  minutes?: { label: string; initial: number };
  onConfirm: (minutes?: number) => Promise<unknown> | void;
}

const TONES: Record<HallConfirmTone, { badge: string; button: string }> = {
  danger: {
    badge: "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400",
    button: "bg-red-600 hover:bg-red-700 shadow-red-600/20 focus:ring-red-600/30",
  },
  warning: {
    badge: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
    button: "bg-amber-600 hover:bg-amber-700 shadow-amber-600/20 focus:ring-amber-600/30",
  },
  info: {
    badge: "bg-primary/10 text-primary",
    button: "bg-primary hover:bg-primary/90 shadow-primary/20 focus:ring-primary/30",
  },
};

const ICONS = { key: KeyRound, clock: Clock, submit: Send, alert: AlertTriangle };

/** Confirmation popup for Hall Screen actions (replaces window.confirm / window.prompt). */
export function HallConfirmDialog({ request, onClose }: { request: HallConfirmRequest | null; onClose: () => void }) {
  const [working, setWorking] = useState(false);
  const [minutes, setMinutes] = useState("");

  useEffect(() => {
    if (request) {
      setWorking(false);
      setMinutes(request.minutes ? String(request.minutes.initial) : "");
    }
  }, [request]);

  const tone = TONES[request?.tone ?? "info"];
  const Icon = ICONS[request?.icon ?? "alert"];
  const minutesValue = Number(minutes);
  const minutesValid = !request?.minutes || (Number.isInteger(minutesValue) && minutesValue >= 1 && minutesValue <= 180);

  const confirm = async () => {
    if (!request || !minutesValid) return;
    setWorking(true);
    try {
      await request.onConfirm(request.minutes ? minutesValue : undefined);
    } finally {
      setWorking(false);
      onClose();
    }
  };

  return (
    <Dialog open={!!request} onOpenChange={(open) => !open && !working && onClose()}>
      <DialogContent className="sm:max-w-[440px] rounded-3xl p-0 overflow-hidden border border-slate-100 dark:border-slate-800">
        {request && (
          <div className="p-6 sm:p-7">
            <DialogHeader className="items-center text-center sm:text-center">
              <div className={`h-14 w-14 rounded-2xl flex items-center justify-center ${tone.badge}`}>
                <Icon className="h-7 w-7" />
              </div>
              <DialogTitle className="mt-4 text-xl font-black tracking-tight text-slate-900 dark:text-white">
                {request.title}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {request.description}
              </DialogDescription>
            </DialogHeader>

            {request.minutes && (
              <label className="mt-5 block">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{request.minutes.label}</span>
                <div className="mt-1.5 flex items-center gap-2">
                  {[5, 10, 15, 30].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(String(m))}
                      className={`h-10 flex-1 rounded-xl border text-sm font-bold transition ${
                        minutes === String(m)
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/50"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    aria-label="Minutes"
                    className="h-10 w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm font-bold text-center outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                {!minutesValid && <p className="mt-1.5 text-xs font-medium text-red-600">Enter between 1 and 180 minutes.</p>}
              </label>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={working}
                className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirm()}
                disabled={working || !minutesValid}
                className={`h-11 rounded-xl text-sm font-bold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:opacity-50 flex items-center justify-center gap-2 ${tone.button}`}
              >
                {working && <Loader2 className="h-4 w-4 animate-spin" />}
                {request.confirmText}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
