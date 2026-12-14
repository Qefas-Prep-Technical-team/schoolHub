import type { Metadata } from "next";
import LatexWorkspace from "./components/LatexWorkspace";

export const metadata: Metadata = {
  title: "LaTeX Question Editor | Qefas Hub",
  description:
    "Paste exam questions, preview the maths and the correct answers, and copy clean LaTeX for each question.",
};

export default function LatexPage() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-white font-['Lexend'] pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <header className="max-w-2xl mb-8">
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">LaTeX Question Editor</h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Paste your questions to see how they will look, with the right answers marked. Then copy
            the LaTeX, ready to use in LearnDash.
          </p>
        </header>
        <LatexWorkspace />
      </div>
    </main>
  );
}
