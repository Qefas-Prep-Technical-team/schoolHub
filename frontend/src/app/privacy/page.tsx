import { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { PRIVACY_META, PRIVACY_SECTIONS } from '@/lib/legal/legalContent';

export const metadata: Metadata = {
  title: 'Privacy Policy | Qefas Hub',
  description: 'Privacy Policy describing how Qefas Hub collects, protects, and handles institutional and personal data.',
};

export default function PrivacyPolicy() {
  const sections = PRIVACY_SECTIONS;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 py-16 md:py-24 px-4 sm:px-6 lg:px-8 mt-16 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Decorative ambient background */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[500px] pointer-events-none overflow-hidden opacity-50 dark:opacity-20">
          <div className="absolute top-[-20%] left-[20%] w-[40%] aspect-square rounded-full bg-emerald-400/20 blur-[120px]" />
          <div className="absolute top-[-10%] right-[20%] w-[30%] aspect-square rounded-full bg-indigo-400/20 blur-[120px]" />
        </div>

        {/* Header Section */}
        <div className="text-center max-w-3xl mx-auto mb-16 relative">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mb-4">
            {PRIVACY_META.badge}
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-6 tracking-tight">
            {PRIVACY_META.title}
          </h1>
          <p className="text-lg text-slate-500 dark:text-slate-400 font-medium">
            {PRIVACY_META.subtitle}
          </p>
          <div className="mt-4 flex items-center justify-center gap-4 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-600">
            <span>Last Updated: {PRIVACY_META.lastUpdated}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-800" />
            <span>{PRIVACY_META.version}</span>
          </div>
        </div>

        {/* Layout Wrapper */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start relative">
          {/* Side Navigation for Desktop */}
          <div className="hidden lg:block lg:col-span-1 sticky top-28 bg-white dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/40 p-6 rounded-3xl shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-4">
              Table of Contents
            </h3>
            <nav className="space-y-1">
              {sections.map((sec) => (
                <Link
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="block py-2 text-sm font-semibold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors"
                >
                  {sec.title}
                </Link>
              ))}
            </nav>
            <div className="border-t border-slate-100 dark:border-slate-800/60 mt-6 pt-6 text-xs font-bold text-slate-400 dark:text-slate-500">
              Questions? <br />
              <Link href="/contact" className="text-emerald-600 dark:text-emerald-400 hover:underline">
                {PRIVACY_META.supportLabel}
              </Link>
            </div>
          </div>

          {/* Legal Content Body */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900/30 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/30 px-6 py-10 md:px-12 md:py-14 rounded-3xl shadow-sm space-y-12">
            <div className="prose dark:prose-invert max-w-none text-slate-600 dark:text-slate-400">
              <p className="text-base font-semibold leading-relaxed mb-8 border-l-4 border-emerald-500 pl-4 bg-slate-50 dark:bg-slate-900/50 py-3 pr-3 rounded-r-xl">
                {PRIVACY_META.summary}
              </p>
            </div>

            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28 border-t border-slate-100 dark:border-slate-800/50 pt-8 first:border-t-0 first:pt-0">
                <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mb-4">
                  {section.title}
                </h2>
                <div className="text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-400 space-y-4 font-medium">
                  {section.content}
                </div>
              </section>
            ))}

            <div className="border-t border-slate-100 dark:border-slate-800/60 pt-8 text-center text-xs text-slate-400 dark:text-slate-500 font-semibold">
              © {new Date().getFullYear()} {PRIVACY_META.footerNote}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
