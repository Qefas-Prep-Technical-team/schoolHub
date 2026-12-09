"use client";

import React, { useRef } from "react";
import { Camera, CheckCircle2, ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { TUTORIAL_UPLOAD_LIMITS } from "@/lib/tutorials/tutorialData";
import type { UploadState } from "./useTutorialUpload";
import UploadProgress from "./UploadProgress";
import TutorialThumbnailMedia from "@/app/tutorials/components/TutorialThumbnailMedia";

export interface FrameCandidate {
  id: string;
  previewUrl: string;
  blob: Blob;
}

interface ThumbnailPickerProps {
  title?: string;
  videoUrl?: string;
  thumbnailUrl: string | null;
  candidates: FrameCandidate[];
  selectedCandidateId: string | null;
  isExtracting: boolean;
  extractError: string | null;
  isCompressing: boolean;
  uploadState: UploadState;
  onPickCandidate: (candidate: FrameCandidate) => void;
  onCustomImage: (file: File) => void;
  onCancelUpload: () => void;
  onClear: () => void;
}

export default function ThumbnailPicker({
  title = "Current thumbnail",
  videoUrl = "",
  thumbnailUrl,
  candidates,
  selectedCandidateId,
  isExtracting,
  extractError,
  isCompressing,
  uploadState,
  onPickCandidate,
  onCustomImage,
  onCancelUpload,
  onClear,
}: ThumbnailPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = isCompressing || uploadState.status === "uploading";
  const selectedCandidatePreview = candidates.find((c) => c.id === selectedCandidateId)?.previewUrl;
  const displayThumbnailUrl = busy && selectedCandidatePreview ? selectedCandidatePreview : thumbnailUrl;

  return (
    <div className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Camera size={14} className="text-indigo-500" />
            <span>Poster thumbnail</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Pick a frame from the video or upload your own image ({TUTORIAL_UPLOAD_LIMITS.thumbnail.label}). It is
            resized to 1280px and stored as a file, never inside the tutorial.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/webp,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onCustomImage(file);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 disabled:opacity-50 cursor-pointer"
          >
            <ImagePlus size={13} />
            <span>Upload custom image</span>
          </button>
          {thumbnailUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={onClear}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
            >
              <X size={13} />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0">
          {displayThumbnailUrl || videoUrl ? (
            <TutorialThumbnailMedia
              item={{ title, thumbnailUrl: displayThumbnailUrl, videoUrl }}
              sizes="224px"
              className="object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400 px-3 text-center">
              No thumbnail yet
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
              <Loader2 size={20} className="animate-spin text-white" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles size={12} className="text-indigo-500" />
            <span>Frames from the video (10%, 35%, 60%)</span>
          </span>
          {isExtracting ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" />
              <span>Capturing frames…</span>
            </div>
          ) : candidates.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {candidates.map((candidate, idx) => {
                const selected = candidate.id === selectedCandidateId;
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    disabled={busy}
                    onClick={() => onPickCandidate(candidate)}
                    aria-label={`Use frame ${idx + 1}`}
                    className={`relative aspect-video h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer disabled:cursor-wait ${selected
                        ? "border-indigo-600 ring-2 ring-indigo-500/30"
                        : "border-slate-300 dark:border-slate-700 opacity-75 hover:opacity-100"
                      }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={candidate.previewUrl} alt={`Frame ${idx + 1}`} className="w-full h-full object-cover" />
                    {selected && (
                      <CheckCircle2 size={14} className="absolute top-1 right-1 text-white drop-shadow" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : extractError ? null : (
            <p className="text-[11px] text-slate-400">
              Frames appear here after you choose a video file or capture from a link.
            </p>
          )}
          {extractError && candidates.length === 0 && !isExtracting && (
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">{extractError}</p>
          )}
          {isCompressing && <p className="text-[11px] text-slate-500">Compressing image…</p>}
          <UploadProgress state={uploadState} label="Thumbnail" onCancel={onCancelUpload} />
        </div>
      </div>
    </div>
  );
}
