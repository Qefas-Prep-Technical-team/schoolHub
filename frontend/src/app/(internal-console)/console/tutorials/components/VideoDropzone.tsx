"use client";

import React, { useRef, useState } from "react";
import { CheckCircle2, Upload } from "lucide-react";

interface VideoDropzoneProps {
  disabled: boolean;
  selectedLabel: string | null;
  hint: string;
  onFile: (file: File) => void;
}

/** Drag-and-drop or click-to-choose area for one video file. */
export default function VideoDropzone({ disabled, selectedLabel, hint, onFile }: VideoDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pick = (files: FileList | null) => {
    const file = files?.[0];
    if (file && !disabled) onFile(file);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        pick(e.dataTransfer.files);
      }}
      className={`w-full border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
        disabled
          ? "cursor-not-allowed opacity-60 border-slate-300 dark:border-slate-700"
          : isDragging
            ? "cursor-copy border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30"
            : "cursor-pointer border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-950/50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="size-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-2.5">
        <Upload size={20} />
      </div>
      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
        {selectedLabel ? "Drop another video to replace it" : "Drag a video here, or click to choose a file"}
      </p>
      <p className="text-xs text-slate-400 mt-1">{hint}. Uploads go straight to storage.</p>
      {selectedLabel && (
        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
          <CheckCircle2 size={13} />
          <span>{selectedLabel}</span>
        </div>
      )}
    </div>
  );
}
