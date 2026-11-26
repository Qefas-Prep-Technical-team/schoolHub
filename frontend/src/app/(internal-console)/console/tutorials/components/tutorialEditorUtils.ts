export const THUMBNAIL_PRESETS = [
  "/image/backgroundSchool.jpg",
  "/image/backgroundSchool2.jpg",
  "/image/Student Management.png",
  "/image/Automated Reporting.png",
  "/image/Attendance Tracking.png",
  "/image/attendanceTracking.jpg",
  "/image/videoThumbnail.jpg",
] as const;

export const DEFAULT_LATEX_TEMPLATE = `# Module Walkthrough Guide

Write clear instructions, checklists, and optional formulas below.

---

### 1. Key Steps
1. Open the target module from your Qefas Hub sidebar.
2. Verify the active academic session and term settings.
3. Save and publish your changes.

---

### 2. Optional Formula (LaTeX)
Inline formula: $S_i \\in [0, 100]$

Display formula:
$$\\text{Term Aggregate} = \\sum_{i=1}^{n} (w_i \\cdot s_i) \\quad \\text{where } \\sum w_i = 1.0$$

> **Tip:** Use clear headings and bullet points so staff and students can scan the guide quickly.`;

export function getConsoleRoleBadge(role: string): string {
  switch (role) {
    case "ALL":
      return "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30";
    case "ADMIN":
      return "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30";
    case "TEACHER":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    case "STUDENT":
      return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
    case "PARENT":
      return "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

/**
 * Captures a frame from an HTML5 video URL and returns a JPEG data URL.
 */
export function captureVideoFrame(
  videoUrl: string,
  seekTime = 1.5
): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";

    let resolved = false;

    const cleanup = () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };

    video.onloadedmetadata = () => {
      const targetTime = Math.min(seekTime, (video.duration || 5) * 0.5);
      video.currentTime = targetTime;
    };

    video.onseeked = () => {
      if (resolved) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          cleanup();
          reject(new Error("Canvas context initialization failed"));
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        resolved = true;
        cleanup();
        resolve(dataUrl);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      if (!resolved) {
        resolved = true;
        cleanup();
        reject(new Error("Unable to decode video frame"));
      }
    };

    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        cleanup();
        reject(new Error("Video frame seek timeout"));
      }
    }, 6000);
  });
}

