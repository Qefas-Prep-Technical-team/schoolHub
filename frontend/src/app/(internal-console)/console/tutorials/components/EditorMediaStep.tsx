"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  CheckCircle2,
  Film,
  Link as LinkIcon,
  Loader2,
  Sparkles,
  Upload,
  Video,
} from "lucide-react";
import { toast } from "react-toastify";
import VideoPlayer from "@/components/ui/VideoPlayer";
import { THUMBNAIL_PRESETS, captureVideoFrame } from "./tutorialEditorUtils";

interface EditorMediaStepProps {
  title: string;
  videoUrl: string;
  onVideoUrlChange: (val: string) => void;
  thumbnail: string;
  onThumbnailChange: (val: string) => void;
  extractedThumbnails: string[];
  onExtractedThumbnailsChange: React.Dispatch<React.SetStateAction<string[]>>;
}

export default function EditorMediaStep({
  title,
  videoUrl,
  onVideoUrlChange,
  thumbnail,
  onThumbnailChange,
  extractedThumbnails,
  onExtractedThumbnailsChange,
}: EditorMediaStepProps) {
  const [videoInputMode, setVideoInputMode] = useState<"url" | "upload">("url");
  const [videoUploadName, setVideoUploadName] = useState<string | null>(null);
  const [isExtractingThumbnail, setIsExtractingThumbnail] = useState(false);
  const videoFileInputRef = useRef<HTMLInputElement>(null);

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      toast.error("Please upload a valid video file (MP4, WebM, etc.)");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    onVideoUrlChange(objectUrl);
    setVideoUploadName(`${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
    toast.success(`Video file loaded: ${file.name}`);

    try {
      const captured = await captureVideoFrame(objectUrl, 1.5);
      onThumbnailChange(captured);
      onExtractedThumbnailsChange([captured]);
      toast.info("Auto-extracted thumbnail from video!");
    } catch {
      // Optional fallback
    }
  };

  const handleExtractThumbnail = async () => {
    if (!videoUrl.trim()) {
      toast.warning("Enter a video URL or upload a video file first");
      return;
    }

    setIsExtractingThumbnail(true);
    try {
      const ytMatch = videoUrl.match(
        /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i
      );

      if (ytMatch && ytMatch[1]) {
        const ytId = ytMatch[1];
        const maxResUrl = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
        const hqUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;

        const testImg = new window.Image();
        testImg.onload = () => {
          const chosenUrl = testImg.width > 120 ? maxResUrl : hqUrl;
          onThumbnailChange(chosenUrl);
          onExtractedThumbnailsChange((prev) => [
            chosenUrl,
            ...prev.filter((u) => u !== chosenUrl),
          ]);
          setIsExtractingThumbnail(false);
          toast.success("HD thumbnail extracted from YouTube!");
        };
        testImg.onerror = () => {
          onThumbnailChange(hqUrl);
          onExtractedThumbnailsChange((prev) => [
            hqUrl,
            ...prev.filter((u) => u !== hqUrl),
          ]);
          setIsExtractingThumbnail(false);
          toast.success("Thumbnail extracted from YouTube!");
        };
        testImg.src = maxResUrl;
        return;
      }

      const frames: string[] = [];
      const firstFrame = await captureVideoFrame(videoUrl, 1.5);
      frames.push(firstFrame);
      onThumbnailChange(firstFrame);

      try {
        frames.push(await captureVideoFrame(videoUrl, 4.0));
        frames.push(await captureVideoFrame(videoUrl, 7.5));
      } catch {
        // Short videos may only have one frame
      }

      onExtractedThumbnailsChange(frames);
      setIsExtractingThumbnail(false);
      toast.success("Thumbnail extracted from video frame!");
    } catch (err) {
      console.error("Thumbnail extraction error:", err);
      setIsExtractingThumbnail(false);
      toast.error(
        "Could not capture frame from this video source. Choose a preset or paste a thumbnail URL."
      );
    }
  };

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Video size={17} className="text-indigo-500" />
            <span>Video &amp; Poster Thumbnail</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Paste a YouTube, Vimeo, or direct MP4 URL — or preview a local video file.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setVideoInputMode("url")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              videoInputMode === "url"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <LinkIcon size={13} />
            <span>Video URL</span>
          </button>
          <button
            type="button"
            onClick={() => setVideoInputMode("upload")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              videoInputMode === "upload"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Upload size={13} />
            <span>Local File</span>
          </button>
        </div>
      </div>

      {videoInputMode === "url" ? (
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Video URL *
          </label>
          <input
            type="text"
            required
            value={videoUrl}
            onChange={(e) => onVideoUrlChange(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... or https://cdn.example.com/guide.mp4"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      ) : (
        <div>
          <input
            type="file"
            accept="video/*"
            ref={videoFileInputRef}
            onChange={handleVideoFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => videoFileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/50"
          >
            <div className="size-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-2.5">
              <Upload size={20} />
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {videoUploadName ? "Change Selected Video" : "Click to choose a video file"}
            </p>
            <p className="text-xs text-slate-400 mt-1">MP4, WebM, or OGG</p>
            {videoUploadName && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <CheckCircle2 size={13} />
                <span>{videoUploadName}</span>
              </div>
            )}
          </button>
        </div>
      )}

      {/* Thumbnail Picker */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Camera size={14} className="text-indigo-500" />
              <span>Poster Thumbnail</span>
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Auto-extract from YouTube/video or pick a clean preset below.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExtractThumbnail}
            disabled={isExtractingThumbnail || !videoUrl.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 transition-colors disabled:opacity-50 w-fit cursor-pointer"
          >
            {isExtractingThumbnail ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Extracting...</span>
              </>
            ) : (
              <>
                <Camera size={13} />
                <span>Extract from Video</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="relative w-24 aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0">
            {thumbnail ? (
              <img
                src={thumbnail}
                alt="Thumbnail preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500">
                <Film size={18} />
              </div>
            )}
          </div>
          <input
            type="text"
            value={thumbnail.startsWith("data:") ? "[Extracted Video Snapshot]" : thumbnail}
            onChange={(e) => onThumbnailChange(e.target.value)}
            placeholder="/image/backgroundSchool.jpg or https://..."
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {extractedThumbnails.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Sparkles size={12} className="text-indigo-500" />
              <span>Captured Frames</span>
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {extractedThumbnails.map((snap, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onThumbnailChange(snap)}
                  className={`relative aspect-video h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    thumbnail === snap
                      ? "border-indigo-600 ring-2 ring-indigo-500/30"
                      : "border-slate-300 dark:border-slate-700 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={snap} alt={`Frame ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-slate-400">Library Presets</span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {THUMBNAIL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onThumbnailChange(preset)}
                className={`relative size-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  thumbnail === preset
                    ? "border-indigo-600 scale-105 shadow-sm"
                    : "border-transparent opacity-65 hover:opacity-100"
                }`}
              >
                <Image src={preset} alt="Preset thumbnail" fill className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {videoUrl.trim() && (
        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Live Video Preview
          </p>
          <div className="max-w-2xl rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800">
            <VideoPlayer
              videoUrl={videoUrl}
              title={title || "Video Preview"}
              poster={thumbnail}
              variant="cinema"
            />
          </div>
        </div>
      )}
    </div>
  );
}

