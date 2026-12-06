"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AxiosError } from "axios";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  ChevronLeft,
  Clock,
  Expand,
  KeyRound,
  Loader2,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { HallConfirmDialog, HallConfirmRequest } from "./HallConfirmDialog";
import {
  hallAdminApi,
  HallCodeBoard,
  HallExamOverview,
  RosterAttempt,
  RosterEvent,
  RosterRequest,
  RosterStudent,
} from "@/lib/exam-hall/hallApi";

const ROSTER_POLL_MS = 15_000;

const errMessage = (e: unknown) =>
  (e as AxiosError<{ message?: string }>)?.response?.data?.message || "Something went wrong";

const timeOf = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

const fmtCountdown = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Hall Screen (docs/EXAM_HALL_MODE.md, 5.6 / 9.7): the rotating access code with a countdown,
 * the live roster, device-move requests and per-student actions.
 * Code: fetched once per 10-minute window (it already holds the next code), so a network blip never
 * blanks the board. Roster: polled every 15 s with only changed rows, paused while the tab is hidden.
 */
export function HallScreen({ examId, backHref }: { examId: string; backHref: string }) {
  const [overview, setOverview] = useState<HallExamOverview | null>(null);
  const [board, setBoard] = useState<HallCodeBoard | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [notSupervised, setNotSupervised] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [offsetMs, setOffsetMs] = useState(0);

  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [attempts, setAttempts] = useState<Map<string, RosterAttempt>>(new Map());
  const [requests, setRequests] = useState<Map<string, RosterRequest>>(new Map());
  const [events, setEvents] = useState<RosterEvent[]>([]);
  const [rosterOffline, setRosterOffline] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [extendAllMinutes, setExtendAllMinutes] = useState(10);
  const [filter, setFilter] = useState<"all" | "not-started" | "in-progress" | "submitted">("all");
  const sinceRef = useRef<string | null>(null);
  const codePanelRef = useRef<HTMLDivElement>(null);

  // ─── Code board ────────────────────────────────────────────────────────────
  // Returns an error message, or null when it loaded (or the exam is simply not supervised).
  const loadBoard = useCallback(async (): Promise<string | null> => {
    try {
      const data = await hallAdminApi.code(examId);
      setBoard(data);
      setOverview(data.exam);
      setOffsetMs(Date.parse(data.serverNow) - Date.now());
      setBoardError(null);
      setNotSupervised(false);
      return null;
    } catch (e) {
      const code = (e as AxiosError<{ code?: string }>)?.response?.data?.code;
      if (code === "NOT_SUPERVISED") {
        setNotSupervised(true);
        return null;
      }
      const message = errMessage(e);
      setBoardError(message);
      return message;
    }
  }, [examId]);

  useEffect(() => {
    void loadBoard();
    const onFocus = () => document.visibilityState === "visible" && void loadBoard();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [loadBoard]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const serverNow = now + offsetMs;
  const shown = useMemo(() => {
    if (!board) return null;
    // Switch to the preloaded next code by itself at rotation time.
    return serverNow >= Date.parse(board.current.validUntil) ? board.next : board.current;
  }, [board, serverNow]);

  // Fetch a fresh pair shortly after we moved onto the preloaded "next" code.
  const usingNext = !!board && shown === board.next;
  useEffect(() => {
    if (!usingNext) return;
    const t = setTimeout(() => void loadBoard(), 2000 + Math.random() * 3000);
    return () => clearTimeout(t);
  }, [usingNext, loadBoard]);

  // ─── Roster ────────────────────────────────────────────────────────────────
  const loadRoster = useCallback(async (): Promise<string | null> => {
    try {
      const data = await hallAdminApi.roster(examId, sinceRef.current ?? undefined);
      sinceRef.current = data.serverNow;
      setOverview(data.exam);
      if (data.students) setStudents(data.students);
      setAttempts((prev) => {
        const next = data.incremental ? new Map(prev) : new Map<string, RosterAttempt>();
        data.attempts.forEach((a) => next.set(a.id, a));
        return next;
      });
      setRequests((prev) => {
        const next = data.incremental ? new Map(prev) : new Map<string, RosterRequest>();
        data.requests.forEach((r) => next.set(r.id, r));
        return next;
      });
      setEvents((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        const merged = data.incremental ? [...data.events.filter((e) => !seen.has(e.id)), ...prev] : data.events;
        return merged.slice(0, 100);
      });
      setRosterOffline(false);
      return null;
    } catch (e) {
      setRosterOffline(true);
      return errMessage(e);
    }
  }, [examId]);

  useEffect(() => {
    void loadRoster();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void loadRoster();
    }, ROSTER_POLL_MS);
    return () => clearInterval(t);
  }, [loadRoster]);

  const [refreshing, setRefreshing] = useState(false);
  // Full reload of both the code board and the roster (not incremental), with feedback.
  const refreshAll = async () => {
    if (refreshing) return;
    setRefreshing(true);
    sinceRef.current = null;
    try {
      const [boardErr, rosterErr] = await Promise.all([loadBoard(), loadRoster()]);
      const failed = rosterErr || boardErr;
      if (failed) toast.error(`Could not refresh: ${failed}`);
      else toast.success("Exam hall updated");
    } finally {
      setRefreshing(false);
    }
  };

  // ─── Actions ───────────────────────────────────────────────────────────────
  const [confirmRequest, setConfirmRequest] = useState<HallConfirmRequest | null>(null);

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      await loadRoster();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const updateSettings = async (body: { requiresAccessCode?: boolean; deviceChangePolicy?: "BLOCK" | "AUTO_SUBMIT" }) => {
    setBusy("settings");
    try {
      const data = await hallAdminApi.updateSettings(examId, body);
      setOverview(data);
      toast.success("Exam hall settings saved");
      await loadBoard();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const resetCodes = () =>
    setConfirmRequest({
      title: "Reset the exam code?",
      description:
        "A new code is generated straight away and the code on the board stops working. Students already in the exam are not affected.",
      confirmText: "Reset code",
      tone: "warning",
      icon: "key",
      onConfirm: doResetCodes,
    });

  const doResetCodes = async () => {
    setBusy("reset");
    try {
      const data = await hallAdminApi.resetCode(examId);
      setBoard(data);
      toast.success("New code generated");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const fullscreen = () => {
    const el = codePanelRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  // ─── Derived roster rows ───────────────────────────────────────────────────
  const attemptByStudent = useMemo(() => {
    const m = new Map<string, RosterAttempt>();
    attempts.forEach((a) => m.set(a.studentId, a));
    return m;
  }, [attempts]);

  const rows = useMemo(() => {
    const list = students.map((s) => ({ student: s, attempt: attemptByStudent.get(s.id) || null }));
    // Attempts from students not in the eligible list (e.g. moved class) still show.
    attempts.forEach((a) => {
      if (!students.some((s) => s.id === a.studentId)) {
        list.push({
          student: { id: a.studentId, name: a.studentName || "Student", studentCode: a.studentCode || "", profileImage: null },
          attempt: a,
        });
      }
    });
    return list;
  }, [students, attempts, attemptByStudent]);

  const statusOf = (a: RosterAttempt | null) =>
    !a ? "not-started" : a.status === "IN_PROGRESS" ? "in-progress" : a.status === "EXPIRED" ? "in-progress" : "submitted";

  const counts = useMemo(() => {
    const c = { "not-started": 0, "in-progress": 0, submitted: 0 };
    rows.forEach((r) => c[statusOf(r.attempt)]++);
    return c;
  }, [rows]);

  const pendingRequests = useMemo(
    () => Array.from(requests.values()).filter((r) => r.status === "PENDING"),
    [requests],
  );
  const nameOf = (studentId: string) => rows.find((r) => r.student.id === studentId)?.student.name || "Student";

  const filteredRows = rows.filter((r) => filter === "all" || statusOf(r.attempt) === filter);

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <HallConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={backHref} className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">Exam Hall</h1>
            <p className="text-sm text-slate-500">
              {overview?.title || "Loading…"}
              {overview?.className ? ` · ${overview.className}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {rosterOffline && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-bold">
              <WifiOff className="h-3.5 w-3.5" /> Offline, retrying
            </span>
          )}
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={refreshing}
            className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {/* Settings */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-3">
          <Switch
            checked={!!overview?.requiresAccessCode}
            disabled={busy === "settings" || !overview}
            onCheckedChange={(checked) => void updateSettings({ requiresAccessCode: checked })}
          />
          <span>
            <span className="block text-sm font-bold">Supervised exam</span>
            <span className="block text-xs text-slate-500">Students need the one-time code to start</span>
          </span>
        </label>
        <label className="flex items-center gap-3">
          <span className="text-sm font-bold">If a student switches device:</span>
          <select
            value={overview?.deviceChangePolicy || "BLOCK"}
            disabled={busy === "settings" || !overview}
            onChange={(e) => void updateSettings({ deviceChangePolicy: e.target.value as "BLOCK" | "AUTO_SUBMIT" })}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm font-semibold"
          >
            <option value="BLOCK">Block and alert me (recommended)</option>
            <option value="AUTO_SUBMIT">Submit automatically</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Code board */}
        <div
          ref={codePanelRef}
          className="xl:col-span-1 rounded-3xl bg-[#111827] text-white p-6 flex flex-col items-center justify-center text-center min-h-[280px] [&:fullscreen]:min-h-screen"
        >
          {notSupervised ? (
            <>
              <ShieldCheck className="h-10 w-10 text-slate-400" />
              <p className="mt-3 font-bold">Supervised mode is off</p>
              <p className="mt-1 text-sm text-slate-400">Turn it on above to show the exam code.</p>
            </>
          ) : !shown ? (
            boardError ? (
              <p className="text-sm text-red-300">{boardError}</p>
            ) : (
              <Loader2 className="h-8 w-8 animate-spin" />
            )
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-400 flex items-center gap-2">
                <KeyRound className="h-4 w-4" /> Exam code
              </p>
              <p className="mt-3 font-mono font-black tracking-[0.25em] text-6xl sm:text-7xl [:fullscreen_&]:text-[12rem]">
                {shown.code.slice(0, 3)} {shown.code.slice(3)}
              </p>
              <p className="mt-3 text-sm text-slate-300 flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> New code in {fmtCountdown(Date.parse(shown.validUntil) - serverNow)}
              </p>
              <p className="mt-1 text-xs text-slate-400">{overview?.title}</p>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={fullscreen} className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5">
                  <Expand className="h-3.5 w-3.5" /> Fullscreen
                </button>
                <button
                  type="button"
                  onClick={() => void resetCodes()}
                  disabled={busy === "reset"}
                  className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  Reset code
                </button>
              </div>
            </>
          )}
        </div>

        {/* Alerts */}
        <div className="xl:col-span-2 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-black text-lg flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" /> Alerts
            </h2>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={extendAllMinutes}
                onChange={(e) => setExtendAllMinutes(Number(e.target.value))}
                className="h-9 w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-sm"
              />
              <button
                type="button"
                disabled={busy === "extend-all"}
                onClick={() => {
                  setConfirmRequest({
                    title: "Extend time for everyone?",
                    description: "Every student still in progress gets extra time. Students who have submitted are not affected.",
                    confirmText: "Extend all",
                    tone: "info",
                    icon: "clock",
                    minutes: { label: "Extra minutes", initial: extendAllMinutes },
                    onConfirm: (m) => {
                      if (m) setExtendAllMinutes(m);
                      return run("extend-all", () => hallAdminApi.extendAll(examId, m ?? extendAllMinutes), "Time extended for everyone in progress");
                    },
                  });
                }}
                className="h-9 px-3 rounded-lg bg-primary text-white text-xs font-bold"
              >
                Extend all
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
            {pendingRequests.length === 0 && events.length === 0 && (
              <p className="text-sm text-slate-500">No alerts.</p>
            )}
            {pendingRequests.map((r) => (
              <div key={r.id} className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3 flex flex-wrap items-center gap-3">
                <MonitorSmartphone className="h-5 w-5 text-amber-600" />
                <div className="flex-1 min-w-[180px]">
                  <p className="text-sm font-bold">{nameOf(r.studentId)} wants to continue on another device</p>
                  <p className="text-xs text-slate-500 truncate">{r.deviceLabel || "Unknown device"} · {timeOf(r.createdAt)}</p>
                </div>
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => void run(r.id, () => hallAdminApi.approve(examId, r.id), "Exam moved to the new device")}
                  className="h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  Allow move
                </button>
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => void run(r.id, () => hallAdminApi.reject(examId, r.id), "Request declined")}
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold"
                >
                  Keep old device
                </button>
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => {
                    setConfirmRequest({
                      title: "Submit this exam now?",
                      description: `${nameOf(r.studentId)}'s exam will be submitted with the answers saved so far. This cannot be undone.`,
                      confirmText: "Submit exam",
                      tone: "danger",
                      icon: "submit",
                      onConfirm: () => run(r.id, () => hallAdminApi.forceSubmit(examId, r.attemptId), "Exam submitted"),
                    });
                  }}
                  className="h-9 px-3 rounded-lg border border-red-300 text-red-600 text-xs font-bold"
                >
                  Submit now
                </button>
              </div>
            ))}
            {events.map((e) => (
              <div key={e.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm flex items-center justify-between gap-2">
                <span>
                  <strong>{e.studentId ? nameOf(e.studentId) : "Exam"}</strong>{" "}
                  {e.type === "WRONG_CODE_LOCKOUT"
                    ? "was locked out after too many wrong codes"
                    : e.type === "DEVICE_BLOCKED"
                      ? "tried to open the exam on another device"
                      : e.type === "AUTO_SUBMITTED_DEVICE"
                        ? "was submitted automatically (device switch)"
                        : e.type === "CODE_RESET"
                          ? "code was reset"
                          : e.type}
                </span>
                <span className="text-xs text-slate-500">{timeOf(e.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Roster */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-black text-lg mr-auto">Students</h2>
          {(
            [
              ["all", `All (${rows.length})`],
              ["not-started", `Not started (${counts["not-started"]})`],
              ["in-progress", `In progress (${counts["in-progress"]})`],
              ["submitted", `Submitted (${counts.submitted})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`h-8 px-3 rounded-full text-xs font-bold ${filter === key ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Started</th>
                <th className="py-2 pr-3">Last activity</th>
                <th className="py-2 pr-3">Ends</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map(({ student, attempt }) => {
                const st = statusOf(attempt);
                return (
                  <tr key={student.id} className="border-b border-slate-50 dark:border-slate-800/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold">{student.name}</p>
                      <p className="text-xs text-slate-500">{student.studentCode}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          st === "in-progress"
                            ? "bg-blue-500/10 text-blue-600"
                            : st === "submitted"
                              ? "bg-emerald-500/10 text-emerald-600"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                        }`}
                      >
                        {st === "in-progress" ? "In progress" : st === "submitted" ? "Submitted" : "Not started"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{timeOf(attempt?.startedAt)}</td>
                    <td className="py-2.5 pr-3">{timeOf(attempt?.lastActivityAt)}</td>
                    <td className="py-2.5 pr-3">{st === "in-progress" ? timeOf(attempt?.expiresAt) : "—"}</td>
                    <td className="py-2.5 pr-3 max-w-[180px] truncate text-xs text-slate-500" title={attempt?.deviceLabel || ""}>
                      {attempt?.deviceLabel ? attempt.deviceLabel.split(")")[0].replace("Mozilla/5.0 (", "") : "—"}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {attempt && st === "in-progress" && (
                        <>
                          <button
                            type="button"
                            disabled={busy === attempt.id}
                            onClick={() => {
                              setConfirmRequest({
                                title: `Extend time for ${student.name}?`,
                                description: "Their timer updates on their screen within a minute.",
                                confirmText: "Extend time",
                                tone: "info",
                                icon: "clock",
                                minutes: { label: "Extra minutes", initial: 5 },
                                onConfirm: (m) => run(attempt.id, () => hallAdminApi.extend(examId, attempt.id, m ?? 5), "Time extended"),
                              });
                            }}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold mr-1.5"
                          >
                            Extend
                          </button>
                          <button
                            type="button"
                            disabled={busy === attempt.id}
                            onClick={() => {
                              setConfirmRequest({
                                title: "Submit this exam now?",
                                description: `${student.name}'s exam will be submitted with the answers saved so far. This cannot be undone.`,
                                confirmText: "Submit exam",
                                tone: "danger",
                                icon: "submit",
                                onConfirm: () => run(attempt.id, () => hallAdminApi.forceSubmit(examId, attempt.id), "Exam submitted"),
                              });
                            }}
                            className="h-8 px-2.5 rounded-lg border border-red-300 text-red-600 text-xs font-bold"
                          >
                            Submit now
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No students here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
