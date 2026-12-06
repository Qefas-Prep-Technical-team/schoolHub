import LeftPanel from "./components/LeftPanel";
import RightPanel from "./components/RightPanel";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck } from "lucide-react";

export default function StudentLoginPage() {
  return (
    <div className="relative flex min-h-screen w-full bg-rose-50 dark:bg-slate-950 transition-colors duration-500 overflow-hidden">
      {/* Background Image Layer for Left Side */}
      <div className="absolute inset-0 hidden md:block w-[55%] lg:w-[60%]">
        <LeftPanel />
      </div>

      <div className="relative z-10 w-full flex">
        {/* Left Side spacer */}
        <div className="hidden md:block md:w-[55%] lg:w-[60%]"></div>
        
        {/* Right Side Form Container */}
        <div className="w-full md:w-[45%] lg:w-[40%] min-h-screen flex flex-col justify-center items-center px-3.5 sm:px-8 lg:px-12 py-8 sm:py-12 bg-white/40 dark:bg-slate-950/80 md:bg-transparent md:dark:bg-transparent backdrop-blur-sm md:backdrop-blur-none">
           {/* Back Button */}
           <div className="w-full max-w-[550px] mb-6 sm:mb-8">
             <Link 
               href="/login" 
               className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800 px-3.5 py-2 rounded-full w-max shadow-xs"
             >
               <ArrowLeft className="w-4 h-4" />
               <span>Back to Portals</span>
             </Link>
           </div>
           
           {/* Card - Form fits full width of card on mobile with responsive padding */}
           <div className="w-full max-w-[550px] bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] dark:shadow-none dark:border dark:border-slate-800 p-5 sm:p-10 md:p-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
             <RightPanel />

             {/* Exam Hall Mode entry for supervised exams (no login needed) */}
             <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-slate-100 dark:border-slate-800">
               <Link
                 href="/exam"
                 className="flex h-12 sm:h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-rose-200 dark:border-rose-900/60 text-sm font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
               >
                 <ClipboardCheck className="w-4 h-4" />
                 <span>Exam mode for students</span>
               </Link>
               <p className="mt-2 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
                 For supervised exams. You only need your student code and the exam code.
               </p>
             </div>
           </div>
        </div>
      </div>
    </div>
  );
}
