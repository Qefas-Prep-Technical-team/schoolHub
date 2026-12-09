"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Link as LinkIcon, Loader2, Upload, Video, Youtube } from "lucide-react";
import { toast } from "react-toastify";
import VideoPlayer from "@/components/ui/VideoPlayer";
import {
  TUTORIAL_UPLOAD_LIMITS,
  formatDuration,
  generateTutorialSlug,
  getYouTubeId,
  getYouTubeThumbnail,
} from "@/lib/tutorials/tutorialData";
import {
  CorsFrameError,
  captureVideoFrames,
  compressImage,
  formatBytes,
  parseDurationInput,
  readVideoMetadata,
} from "./tutorialMediaUtils";
import { useTutorialUpload } from "./useTutorialUpload";
import UploadProgress from "./UploadProgress";
import ThumbnailPicker, { type FrameCandidate } from "./ThumbnailPicker";
import VideoDropzone from "./VideoDropzone";

export interface TutorialMediaValue {
  videoUrl: string;
  videoKey: string | null;
  thumbnailUrl: string | null;
  thumbnailKey: string | null;
  durationSec: number | null;
}

type SourceMode = "upload" | "youtube" | "link";

const FRAME_POSITIONS = [0.1, 0.35, 0.6];

interface EditorMediaStepProps {
  title: string;
  value: TutorialMediaValue;
  onChange: (patch: Partial<TutorialMediaValue>) => void;
  /** Called with every object key uploaded in this session (for cleanup of unused uploads). */
  onKeyUploaded: (key: string) => void;
  onBusyChange: (busy: boolean) => void;
}

function initialMode(value: TutorialMediaValue): SourceMode {
  if (value.videoKey || !value.videoUrl) return "upload";
  return getYouTubeId(value.videoUrl) ? "youtube" : "link";
}

export default function EditorMediaStep({
  title,
  value,
  onChange,
  onKeyUploaded,
  onBusyChange,
}: EditorMediaStepProps) {
  const [mode, setMode] = useState<SourceMode>(() => initialMode(value));
  const [linkInput, setLinkInput] = useState(() => (value.videoKey ? "" : value.videoUrl));
  const [durationInput, setDurationInput] = useState(() => formatDuration(value.durationSec) ?? "");
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [localFileLabel, setLocalFileLabel] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<FrameCandidate[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const videoUpload = useTutorialUpload("video");
  const thumbUpload = useTutorialUpload("thumbnail");
  const objectUrls = useRef<string[]>([]);

  const busy = videoUpload.isUploading || thumbUpload.isUploading || isCompressing;
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  // Revoke every object URL created by this editor when it closes.
  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const trackObjectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    objectUrls.current.push(url);
    return url;
  };

  const baseName = generateTutorialSlug(title || "tutorial");

  const uploadThumbnail = async (source: Blob) => {
      setIsCompressing(true);
      let compressed: Blob;
      try {
        compressed = await compressImage(source, {
          maxWidth: 1280,
          maxBytes: TUTORIAL_UPLOAD_LIMITS.thumbnail.maxBytes,
        });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not prepare the thumbnail");
        return;
      } finally {
        setIsCompressing(false);
      }
      const ext = compressed.type === "image/webp" ? "webp" : "jpg";
      const result = await thumbUpload.start(compressed, `${baseName}-thumbnail.${ext}`);
      if (result) {
        onKeyUploaded(result.key);
        onChange({ thumbnailUrl: result.publicUrl, thumbnailKey: result.key });
      } else {
        toast.error("Thumbnail upload failed. Make sure the backend server is running with Bunny.net configured.");
      }
  };

  const showCandidates = (blobs: Blob[]) => {
      const next = blobs.map((blob, index) => ({
        id: `${Date.now()}-${index}`,
        previewUrl: trackObjectUrl(blob),
        blob,
      }));
      setCandidates(next);
      return next;
  };

  const handleVideoFile = async (file: File) => {
    const limits = TUTORIAL_UPLOAD_LIMITS.video;
    if (!limits.contentTypes.includes(file.type)) {
      toast.error(`Unsupported video type. Use ${limits.label}.`);
      return;
    }
    if (file.size > limits.maxBytes) {
      toast.error(`This video is ${formatBytes(file.size)}. The limit is 1 GB.`);
      return;
    }

    const preview = trackObjectUrl(file);
    setLocalPreviewUrl(preview);
    setLocalFileLabel(`${file.name} (${formatBytes(file.size)})`);
    setCandidates([]);
    setSelectedCandidateId(null);
    setExtractError(null);

    // Duration and frames come from the local file, so they work before the upload finishes.
    readVideoMetadata(preview)
      .then(({ durationSec }) => {
        onChange({ durationSec });
        setDurationInput(formatDuration(durationSec) ?? "");
      })
      .catch(() => undefined);

    setIsExtracting(true);
    captureVideoFrames(preview, FRAME_POSITIONS)
      .then((blobs) => {
        const next = showCandidates(blobs);
        // Use the first frame by default unless a thumbnail was already chosen.
        if (next[0] && !value.thumbnailKey) {
          setSelectedCandidateId(next[0].id);
          void uploadThumbnail(next[0].blob);
        }
      })
      .catch(() => setExtractError("Could not capture frames from this file. Upload a custom image."))
      .finally(() => setIsExtracting(false));

    const result = await videoUpload.start(file, file.name);
    if (result) {
      onKeyUploaded(result.key);
      onChange({ videoUrl: result.publicUrl, videoKey: result.key });
      toast.success("Video uploaded");
    }
  };

  const applyLink = (url: string) => {
    setLinkInput(url);
    onChange({ videoUrl: url.trim(), videoKey: null });
  };

  const applyYouTubeThumbnail = () => {
    const thumb = getYouTubeThumbnail(linkInput);
    if (!thumb) {
      toast.warning("Paste a valid YouTube link first");
      return;
    }
    setSelectedCandidateId(null);
    onChange({ thumbnailUrl: thumb, thumbnailKey: null });
  };

  const captureFromLink = async () => {
    const url = linkInput.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.warning("Paste a direct http(s) video link first");
      return;
    }
    setIsExtracting(true);
    setExtractError(null);
    setCandidates([]);
    readVideoMetadata(url)
      .then(({ durationSec }) => {
        if (durationSec) {
          onChange({ durationSec });
          setDurationInput(formatDuration(durationSec) ?? "");
        }
      })
      .catch(() => undefined);
    try {
      const blobs = await captureVideoFrames(url, FRAME_POSITIONS, { crossOrigin: true });
      showCandidates(blobs);
    } catch (error) {
      setExtractError(
        error instanceof CorsFrameError
          ? "This video's host blocks frame capture (no CORS). Upload a custom thumbnail image instead."
          : "Could not read frames from this link. Upload a custom thumbnail image instead."
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const switchMode = (next: SourceMode) => {
    if (busy) return;
    setMode(next);
    setExtractError(null);
  };

  const previewUrl = mode === "upload" ? localPreviewUrl || (value.videoKey ? value.videoUrl : "") : value.videoUrl;

  const modeButton = (id: SourceMode, label: string, Icon: typeof Upload) => (
    <button
      key={id}
      type="button"
      disabled={busy && mode !== id}
      onClick={() => switchMode(id)}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-40 ${
        mode === id
          ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
          : "text-slate-500 dark:text-slate-400"
      }`}
    >
      <Icon size={13} />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Video size={17} className="text-indigo-500" />
            <span>Video &amp; poster thumbnail</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload a video file (stored on our servers), or link a YouTube or direct video URL.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit">
          {modeButton("upload", "Upload file", Upload)}
          {modeButton("youtube", "YouTube", Youtube)}
          {modeButton("link", "Video link", LinkIcon)}
        </div>
      </div>

      {mode === "upload" && (
        <div className="space-y-3">
          <VideoDropzone
            disabled={videoUpload.isUploading}
            selectedLabel={localFileLabel}
            hint={TUTORIAL_UPLOAD_LIMITS.video.label}
            onFile={handleVideoFile}
          />
          <UploadProgress state={videoUpload.state} label="Video" onCancel={videoUpload.cancel} />
          {value.videoKey && !localFileLabel && videoUpload.state.status === "idle" && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Current video is stored on our servers. Choose a new file to replace it.
            </p>
          )}
        </div>
      )}

      {(mode === "youtube" || mode === "link") && (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {mode === "youtube" ? "YouTube link" : "Direct video URL (MP4/WebM)"} *
            </label>
            <input
              type="url"
              value={linkInput}
              onChange={(e) => applyLink(e.target.value)}
              placeholder={
                mode === "youtube" ? "https://www.youtube.com/watch?v=..." : "https://cdn.example.com/guide.mp4"
              }
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={mode === "youtube" ? applyYouTubeThumbnail : captureFromLink}
            disabled={isExtracting || !linkInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 disabled:opacity-50 cursor-pointer"
          >
            {isExtracting ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
            <span>{mode === "youtube" ? "Use YouTube thumbnail" : "Capture frames"}</span>
          </button>
          <div className="space-y-1.5 md:col-span-2 max-w-xs">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Duration (mm:ss)</label>
            <input
              type="text"
              value={durationInput}
              onChange={(e) => {
                setDurationInput(e.target.value);
                const seconds = parseDurationInput(e.target.value);
                onChange({ durationSec: e.target.value.trim() ? seconds : null });
              }}
              placeholder="e.g. 5:20"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      )}

      {mode === "upload" && value.durationSec !== null && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Duration read from the file: <strong>{formatDuration(value.durationSec)}</strong>
        </p>
      )}

      <ThumbnailPicker
        title={title || "Tutorial thumbnail"}
        videoUrl={previewUrl}
        thumbnailUrl={value.thumbnailUrl}
        candidates={candidates}
        selectedCandidateId={selectedCandidateId}
        isExtracting={isExtracting}
        extractError={extractError}
        isCompressing={isCompressing}
        uploadState={thumbUpload.state}
        onPickCandidate={(candidate) => {
          setSelectedCandidateId(candidate.id);
          void uploadThumbnail(candidate.blob);
        }}
        onCustomImage={(file) => {
          if (!file.type.startsWith("image/")) {
            toast.error("Choose an image file");
            return;
          }
          setSelectedCandidateId(null);
          void uploadThumbnail(file);
        }}
        onCancelUpload={thumbUpload.cancel}
        onClear={() => {
          setSelectedCandidateId(null);
          onChange({ thumbnailUrl: null, thumbnailKey: null });
        }}
      />

      {previewUrl && (
        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Preview</p>
          <div className="max-w-2xl rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800">
            <VideoPlayer
              videoUrl={previewUrl}
              title={title || "Video preview"}
              poster={value.thumbnailUrl ?? undefined}
              variant="cinema"
            />
          </div>
        </div>
      )}
    </div>
  );
}
