import { motion } from "framer-motion";
import { User } from "lucide-react";

interface StudentsEmptyStateProps {
  searchQuery: string;
  /** True when one class is picked in the class filter. */
  isClassSelected: boolean;
}

/** Shown in both the list and grid views when there are no students to display. */
export function StudentsEmptyState({ searchQuery, isClassSelected }: StudentsEmptyStateProps) {
  let title = "No students yet";
  let message =
    "You must be assigned to a class that has students in it before students show up on this page. If you think this is a mistake, contact your school admin.";

  if (searchQuery) {
    title = "No students found";
    message = `No results matching "${searchQuery}"`;
  } else if (isClassSelected) {
    title = "No students in this class yet";
    message = "Students will show up here once they are added to this class. You can also choose another class.";
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-16 px-4 rounded-xl sm:rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-center shadow-xs"
    >
      <div className="size-14 sm:size-16 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 text-slate-400 dark:text-emerald-400 flex items-center justify-center mb-4 shadow-inner">
        <User className="size-7 sm:size-8" />
      </div>
      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">{title}</h3>
      <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-xs sm:text-sm max-w-md text-center leading-relaxed">
        {message}
      </p>
    </motion.div>
  );
}
