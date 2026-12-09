"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getTutorialErrorMessage,
  requestTutorialUploadUrl,
  uploadFileToPresignedUrl,
  type TutorialUploadKind,
} from "@/lib/tutorials/tutorialData";

export interface UploadState {
  status: "idle" | "uploading" | "done" | "error";
  progress: number;
  fileName: string | null;
  error: string | null;
}

const IDLE: UploadState = { status: "idle", progress: 0, fileName: null, error: null };

/**
 * Uploads one file at a time straight to S3 through a presigned URL from the API.
 * `start` resolves with the stored key and public URL, or null if cancelled or failed.
 */
export function useTutorialUpload(kind: TutorialUploadKind) {
  const [state, setState] = useState<UploadState>(IDLE);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = useCallback(
    async (file: Blob, fileName: string): Promise<{ key: string; publicUrl: string } | null> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setState({ status: "uploading", progress: 0, fileName, error: null });
      try {
        const target = await requestTutorialUploadUrl({
          kind,
          fileName,
          contentType: file.type,
          size: file.size,
        });
        if (controller.signal.aborted) return null;
        await uploadFileToPresignedUrl(target, file, {
          signal: controller.signal,
          onProgress: (fraction) =>
            setState((prev) => ({ ...prev, progress: Math.min(0.99, fraction) })),
        });
        setState({ status: "done", progress: 1, fileName, error: null });
        return { key: target.key, publicUrl: target.publicUrl };
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          setState(IDLE);
          return null;
        }
        setState({
          status: "error",
          progress: 0,
          fileName,
          error: getTutorialErrorMessage(error, "Upload failed"),
        });
        return null;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [kind]
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setState(IDLE);
  }, []);

  const reset = useCallback(() => setState(IDLE), []);

  return { state, start, cancel, reset, isUploading: state.status === "uploading" };
}
