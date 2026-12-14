import { motion, AnimatePresence } from "framer-motion";
import StudentCard from "./StudentCard";
import { AlertCircle } from "lucide-react";
import { StudentGridSkeleton } from "./StudentSkeleton";
import { Student } from "./types";
import { StudentsEmptyState } from "./StudentsEmptyState";

interface StudentGridProps {
  students: Student[];
  isLoading: boolean;
  error: unknown;
  searchQuery: string;
  isClassSelected: boolean;
  limit: number;
}

const StudentGrid: React.FC<StudentGridProps> = ({ students, isLoading, error, searchQuery, isClassSelected, limit }) => {
  if (isLoading) {
    return <StudentGridSkeleton limit={limit} />;
  }

  if (error) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center justify-center py-16 rounded-2xl border border-red-100 bg-red-50/50 dark:bg-red-900/10"
      >
        <div className="p-4 rounded-full bg-red-100 dark:bg-red-900/10 mb-4">
          <AlertCircle className="w-10 h-10 text-red-500" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Failed to load students</h3>
        <p className="text-slate-600 dark:text-slate-400 mt-2 max-w-sm text-center text-sm">
          {error instanceof Error ? error.message : "Please verify your connection." }
        </p>
      </motion.div>
    );
  }

  if (students.length === 0) {
    return <StudentsEmptyState searchQuery={searchQuery} isClassSelected={isClassSelected} />;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
      <AnimatePresence mode="popLayout">
        {students.map((student: Student, index: number) => (
          <motion.div
            key={student.id}
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ 
              duration: 0.4, 
              delay: index * 0.05,
              ease: [0.23, 1, 0.32, 1] 
            }}
          >
            <StudentCard student={student} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export default StudentGrid;
