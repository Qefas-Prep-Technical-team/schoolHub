"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  DEFAULT_TUTORIAL_THUMBNAIL,
  getYouTubeThumbnail,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";

interface TutorialThumbnailMediaProps {
  item: Pick<TutorialItem, "title" | "thumbnailUrl" | "videoUrl">;
  sizes: string;
  className?: string;
}

/**
 * Renders a tutorial's 16:9 cover image:
 * 1. Explicit `thumbnailUrl` or YouTube poster if available (with fallback on load error).
 * 2. Direct video metadata frame (`#t=0.5`) when `thumbnailUrl` is unset for uploaded MP4/WebM videos.
 * 3. Default school cover image as final fallback.
 */
export default function TutorialThumbnailMedia({
  item,
  sizes,
  className = "object-cover group-hover:scale-105 transition-transform duration-500 opacity-90",
}: TutorialThumbnailMediaProps) {
  const youtubePoster = getYouTubeThumbnail(item.videoUrl);
  const preferredImage = item.thumbnailUrl || youtubePoster;
  const isDirectVideo = !youtubePoster && Boolean(item.videoUrl);

  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  React.useEffect(() => {
    setImageFailed(false);
  }, [preferredImage]);

  React.useEffect(() => {
    setVideoFailed(false);
  }, [item.videoUrl]);

  if (preferredImage && !imageFailed) {
    return (
      <Image
        key={preferredImage}
        src={preferredImage}
        alt={item.title}
        fill
        unoptimized
        sizes={sizes}
        onError={() => setImageFailed(true)}
        className={className}
      />
    );
  }

  if (isDirectVideo && !videoFailed) {
    const srcWithFrame = item.videoUrl.includes("#") ? item.videoUrl : `${item.videoUrl}#t=0.5`;
    return (
      <video
        key={srcWithFrame}
        src={srcWithFrame}
        preload="metadata"
        muted
        playsInline
        onError={() => setVideoFailed(true)}
        className={`absolute inset-0 w-full h-full ${className}`}
      />
    );
  }

  return (
    <Image
      src={DEFAULT_TUTORIAL_THUMBNAIL}
      alt={item.title}
      fill
      unoptimized
      sizes={sizes}
      className={className}
    />
  );
}

