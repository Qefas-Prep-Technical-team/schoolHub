'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Loader2, ArrowRight } from 'lucide-react';

export interface AssessmentRedirectModalProps {
  isOpen: boolean;
  title?: string;
  assessmentName?: string;
  destinationLabel?: string;
  message?: string;
}

export function AssessmentRedirectModal({
  isOpen,
  title = 'Assessment Created!',
  assessmentName,
  destinationLabel = 'edit page',
  message,
}: AssessmentRedirectModalProps) {
  const resolvedMessage =
    message || `Redirecting you to the ${destinationLabel} so you can configure settings and add questions...`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-labelledby="assessment-redirect-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-emerald-950/20 p-7 sm:p-8 text-center"
          >
            {/* Animated Status Ring + Check Icon */}
            <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border-[3px] border-emerald-500/20 border-t-emerald-600 dark:border-emerald-400/20 dark:border-t-emerald-400"
              />
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.12, type: 'spring', stiffness: 300, damping: 20 }}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-8 w-8" strokeWidth={2.25} />
              </motion.div>
            </div>

            {/* Heading */}
            <h2
              id="assessment-redirect-title"
              className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white"
            >
              {title}
            </h2>

            {/* Optional Assessment Name Badge */}
            {assessmentName && (
              <div className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 px-3.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <span className="truncate">{assessmentName}</span>
              </div>
            )}

            {/* Description */}
            <p className="mt-3 text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-300">
              {resolvedMessage}
            </p>

            {/* Progress Bar */}
            <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 dark:from-emerald-400 dark:via-teal-400 dark:to-emerald-500"
              />
            </div>

            {/* Live Redirect Indicator Pill */}
            <div className="mt-4 inline-flex items-center justify-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>Redirecting to {destinationLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AssessmentRedirectModal;

