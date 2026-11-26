"use client";

import React, { useRef } from "react";
import {
  Bold,
  Heading,
  Italic,
  List,
  ListOrdered,
  Quote,
  Sigma,
  Sparkles,
  Split,
} from "lucide-react";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { DEFAULT_LATEX_TEMPLATE } from "./tutorialEditorUtils";

interface EditorGuideStepProps {
  richText: string;
  onRichTextChange: (val: string) => void;
}

export default function EditorGuideStep({
  richText,
  onRichTextChange,
}: EditorGuideStepProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (prefix: string, suffix = "") => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = richText.substring(start, end);
    const replacement = `${prefix}${selected}${suffix}`;
    const updated =
      richText.substring(0, start) + replacement + richText.substring(end);
    onRichTextChange(updated);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + replacement.length - suffix.length
      );
    }, 30);
  };

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Sigma size={17} className="text-indigo-500" />
            <span>Written Guide &amp; Documentation (Optional)</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Supports Markdown headings, numbered/bulleted lists, callouts, and LaTeX math equations with live preview.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRichTextChange(DEFAULT_LATEX_TEMPLATE)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 transition-colors cursor-pointer"
          >
            <Sparkles size={13} />
            <span>Load Starter Template</span>
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40">
            <Split size={13} />
            <span>Split Preview</span>
          </span>
        </div>
      </div>

      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => insertAtCursor("$", "$")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <Sigma size={13} />
          <span>Inline Math</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("$$\n", "\n$$")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <span className="font-mono">$$</span>
          <span>Block Math</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("\n### Section Heading\n")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Heading size={13} />
          <span>Heading</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("\n1. First step\n2. Second step\n")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ListOrdered size={13} />
          <span>Numbered</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("\n- Point A\n- Point B\n")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <List size={13} />
          <span>Bullets</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("\n> **Note:** Key detail here.\n")}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Quote size={13} />
          <span>Callout</span>
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("**", "**")}
          title="Bold"
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Bold size={13} />
        </button>
        <button
          type="button"
          onClick={() => insertAtCursor("*", "*")}
          title="Italic"
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Italic size={13} />
        </button>
      </div>

      {/* Split Editor + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="flex flex-col space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>Markdown &amp; LaTeX Source</span>
            <span>{richText.length} chars</span>
          </div>
          <textarea
            ref={textareaRef}
            rows={16}
            value={richText}
            onChange={(e) => onRichTextChange(e.target.value)}
            placeholder="Write detailed walkthrough notes, lists, or LaTeX formulas..."
            className="w-full flex-1 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-col space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400 px-1">
            <span>Live Rendered Preview</span>
            <span className="text-[10px] uppercase font-extrabold bg-emerald-500/10 px-2 py-0.5 rounded-full">
              Live
            </span>
          </div>
          <div className="flex-1 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 overflow-y-auto max-h-[420px]">
            {richText.trim() ? (
              <LaTeXRenderer content={richText} forceMarkdown={true} />
            ) : (
              <p className="text-xs text-slate-400 italic">
                Start typing on the left or click &ldquo;Load Starter Template&rdquo; to preview formatted output here.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

