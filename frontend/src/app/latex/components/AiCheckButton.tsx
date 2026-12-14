import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";

const BUTTON =
  "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

interface AiCheckButtonProps {
  isSignedIn: boolean;
  canUseAi: boolean;
  nextBatchSize: number;
  uncheckedCount: number;
  isChecking: boolean;
  onCheck: () => void;
  onLogin: () => void;
}

/** Admins and teachers can run the check; signed-out visitors are sent to log in and come back. */
export default function AiCheckButton({
  isSignedIn,
  canUseAi,
  nextBatchSize,
  uncheckedCount,
  isChecking,
  onCheck,
  onLogin,
}: AiCheckButtonProps) {
  if (!isSignedIn) {
    return (
      <Link href="/login?redirect=%2Flatex" onClick={onLogin} className={BUTTON}>
        <Sparkles size={14} /> Log in to fix with AI
      </Link>
    );
  }
  if (!canUseAi) return null;

  const label =
    uncheckedCount === 0
      ? "All checked"
      : uncheckedCount > nextBatchSize
        ? `Check ${nextBatchSize} of ${uncheckedCount} with AI`
        : "Check with AI";
  return (
    <button type="button" onClick={onCheck} disabled={isChecking || uncheckedCount === 0} className={BUTTON}>
      {isChecking ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
      {isChecking ? "AI is checking…" : label}
    </button>
  );
}
