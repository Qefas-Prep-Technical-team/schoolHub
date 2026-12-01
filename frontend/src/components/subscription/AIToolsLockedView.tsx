"use client";

import { Lock, Sparkles, ArrowRight, School } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export interface AIToolsLockedViewProps {
  isTeacher: boolean;
  schoolName?: string;
  isUpgradeModalOpen: boolean;
  onUpgradeModalOpenChange: (open: boolean) => void;
}

const AI_FEATURES = [
  "Generate multiple choice, true/false, & short answer questions",
  "Parse raw textbooks, transcripts, or exams directly",
  "Save hours of prep time with direct database integration",
  "Access high-quality customized question banks",
];

export function AIToolsLockedView({
  isTeacher,
  schoolName,
  isUpgradeModalOpen,
  onUpgradeModalOpenChange,
}: AIToolsLockedViewProps) {
  if (isTeacher) {
    return (
      <div className="space-y-6">
        <Card className="p-8 border-dashed border-amber-200 dark:border-amber-900/50 bg-gradient-to-br from-amber-500/5 via-transparent to-purple-500/5">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="relative h-16 w-16 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
              <School size={30} className="text-amber-600 dark:text-amber-400" />
              <div className="absolute -bottom-1.5 -right-1.5 h-6 w-6 rounded-full bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-700 flex items-center justify-center shadow-xs">
                <Lock size={12} className="text-amber-600 dark:text-amber-400" />
              </div>
            </div>

            <div className="space-y-2 max-w-md">
              <h3 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center justify-center gap-2">
                AI Generation Tools
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  Premium
                </span>
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Automate question generation, parse exam text, and draft subject materials in seconds with our advanced AI assistant.
              </p>
            </div>

            <div className="w-full max-w-md rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 px-5 py-4 text-left sm:text-center space-y-1.5">
              <p className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center sm:justify-center gap-1.5">
                <School size={14} className="shrink-0" />
                <span>School Plan Upgrade Required</span>
              </p>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                {schoolName
                  ? `Please contact ${schoolName}'s school administrator to renew or upgrade their plan so you can have access to AI Generation Tools.`
                  : "Please contact your school administrator to renew or upgrade the school's plan so you can have access to AI Generation Tools."}
              </p>
            </div>
          </div>
        </Card>

        <Dialog open={isUpgradeModalOpen} onOpenChange={onUpgradeModalOpenChange}>
          <DialogContent className="sm:max-w-md rounded-[2rem] p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8 text-white overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-purple-500/10" />
              <div className="relative z-10 flex items-center gap-3 mb-4">
                <div className="h-12 w-12 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
                  <School size={22} className="text-amber-400" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">
                    School Subscription Required
                  </p>
                  <h2 className="text-lg font-black tracking-tight text-white">AI Generation Tools</h2>
                </div>
              </div>
              <p className="relative z-10 text-slate-300 text-sm leading-relaxed">
                {schoolName
                  ? `${schoolName}'s current plan does not include AI Generation Tools or has expired.`
                  : "Your school's current plan does not include AI Generation Tools or has expired."}
              </p>
            </div>
            <div className="p-7 bg-white dark:bg-slate-950 space-y-5">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                Please contact your school administrator to renew or upgrade their subscription plan so teachers can access AI question generation and exam text parsing.
              </p>
              <Button
                onClick={() => onUpgradeModalOpenChange(false)}
                className="w-full h-11 rounded-xl font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-all"
              >
                Got it
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="p-8 border-dashed border-amber-200 dark:border-amber-900/50 bg-gradient-to-br from-amber-500/5 via-transparent to-purple-500/5">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
            <Lock size={32} className="text-amber-500" />
          </div>
          <div className="space-y-2 max-w-md">
            <h3 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white flex items-center justify-center gap-2">
              AI Generation Tools
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                Premium
              </span>
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              Automate question generation, parse exam text, and draft subject materials in seconds with our advanced AI assistant.
            </p>
          </div>
          <div className="pt-2">
            <Button
              onClick={() => onUpgradeModalOpenChange(true)}
              className="rounded-xl px-6 py-5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-600 hover:to-amber-500 text-white font-bold shadow-lg shadow-amber-500/15 flex items-center gap-2 active:scale-95 transition-all"
            >
              <Sparkles size={16} /> Upgrade to AI Insights
            </Button>
          </div>
        </div>
      </Card>

      {/* Admin Upgrade Modal */}
      <Dialog open={isUpgradeModalOpen} onOpenChange={onUpgradeModalOpenChange}>
        <DialogContent className="sm:max-w-md rounded-[2.5rem] p-0 overflow-hidden border-0 shadow-2xl">
          <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-10 text-white overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-purple-500/10" />
            <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-amber-400/5 blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-14 w-14 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
                  <Lock size={24} className="text-amber-400" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-400">
                    Premium Feature
                  </p>
                  <h2 className="text-xl font-black tracking-tight text-white">AI Insights</h2>
                </div>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">
                Unlock powerful tools that generate assignment & exam questions, analyze curriculum concepts, and parse documents automatically.
              </p>
            </div>
          </div>
          <div className="p-8 bg-white dark:bg-slate-950 space-y-6">
            <div className="space-y-3">
              {AI_FEATURES.map((feat) => (
                <div key={feat} className="flex items-center gap-3">
                  <div className="h-5 w-5 rounded-full bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/20 flex items-center justify-center shrink-0">
                    <Sparkles size={10} className="text-amber-500" />
                  </div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{feat}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 pt-2">
              <Button
                onClick={() => {
                  onUpgradeModalOpenChange(false);
                  window.location.href = "/dashboard/admin/billing";
                }}
                className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-sm bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-600 hover:to-amber-500 text-white shadow-lg shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <Sparkles size={16} /> Upgrade Your Plan <ArrowRight size={16} />
              </Button>
              <Button
                variant="ghost"
                onClick={() => onUpgradeModalOpenChange(false)}
                className="w-full h-10 rounded-xl font-bold text-slate-500 hover:text-slate-700 text-sm"
              >
                Maybe later
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AIToolsLockedView;

