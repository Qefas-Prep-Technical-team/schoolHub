"use client";

import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BookOpen, X, Maximize2, Minimize2, ZoomIn } from "lucide-react";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { useState, memo } from "react";
import Image from "next/image";

interface StudentReadingModalProps {
  isOpen: boolean;
  onClose: () => void;
  content: string;
  images?: string[];
  imageLabels?: string[];
  subjectName: string;
  onZoom?: (src: string, alt?: string) => void;
}

const StudentReadingModal = memo(({
  isOpen,
  onClose,
  content,
  images = [],
  imageLabels = [],
  subjectName,
  onZoom
}: StudentReadingModalProps) => {
  const [isFullScreen, setIsFullScreen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className={`
        ${isFullScreen ? 'sm:max-w-[96vw] h-[94vh]' : 'sm:max-w-4xl h-[84vh]'} 
        w-[95vw] rounded-3xl p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-2xl transition-all duration-300 ease-in-out focus:outline-none flex flex-col [&>button]:hidden
      `}>
        <div className="bg-white dark:bg-slate-950 flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 dark:from-indigo-950/30 dark:via-slate-950 dark:to-slate-900 px-5 sm:px-8 py-4 sm:py-5 border-b border-slate-200/80 dark:border-slate-800 flex justify-between items-center gap-4 shrink-0">
            <DialogHeader className="space-y-0.5 text-left min-w-0">
              <DialogTitle className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/15 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <BookOpen size={18} />
                </div>
                <span className="truncate">{subjectName} — Reading Passage</span>
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium hidden sm:block pl-12 sm:pl-[52px]">
                Read the passage carefully before answering the linked questions.
              </DialogDescription>
            </DialogHeader>
            
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsFullScreen(!isFullScreen)}
                title={isFullScreen ? "Exit full screen" : "Expand"}
                className="h-9 w-9 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300"
              >
                {isFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onClose}
                title="Close"
                className="h-9 w-9 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200/70 dark:border-slate-700/70 text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <X size={17} />
              </Button>
            </div>
          </div>

          {/* Reading Body */}
          <div className="flex-1 overflow-y-auto min-h-0 bg-slate-50/70 dark:bg-slate-900/40 custom-scrollbar">
            <div className="max-w-3xl mx-auto px-4 py-5 sm:px-8 sm:py-8 space-y-6">
              {images && images.length > 0 && (
                <div className="grid grid-cols-1 gap-6">
                  {images.map((url, i) => (
                    <figure key={i} className="flex flex-col items-center group">
                      <div 
                        className="relative cursor-zoom-in overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-md w-full"
                        onClick={() => onZoom?.(url, imageLabels[i])}
                      >
                        <Image 
                          src={url} 
                          alt={imageLabels[i] || `Passage Illustration ${i + 1}`} 
                          className="w-full h-auto transition-transform duration-500 group-hover:scale-[1.02]" 
                          width={800}
                          height={600}
                          layout="responsive"
                        />
                        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="bg-white/90 dark:bg-slate-900/90 p-3 rounded-full shadow-lg transform scale-75 group-hover:scale-100 transition-transform duration-200">
                            <ZoomIn size={20} className="text-indigo-600 dark:text-indigo-400" />
                          </div>
                        </div>
                      </div>
                      {imageLabels[i] && (
                        <figcaption className="mt-2.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium italic">
                          {imageLabels[i]}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              )}

              {content && (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-8 shadow-xs">
                  <LaTeXRenderer 
                    content={content} 
                    className="text-base sm:text-lg leading-[1.85] text-slate-800 dark:text-slate-200 font-serif selection:bg-indigo-500/20"
                    onZoom={onZoom}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 sm:px-8 py-4 bg-white dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              You can reopen this reading passage anytime while answering.
            </p>
            <Button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20 h-11 px-8 text-sm tracking-wide"
            >
              Continue to Questions
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});

StudentReadingModal.displayName = "StudentReadingModal";
export default StudentReadingModal;
