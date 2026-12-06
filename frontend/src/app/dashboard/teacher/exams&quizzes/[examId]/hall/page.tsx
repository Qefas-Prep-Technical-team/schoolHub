"use client";

import { useParams } from "next/navigation";
import { HallScreen } from "@/components/exam-hall/HallScreen";

/** Exam Hall Mode: invigilator screen for the exam's teacher (docs/EXAM_HALL_MODE.md, 5.6). */
export default function TeacherExamHallPage() {
  const { examId } = useParams();
  return (
    <div className="p-4 md:p-6">
      <HallScreen examId={examId as string} backHref={`/dashboard/teacher/exams&quizzes/${examId}/papers`} />
    </div>
  );
}
