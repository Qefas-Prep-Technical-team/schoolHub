import type { Metadata } from "next";
import { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Exam Hall | Qefas Hub",
  robots: { index: false, follow: false },
};

/** Exam Hall Mode: outside the dashboard, no site navigation (docs/EXAM_HALL_MODE.md, 9.1). */
export default function ExamHallLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen w-full bg-rose-50 dark:bg-slate-950">{children}</div>;
}
