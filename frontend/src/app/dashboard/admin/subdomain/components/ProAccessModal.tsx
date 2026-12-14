import Link from "next/link";
import { Blocks, Crown, Layers, Lock, Palette } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PRO_FEATURES = [
  { icon: Layers, text: "Add more pages, such as Admissions, Gallery and Staff" },
  { icon: Blocks, text: "Use image carousels, video backgrounds and custom buttons" },
  { icon: Palette, text: "Choose from advanced layouts and control your fonts" },
];

interface ProAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** What the admin tried to use, e.g. "The Pro Builder". */
  featureName: string;
  currentPlanName: string;
}

/** Explains that the school's plan does not include a Pro website feature, and how to get it. */
export function ProAccessModal({ isOpen, onClose, featureName, currentPlanName }: ProAccessModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 gap-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DialogHeader className="items-center text-center sm:text-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center">
            <Lock className="w-8 h-8 text-amber-500" />
          </div>
          <DialogTitle className="text-xl font-black leading-tight text-slate-900 dark:text-white">
            You don&apos;t have access to this feature
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {featureName} is not included in your school&apos;s current plan. Upgrade to the{" "}
            <strong className="text-slate-900 dark:text-white">Institutional Growth</strong> plan to use it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm">
          <span className="text-slate-600 dark:text-slate-400">Your current plan</span>
          <span className="font-bold text-right text-slate-900 dark:text-white">{currentPlanName}</span>
        </div>

        <div>
          <p className="mb-3 text-sm font-bold text-slate-900 dark:text-white">What you get when you upgrade</p>
          <ul className="space-y-2.5">
            {PRO_FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                <Icon className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Not now
          </button>
          <Link
            href="/dashboard/admin/billing/upgrade"
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-sm font-bold text-white transition-colors"
          >
            <Crown className="w-4 h-4" /> See plans
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
