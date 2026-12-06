"use client";

import { useParams } from "next/navigation";
import { HallScreen } from "@/components/exam-hall/HallScreen";

/** Exam Hall Mode: invigilator screen for admins (docs/EXAM_HALL_MODE.md, 5.6). */
export default function AdminExamHallPage() {
  const { examId } = useParams();
  return (
    <div className="p-4 md:p-6">
      <HallScreen examId={examId as string} backHref={`/dashboard/admin/exams/${examId}/papers`} />
    </div>
  );
}
