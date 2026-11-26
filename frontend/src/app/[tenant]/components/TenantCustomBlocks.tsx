"use client";

import React from "react";
import type { TenantCustomBlock } from "./tenantTypes";

interface TenantCustomBlocksProps {
  blocks: TenantCustomBlock[];
  primaryColor: string;
  fallbackHeroImage: string | null;
}

export function TenantLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-400 flex flex-col overflow-hidden animate-pulse">
      <div className="h-20 border-b border-slate-900 flex items-center justify-between px-6 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-900 rounded-xl" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-28 bg-slate-900 rounded-md" />
            <div className="h-2 w-16 bg-slate-900 rounded-md" />
          </div>
        </div>
        <div className="hidden md:flex items-center gap-8">
          <div className="h-3 w-12 bg-slate-900 rounded-md" />
          <div className="h-3 w-12 bg-slate-900 rounded-md" />
          <div className="h-3 w-12 bg-slate-900 rounded-md" />
        </div>
        <div className="h-10 w-24 bg-slate-900 rounded-xl" />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center py-20 px-6 max-w-5xl mx-auto w-full text-center">
        <div className="w-20 h-20 bg-slate-900 rounded-2xl mb-6" />
        <div className="h-6 w-48 bg-slate-900 rounded-full mb-6" />
        <div className="h-14 w-3/4 bg-slate-900 rounded-2xl mb-5 mx-auto" />
        <div className="h-8 w-1/2 bg-slate-900 rounded-xl mb-8 mx-auto" />
        <div className="flex gap-4">
          <div className="h-12 w-36 bg-slate-900 rounded-xl" />
          <div className="h-12 w-36 bg-slate-900 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function TenantCustomBlocks({
  blocks,
  primaryColor,
  fallbackHeroImage,
}: TenantCustomBlocksProps) {
  return (
    <div className="flex-1 w-full flex flex-col">
      {blocks.map((block) => {
        if (block.type === "HERO") {
          const rawBg = block.content.bgImage;
          const bgImage =
            rawBg && !rawBg.toLowerCase().includes("backgroundschool")
              ? rawBg
              : fallbackHeroImage;

          return (
            <section
              key={block.id}
              className="relative min-h-[calc(100vh-80px)] flex items-center justify-center py-20 px-6 overflow-hidden group"
            >
              <div className="absolute inset-0 z-0">
                {bgImage ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bgImage}
                      alt={block.content.title || "Hero Background"}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-0 bg-slate-950"
                      style={{ opacity: (block.content.overlayOpacity || 55) / 100 }}
                    />
                  </>
                ) : (
                  <div
                    className="w-full h-full"
                    style={{
                      background: `radial-gradient(circle at 25% 25%, ${primaryColor}35 0%, transparent 55%), linear-gradient(160deg, #020617 0%, #0f172a 100%)`,
                    }}
                  />
                )}
              </div>
              <div className="max-w-5xl mx-auto text-center relative z-10 text-white">
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight mb-6 drop-shadow-lg">
                  {block.content.title}
                </h1>
                <p className="text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed font-medium drop-shadow">
                  {block.content.subtitle}
                </p>
              </div>
            </section>
          );
        }

        if (block.type === "TEXT") {
          return (
            <section
              key={block.id}
              className={`${block.content.padding || "py-16"} px-6`}
              style={{
                backgroundColor: block.content.backgroundColor || "transparent",
                color: block.content.textColor || "inherit",
              }}
            >
              <div
                className={`max-w-4xl mx-auto ${
                  block.content.alignment === "center" ? "text-center" : "text-left"
                }`}
              >
                <h3 className="text-3xl sm:text-4xl font-bold mb-6 tracking-tight">
                  {block.content.heading}
                </h3>
                <p className="opacity-80 leading-relaxed text-lg whitespace-pre-wrap">
                  {block.content.text}
                </p>
              </div>
            </section>
          );
        }

        if (block.type === "GALLERY") {
          const images = (block.content.images || []).filter(
            (img) => typeof img === "string" && !img.toLowerCase().includes("backgroundschool"),
          );
          if (images.length === 0) return null;

          return (
            <section key={block.id} className="py-16 px-6">
              <div className="max-w-6xl mx-auto">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  {images.map((img, i) => (
                    <div
                      key={`${img}-${i}`}
                      className="aspect-square rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800 group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img}
                        alt={`Gallery Image ${i + 1}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}

