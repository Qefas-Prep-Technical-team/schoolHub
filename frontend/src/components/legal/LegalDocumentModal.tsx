'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  PRIVACY_META,
  PRIVACY_SECTIONS,
  TERMS_META,
  TERMS_SECTIONS,
} from '@/lib/legal/legalContent';

export interface LegalDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
  documentType: 'terms' | 'privacy';
  accentColor: string;
  accentDarkColor: string;
  acceptLabel?: string;
}

const SCROLL_BOTTOM_TOLERANCE_PX = 24;

export default function LegalDocumentModal({
  isOpen,
  onClose,
  onAccept,
  documentType,
  accentColor,
  accentDarkColor,
  acceptLabel,
}: LegalDocumentModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [hasReachedBottom, setHasReachedBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const isTerms = documentType === 'terms';
  const meta = isTerms ? TERMS_META : PRIVACY_META;
  const sections = isTerms ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const icon = isTerms ? 'gavel' : 'security';
  const resolvedAcceptLabel = acceptLabel ?? (isTerms ? 'Accept Terms' : 'Accept Privacy Policy');

  const evaluateScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const maxScrollable = el.scrollHeight - el.clientHeight;
    if (maxScrollable <= SCROLL_BOTTOM_TOLERANCE_PX) {
      setScrollProgress(100);
      setHasReachedBottom(true);
      return;
    }

    const currentProgress = Math.min(100, Math.max(0, Math.round((el.scrollTop / maxScrollable) * 100)));
    setScrollProgress(currentProgress);

    if (el.scrollTop + el.clientHeight >= el.scrollHeight - SCROLL_BOTTOM_TOLERANCE_PX) {
      setHasReachedBottom(true);
      setScrollProgress(100);
    }
  }, []);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Reset scroll & unlock state ONLY when the modal opens or switches document type
  // (never on parent re-renders such as the 3-second feature card rotation on signup pages)
  useEffect(() => {
    if (!isOpen) return;

    setHasReachedBottom(false);
    setScrollProgress(0);

    const frameId = requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      evaluateScrollPosition();
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [isOpen, documentType, evaluateScrollPosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAcceptClick = () => {
    if (!hasReachedBottom) return;
    onAccept?.();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`legal-modal-title-${documentType}`}
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl dark:shadow-none dark:ring-1 dark:ring-slate-800 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h3
              id={`legal-modal-title-${documentType}`}
              className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]" style={{ color: accentColor }}>
                {icon}
              </span>
              {meta.title}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Last Updated: {meta.lastUpdated} &middot; {meta.version}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${meta.title}`}
            className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-500 dark:text-slate-400"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Reading Progress Bar */}
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full transition-all duration-150 ease-out"
            style={{
              width: `${scrollProgress}%`,
              background: `linear-gradient(90deg, ${accentDarkColor} 0%, ${accentColor} 100%)`,
            }}
          />
        </div>

        {/* Scrollable Full Document Body (maintains max-h-[60vh] card height) */}
        <div
          ref={scrollContainerRef}
          onScroll={evaluateScrollPosition}
          className="p-6 max-h-[60vh] overflow-y-auto text-sm leading-relaxed text-slate-600 dark:text-slate-400 space-y-6"
        >
          <p
            className="text-[13px] font-semibold leading-relaxed border-l-4 pl-3.5 py-2.5 pr-3 rounded-r-xl bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300"
            style={{ borderColor: accentColor }}
          >
            {meta.summary}
          </p>

          {sections.map((section) => (
            <section
              key={section.id}
              className="border-t border-slate-100 dark:border-slate-800/70 pt-5 first:border-t-0 first:pt-0"
            >
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
                {section.title}
              </h4>
              <div className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 space-y-2.5">
                {section.content}
              </div>
            </section>
          ))}

          <div className="border-t border-slate-100 dark:border-slate-800/70 pt-5 pb-1 text-center text-[11px] text-slate-400 dark:text-slate-500 font-medium">
            &copy; {new Date().getFullYear()} {meta.footerNote}
          </div>
        </div>

        {/* Footer with Scroll-to-Bottom Gate */}
        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
          {!hasReachedBottom && (
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] animate-bounce">
                keyboard_arrow_down
              </span>
              Please scroll to the bottom to read the full document before accepting
            </p>
          )}
          <button
            type="button"
            disabled={!hasReachedBottom}
            onClick={handleAcceptClick}
            className={`w-full py-3 font-semibold rounded-xl transition-all flex items-center justify-center gap-2 ${
              hasReachedBottom
                ? 'text-white hover:opacity-90 active:scale-[0.99] cursor-pointer shadow-sm'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
            style={
              hasReachedBottom
                ? { background: `linear-gradient(135deg, ${accentDarkColor} 0%, ${accentColor} 100%)` }
                : undefined
            }
          >
            {hasReachedBottom && (
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            )}
            {resolvedAcceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

