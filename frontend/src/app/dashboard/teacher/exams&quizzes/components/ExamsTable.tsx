import { Eye, Edit, Trash2, ChevronDown, ChevronRight, FileText, Calendar, PlusCircle, BarChart3, Clock, User, Users, Layers } from 'lucide-react';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTopLoader } from 'nextjs-toploader';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/app/(auth)/login/services/auth-store';

export interface Exam {
  id: string;
  title?: string;
  status: string;
  mode?: string;
  createdAt?: string;
  totalMarks?: number;
  durationMinutes?: number;
  subject?: {
    name: string;
  };
  class?: {
    name: string;
  };
  exams?: any[];
  questions?: any[];
  subjectPapers?: any[];
  teacherId?: string;
}

interface ExamsTableProps {
  exams: Exam[];
  activeTab: 'all' | 'exams' | 'quizzes' | 'subject-papers' | 'ca' | 'assignment';
  viewMode?: 'list' | 'grid';
  currentPage?: number;
  itemsPerPage?: number;
  mySubjectIds?: string[];
  onDelete?: (exam: Exam) => void;
}

function getDateGroupLabel(dateVal?: string | Date | null): string {
  if (!dateVal) return 'Undated & Previous Records';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return 'Undated & Previous Records';

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const diffTime = today.getTime() - itemDate.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  }

  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function ExamsTable({ exams, activeTab, viewMode = 'list', currentPage = 1, itemsPerPage = 10, mySubjectIds = [], onDelete }: ExamsTableProps) {
  const router = useRouter();
  const topLoader = useTopLoader();
  const { user } = useAuthStore();
  const [expandedExamIds, setExpandedExamIds] = useState<Set<string>>(new Set());

  const startLoaderForHref = (href: string) => {
    if (typeof window === 'undefined') return;
    try {
      const target = new URL(href, window.location.origin);
      const current = new URL(window.location.href);
      if (target.pathname === current.pathname && target.search === current.search) return;
      topLoader.start();
    } catch {
      topLoader.start();
    }
  };

  const navigateWithLoader = (href: string) => {
    startLoaderForHref(href);
    router.push(href);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.stopPropagation();
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      startLoaderForHref(href);
    }
  };

  const dateGroups = React.useMemo(() => {
    const map = new Map<string, { exam: Exam; globalIndex: number }[]>();
    const order: string[] = [];

    exams.forEach((exam, index) => {
      const globalIndex = (currentPage - 1) * itemsPerPage + index + 1;
      const dateVal = exam.createdAt || (exam as any).updatedAt || (exam as any).startDate;
      const label = getDateGroupLabel(dateVal);
      if (!map.has(label)) {
        map.set(label, []);
        order.push(label);
      }
      map.get(label)!.push({ exam, globalIndex });
    });

    return order.map((label) => ({ label, items: map.get(label)! }));
  }, [exams, currentPage, itemsPerPage]);

  const getItemType = (exam: any): 'exams' | 'quizzes' | 'subject-papers' | 'ca' | 'assignment' => {
    if (exam._tabType) return exam._tabType;
    if (exam.type === 'assignment' || activeTab === 'assignment') return 'assignment';
    if (exam.type === 'subject_paper' || activeTab === 'subject-papers') return 'subject-papers';
    if (exam.category === 'QUIZ' || exam.type === 'quiz' || activeTab === 'quizzes') return 'quizzes';
    if (exam.category === 'CA' || exam.type === 'ca' || activeTab === 'ca') return 'ca';
    return 'exams';
  };

  const getRealAssessmentTitle = (exam: any) => {
    const rawTitle = exam.title?.trim();
    const subjectName = exam.subject?.name || (Array.isArray(exam.subjects) && exam.subjects[0]) || '';
    const firstPaper = exam.subjectExamPapers?.[0]?.subjectPaper || exam.subjectPapers?.[0];
    const paperTitle = firstPaper?.title?.trim();

    // If explicit custom title exists and is not a generic placeholder
    if (rawTitle && rawTitle !== 'Untitled Paper' && rawTitle !== 'Untitled Assessment') {
      return rawTitle;
    }
    // If it's a single paper with a distinct title
    if (paperTitle && paperTitle !== 'Untitled Subject Paper') {
      return subjectName && !paperTitle.toLowerCase().includes(subjectName.toLowerCase())
        ? `${subjectName} - ${paperTitle}`
        : paperTitle;
    }
    // Fall back to subject name or default
    if (subjectName) {
      const typeLabel = exam.category === 'QUIZ' ? 'Quiz' : exam.category === 'CA' ? 'Continuous Assessment' : exam.type === 'assignment' ? 'Assignment' : 'Assessment';
      return `${subjectName} ${typeLabel}`;
    }
    return rawTitle || 'Assessment';
  };

  const toggleExpand = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setExpandedExamIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getStatusStyles = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'PUBLISHED':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'APPROVED':
      case 'COMPLETED':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'DRAFT':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
    }
  };

  if (exams.length === 0) {
    const emptyLabel = activeTab === 'all' ? 'Assessment' : activeTab === 'subject-papers' ? 'Subject Paper' : activeTab.slice(0, -1);
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="p-6 rounded-full bg-slate-100 dark:bg-slate-800 mb-6 opacity-50">
          <FileText className="w-12 h-12 text-slate-400" />
        </div>
        <h3 className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">No {activeTab === 'all' ? 'Assessment' : activeTab.replace('-', ' ')} Records</h3>
        <p className="text-slate-500 dark:text-slate-400 mt-2 max-w-xs text-sm font-bold uppercase tracking-widest leading-relaxed">
          Start by creating your first {emptyLabel} or adjust filters to see more results.
        </p>
      </div>
    );
  }

  const getPreviewLink = (exam: any) => {
    const itemType = getItemType(exam);
    const realTitle = getRealAssessmentTitle(exam);
    const titleParam = encodeURIComponent(realTitle);
    const subjectParam = encodeURIComponent(exam.subject?.name || (exam.subjects && exam.subjects[0]) || '');
    if (itemType === 'assignment') return `/dashboard/teacher/assignments/${exam.id}?preview=true`;
    if (itemType === 'subject-papers') return `/dashboard/teacher/exams&quizzes/preview?id=${exam.id}&type=subject_paper&title=${titleParam}&subject=${subjectParam}`;
    return `/dashboard/teacher/exams&quizzes/preview?id=${exam.id}&type=${exam.type || (itemType === 'ca' ? 'ca' : itemType === 'quizzes' ? 'quiz' : 'exam')}&title=${titleParam}&subject=${subjectParam}`;
  };

  const getEditLink = (exam: any) => {
    const itemType = getItemType(exam);
    if (itemType === 'subject-papers') return `/dashboard/teacher/exams&quizzes/papers/${exam.id}`;
    if (itemType === 'assignment') return `/dashboard/teacher/assignments/${exam.id}?edit=true`;

    const papers: any[] = (exam as any).subjectExamPapers || [];
    const examId = exam.id;

    // Single-paper exam: go directly to the paper page, pass examId so
    // the settings modal targets the exam-level settings (not just paper).
    if (papers.length === 1) {
      const paperId = papers[0].id || papers[0].subjectPaper?.id;
      if (paperId) return `/dashboard/teacher/exams&quizzes/papers/${paperId}?examId=${examId}`;
    }

    // Multi-paper exam: go to the first paper page; settings will be paper-scoped.
    if (papers.length > 1) {
      const paperId = papers[0].id || papers[0].subjectPaper?.id;
      if (paperId) return `/dashboard/teacher/exams&quizzes/papers/${paperId}?examId=${examId}&multi=true`;
    }

    // 0 papers — nowhere to navigate to a paper yet; fall back to exam overview
    return `/dashboard/teacher/exams&quizzes?nopapers=${examId}`;
  };

  const getExamDestinationLink = (exam: any) => {
    // Card click uses the same logic as the edit button — always land on the paper page.
    return getEditLink(exam);
  };

  if (viewMode === 'grid') {
    return (
      <div className="space-y-8 pt-2">
        {dateGroups.map((section) => (
          <div key={section.label} className="space-y-4">
            {/* Section Header */}
            <div className="flex items-center gap-2.5 px-1 py-1">
              <div className="size-2 rounded-full bg-emerald-500" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {section.label}
              </h4>
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
                {section.items.length} {section.items.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {/* Grid Container */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {section.items.map(({ exam, globalIndex }, idx) => {
                const numStr = String(globalIndex).padStart(2, '0');
                const itemType = getItemType(exam);
                const isSubjectPaper = itemType === 'subject-papers';
                const isAssignment = itemType === 'assignment';
                let isMyItem = false;
                if (isSubjectPaper) {
                  isMyItem = (exam as any).assignedTeachers?.some((t: any) => t.id === user?.id) || exam.teacherId === user?.id;
                } else if (isAssignment) {
                  isMyItem = exam.teacherId === user?.id || mySubjectIds.includes((exam as any).subjectId || (exam.subject as any)?.id);
                } else {
                  isMyItem = exam.teacherId === user?.id;
                }
                // For assignments, only the owner or subject teacher can edit/delete
                const canEdit = !isAssignment || isMyItem;
                const realTitle = getRealAssessmentTitle(exam);

                return (
                  <motion.div
                    key={exam.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => navigateWithLoader(getExamDestinationLink(exam))}
                    className={`group relative rounded-2xl sm:rounded-3xl p-4 sm:p-5 border shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col cursor-pointer ${isMyItem ? 'bg-emerald-500/5 border-emerald-500/30 dark:border-emerald-500/20' : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40'} hover:border-emerald-500/50`}
                  >
                    {/* Header inside Card */}
                    <div className="flex items-start justify-between gap-4">
                      <div className={`p-3 rounded-[1.2rem] ${exam.mode === 'SINGLE_SUBJECT' ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400' : 'bg-primary/5 text-primary'} group-hover:scale-110 transition-transform duration-500`}>
                        <FileText size={20} strokeWidth={2.5} />
                      </div>

                      {/* Numbering and Status */}
                      <div className="flex items-center gap-2">
                        <span className="min-w-[32px] h-6 px-1.5 inline-flex items-center justify-center rounded-lg font-mono text-[11px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shadow-xs">
                          #{numStr}
                        </span>
                        <span className={`px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.1em] rounded-lg border ${getStatusStyles(exam.status)}`}>
                          {exam.status}
                        </span>
                        {isMyItem && (
                          <span className="flex items-center gap-1 px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.1em] rounded-lg border border-primary/20 bg-primary/10 text-primary">
                            <User size={8} /> Mine
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title & Subjects */}
                    <div className="mt-4 flex-1">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-3 line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                        {realTitle}
                      </h4>

                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg shrink-0">
                          <BarChart3 size={10} />
                          {isSubjectPaper
                            ? (exam.subject?.name || 'No Subject')
                            : (
                              exam.class?.name
                                ? `${exam.class.name}${exam.subject?.name ? ` • ${exam.subject.name}` : ''}`
                                : (exam.subject?.name || 'All Classes')
                            )}
                        </div>
                        {isSubjectPaper && (exam.exams?.length || 0) > 0 && (
                          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-primary/70 bg-primary/5 px-2 py-0.5 rounded-md">
                            <PlusCircle size={9} />
                            Linked: {exam.exams?.length}
                          </div>
                        )}
                        {(!isSubjectPaper && (exam as any).subjectExamPapers && (exam as any).subjectExamPapers.length > 0) && (
                          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                            <Layers size={10} />
                            {(exam as any).subjectExamPapers.length} Papers Assigned
                          </div>
                        )}
                      </div>

                      {isSubjectPaper && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[9px] text-slate-500 dark:text-slate-400">
                          <Users size={10} className="shrink-0" />
                          {(() => {
                            const all: any[] = (exam as any).assignedTeachers || [];
                            return all.length > 0 ? all.map((t: any) => (
                              <span key={t.id} className={`px-1.5 py-0.5 rounded border font-medium ${t.isCreator ? 'bg-primary/5 text-primary border-primary/20' : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700'}`}>
                                {t.name?.split(' ')[0] || 'Unknown'}{t.isCreator ? ' (Creator)' : ''}
                              </span>
                            )) : <span className="text-slate-400">No teachers</span>;
                          })()}
                        </div>
                      )}
                      {isAssignment && (exam as any).creator && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[9px] text-slate-500 dark:text-slate-400">
                          <User size={10} className="shrink-0" />
                          <span className="px-1.5 py-0.5 rounded border font-medium bg-primary/5 text-primary border-primary/20">
                            {(exam as any).creator.name?.split(' ')[0] || 'Unknown'} (Creator)
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Metrics Divider */}
                    <div className="my-4 border-t border-slate-100 dark:border-slate-800/50 pt-4 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <span className="block text-xs font-black text-slate-900 dark:text-slate-100">
                          {(() => {
                            return exam.totalMarks || ((exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.totalMarks || 0), 0)) || 0;
                          })()}
                        </span>
                        <span className="text-[8px] font-black uppercase tracking-tighter text-slate-400">Total Marks</span>
                      </div>
                      <div>
                        <span className="block text-xs font-black text-slate-900 dark:text-slate-100">
                          {(() => {
                            if (isSubjectPaper || isAssignment) {
                              return (exam as any).questionsCount || (exam as any)._count?.questions || exam.questions?.length || 0;
                            }
                            if (itemType === 'ca' || itemType === 'quizzes') {
                              return (exam as any).totalQuestions || exam.questions?.length || (exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.questionsCount || p.questions?.length || 0), 0) || 0;
                            }
                            return (exam as any).subjectExamPapers?.length || 0;
                          })()}
                        </span>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                          {(isSubjectPaper || itemType === 'ca' || itemType === 'quizzes' || isAssignment) ? 'Questions' : 'Papers'}
                        </span>
                        {isMyItem && (
                          <span className="flex items-center gap-1 text-[8px] uppercase font-black tracking-widest text-primary bg-primary/10 px-1.5 py-0.5 rounded ml-2">
                            <User size={8} /> Mine
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-0.5 text-xs font-black text-slate-900 dark:text-slate-100">
                          <Clock size={10} className="text-slate-400" />
                          {(() => {
                            const dur = exam.durationMinutes || ((exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.durationMinutes || 0), 0)) || 0;
                            return dur > 0 ? `${dur} min` : 'N/A';
                          })()}
                        </div>
                        <span className="text-[8px] font-black uppercase tracking-tighter text-slate-400">Duration</span>
                      </div>
                    </div>

                    {/* Actions & Created Date */}
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100/50 dark:border-slate-800/30">
                      <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
                        <Calendar size={10} />
                        {new Date(exam.createdAt || '').toLocaleDateString()}
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {/* Edit button for subject papers */}
                        {isSubjectPaper && isMyItem && (
                          <Link
                            href={`/dashboard/teacher/exams&quizzes/papers/${exam.id}`}
                            onClick={(e) => handleLinkClick(e, `/dashboard/teacher/exams&quizzes/papers/${exam.id}`)}
                          >
                            <button className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Paper">
                              <Edit size={14} strokeWidth={2.5} />
                            </button>
                          </Link>
                        )}
                        {/* Edit button for exams, quizzes, CA */}
                        {!isSubjectPaper && !isAssignment && isMyItem && (
                          <Link
                            href={getEditLink(exam)}
                            onClick={(e) => handleLinkClick(e, getEditLink(exam))}
                          >
                            <button className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Assessment">
                              <Edit size={14} strokeWidth={2.5} />
                            </button>
                          </Link>
                        )}
                        {/* Edit button for assignments where teacher is assigned/creator */}
                        {isAssignment && isMyItem && (
                          <Link
                            href={`/dashboard/teacher/assignments/${exam.id}?edit=true`}
                            onClick={(e) => handleLinkClick(e, `/dashboard/teacher/assignments/${exam.id}?edit=true`)}
                          >
                            <button className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Assignment">
                              <Edit size={14} strokeWidth={2.5} />
                            </button>
                          </Link>
                        )}
                        {/* Preview always visible */}
                        <Link
                          href={getPreviewLink(exam)}
                          onClick={(e) => handleLinkClick(e, getPreviewLink(exam))}
                        >
                          <button className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-primary hover:bg-primary/10 transition-all active:scale-90" title="Preview">
                            <Eye size={14} strokeWidth={2.5} />
                          </button>
                        </Link>
                        {/* Delete button — only for items the teacher owns */}
                        {isMyItem && onDelete && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(exam);
                            }}
                            className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-90"
                            title="Delete"
                          >
                            <Trash2 size={14} strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Table Headers (Visual Only) */}
      <div className="hidden lg:flex items-center justify-between px-10 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
        <div className="flex-1 pl-12"># &nbsp;&nbsp;&nbsp; {activeTab === 'subject-papers' ? 'Paper Details' : 'Assessment Details'}</div>
        <div className="flex items-center gap-20 px-10">
          <div className="w-20 text-center">Metrics</div>
          <div className="w-24 text-center">Status</div>
          <div className="w-32 text-right">Actions</div>
        </div>
      </div>

      <div className="space-y-8 pt-2">
        {dateGroups.map((section) => (
          <div key={section.label} className="space-y-4">
            {/* Section Header */}
            <div className="flex items-center gap-2.5 px-1 py-1">
              <div className="size-2 rounded-full bg-emerald-500" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {section.label}
              </h4>
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
                {section.items.length} {section.items.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {/* List of items in this date group */}
            <div className="space-y-4">
              {section.items.map(({ exam, globalIndex }, idx) => {
                const numStr = String(globalIndex).padStart(2, '0');
                const itemType = getItemType(exam);
                const isSubjectPaper = itemType === 'subject-papers';
                const isAssignment = itemType === 'assignment';
                const realTitle = getRealAssessmentTitle(exam);

                let isMyItem = false;
                if (isSubjectPaper) {
                  isMyItem = (exam as any).assignedTeachers?.some((t: any) => t.id === user?.id) || exam.teacherId === user?.id;
                } else if (isAssignment) {
                  isMyItem = exam.teacherId === user?.id || mySubjectIds.includes((exam as any).subjectId || (exam.subject as any)?.id);
                } else {
                  isMyItem = exam.teacherId === user?.id;
                }

                return (
                  <motion.div
                    key={exam.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`group flex flex-col items-stretch cursor-pointer gap-4 p-3.5 sm:p-4 md:p-5 rounded-xl sm:rounded-2xl border ${isMyItem ? 'bg-emerald-500/5 border-emerald-500/30 dark:border-emerald-500/20' : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40'} hover:border-emerald-500/50 transition-all duration-300 shadow-sm hover:shadow-md`}
                    onClick={() => navigateWithLoader(getExamDestinationLink(exam))}
                  >
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 w-full">
                      {/* Title & Context */}
                      <div className="flex items-start sm:items-center gap-3 sm:gap-6 flex-1 min-w-0 w-full lg:w-auto">
                        {/* Numbering */}
                        <div className="shrink-0 flex items-center justify-center pt-1 sm:pt-0">
                          <span className="min-w-[36px] h-7 px-2 inline-flex items-center justify-center rounded-lg font-mono text-[11px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shadow-xs">
                            #{numStr}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          {(!isSubjectPaper && (exam as any).subjectExamPapers && (exam as any).subjectExamPapers.length > 0) ? (
                            <button
                              onClick={(e) => toggleExpand(e, exam.id)}
                              className={`p-1.5 rounded-lg border transition-all flex items-center justify-center cursor-pointer ${expandedExamIds.has(exam.id)
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shadow-xs'
                                  : 'bg-white/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40 hover:bg-emerald-500/10 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-300 shadow-2xs'
                                }`}
                              title={expandedExamIds.has(exam.id) ? "Collapse assigned subject papers" : "Click dropdown to see assigned subject papers"}
                            >
                              {expandedExamIds.has(exam.id) ? (
                                <ChevronDown size={18} className="text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                              ) : (
                                <ChevronRight size={18} className="stroke-[2.5]" />
                              )}
                            </button>
                          ) : (
                            <div className="w-8" /> // spacer
                          )}
                          <div className={`p-3 rounded-[1.2rem] ${exam.mode === 'SINGLE_SUBJECT' ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'} group-hover:scale-110 transition-transform duration-500 shrink-0`}>
                            <FileText size={20} strokeWidth={2.5} />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-base font-black text-slate-900 dark:text-slate-100 truncate group-hover:text-primary transition-colors">
                            {realTitle}
                          </h4>
                          <div className="flex flex-wrap items-center gap-3 mt-1.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                              <BarChart3 size={10} />
                              {isSubjectPaper
                                ? (exam.subject?.name || 'No Subject')
                                : (
                                  exam.class?.name
                                    ? `${exam.class.name}${exam.subject?.name ? ` • ${exam.subject.name}` : ''}`
                                    : (exam.subject?.name || 'All Classes')
                                )}
                            </div>
                            {isSubjectPaper && (exam.exams?.length || 0) > 0 && (
                              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-primary/70 bg-primary/5 px-2 py-1 rounded-lg">
                                <PlusCircle size={10} />
                                Linked to {exam.exams?.length} Exam{(exam.exams?.length || 0) > 1 ? 's' : ''}
                              </div>
                            )}
                            <span className="text-slate-300 dark:text-slate-700 mx-1">•</span>
                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                              <Calendar size={12} />
                              {new Date(exam.createdAt || '').toLocaleDateString()}
                            </div>
                            {isSubjectPaper && (
                              <>
                                <span className="text-slate-300 dark:text-slate-700 mx-1">•</span>
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                  <Users size={12} className="shrink-0" />
                                  {(() => {
                                    const all: any[] = (exam as any).assignedTeachers || [];
                                    return all.length > 0 ? all.map((t: any) => (
                                      <span key={t.id} className={`px-2 py-0.5 rounded-md border font-medium ${t.isCreator ? 'bg-primary/5 text-primary border-primary/20 font-bold' : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700'}`}>
                                        {t.name || 'Unknown'}{t.isCreator ? ' (Creator)' : ''}
                                      </span>
                                    )) : <span className="text-slate-400">No teachers assigned</span>;
                                  })()}
                                </div>
                              </>
                            )}
                            {isAssignment && (exam as any).creator && (
                              <>
                                <span className="text-slate-300 dark:text-slate-700 mx-1">•</span>
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                  <User size={12} className="shrink-0" />
                                  <span className="px-2 py-0.5 rounded-md border font-medium bg-primary/5 text-primary border-primary/20">
                                    {(exam as any).creator.name || 'Unknown'} (Creator)
                                  </span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Metrics */}
                      <div className="flex flex-wrap items-center justify-between sm:justify-start gap-4 sm:gap-8 px-2 sm:px-6 py-2.5 sm:py-0 border-y sm:border-y-0 sm:border-x border-slate-100 dark:border-slate-800/50 w-full lg:w-auto">
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                            {(() => {
                              return exam.totalMarks || ((exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.totalMarks || 0), 0)) || 0;
                            })()}
                          </span>
                          <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Total Marks</span>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                            {(() => {
                              if (isSubjectPaper || isAssignment) {
                                return (exam as any).questionsCount || (exam as any)._count?.questions || exam.questions?.length || 0;
                              }
                              if (itemType === 'ca' || itemType === 'quizzes') {
                                return (exam as any).totalQuestions || exam.questions?.length || (exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.questionsCount || p.questions?.length || 0), 0) || 0;
                              }
                              return (exam as any).subjectExamPapers?.length || 0;
                            })()}
                          </span>
                          <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">
                            {(isSubjectPaper || itemType === 'ca' || itemType === 'quizzes' || isAssignment) ? 'Questions' : 'Papers'}
                          </span>
                        </div>
                        <div className="flex flex-col items-center">
                          <div className="flex items-center gap-1 text-sm font-black text-slate-900 dark:text-slate-100">
                            <Clock size={12} className="text-slate-400" />
                            {(() => {
                              const dur = exam.durationMinutes || ((exam as any).subjectExamPapers?.reduce((acc: number, p: any) => acc + (p.durationMinutes || 0), 0)) || 0;
                              return dur > 0 ? `${dur} min` : 'N/A';
                            })()}
                          </div>
                          <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Duration</span>
                        </div>
                      </div>

                      {/* Status & Actions */}
                      <div className="flex items-center justify-between lg:justify-end gap-3 sm:gap-6 w-full lg:w-auto">
                        <div className="flex flex-col items-end gap-1.5">
                          <span className={`px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.1em] rounded-xl border ${getStatusStyles(exam.status)}`}>
                            {exam.status}
                          </span>
                          {isMyItem && (
                            <span className="flex items-center justify-center gap-1 w-full px-2 py-1 text-[8px] font-black uppercase tracking-[0.1em] rounded-lg border border-primary/20 bg-primary/10 text-primary">
                              <User size={8} /> Mine
                            </span>
                          )}
                          {!isMyItem && isAssignment && (
                            <span className="flex items-center justify-center gap-1 w-full px-2 py-1 text-[8px] font-black uppercase tracking-[0.1em] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400">
                              View Only
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {/* Edit button for subject papers where teacher is assigned */}
                          {isSubjectPaper && isMyItem && (
                            <Link
                              href={`/dashboard/teacher/exams&quizzes/papers/${exam.id}`}
                              onClick={(e) => handleLinkClick(e, `/dashboard/teacher/exams&quizzes/papers/${exam.id}`)}
                            >
                              <button className="p-2.5 rounded-xl cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Paper">
                                <Edit size={16} strokeWidth={2.5} />
                              </button>
                            </Link>
                          )}
                          {/* Edit button for exams, quizzes, CA */}
                          {!isSubjectPaper && !isAssignment && isMyItem && (
                            <Link
                              href={getEditLink(exam)}
                              onClick={(e) => handleLinkClick(e, getEditLink(exam))}
                            >
                              <button className="p-2.5 rounded-xl cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Assessment">
                                <Edit size={16} strokeWidth={2.5} />
                              </button>
                            </Link>
                          )}
                          {/* Edit button for assignments where teacher is assigned/creator */}
                          {isAssignment && isMyItem && (
                            <Link
                              href={`/dashboard/teacher/assignments/${exam.id}?edit=true`}
                              onClick={(e) => handleLinkClick(e, `/dashboard/teacher/assignments/${exam.id}?edit=true`)}
                            >
                              <button className="p-2.5 rounded-xl cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-all active:scale-90" title="Edit Assignment">
                                <Edit size={16} strokeWidth={2.5} />
                              </button>
                            </Link>
                          )}
                          {/* Preview always visible */}
                          <Link
                            href={getPreviewLink(exam)}
                            onClick={(e) => handleLinkClick(e, getPreviewLink(exam))}
                          >
                            <button className="p-2.5 rounded-xl cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-primary hover:bg-primary/10 transition-all active:scale-90" title="Preview">
                              <Eye size={16} strokeWidth={2.5} />
                            </button>
                          </Link>
                          {/* Delete button — only for items the teacher owns */}
                          {isMyItem && onDelete && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDelete(exam);
                              }}
                              className="p-2.5 rounded-xl cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-90"
                              title="Delete"
                            >
                              <Trash2 size={16} strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Expanded Papers Section */}
                    {expandedExamIds.has(exam.id) && (exam as any).subjectExamPapers && (exam as any).subjectExamPapers.length > 0 && (
                      <div
                        className="mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-700/50 animate-in slide-in-from-top-2 fade-in duration-200"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between mb-3 px-2 sm:px-4">
                          <h4 className="text-xs font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Layers size={14} /> Assigned Subject Papers ({(exam as any).subjectExamPapers.length})
                          </h4>
                          <span className="text-[10px] text-slate-400">Click any paper to manage</span>
                        </div>
                        <div className="grid gap-3">
                          {(exam as any).subjectExamPapers.map((paper: any, pIdx: number) => {
                            const paperNumStr = String(pIdx + 1).padStart(2, '0');
                            // Use pre-built assignedTeachers from backend (deduplicated from TeacherSubject + Subject.teacherId + SubjectExamPaper.teacherId)
                            const allTeachers: any[] = paper.assignedTeachers?.length > 0 ? paper.assignedTeachers : ((exam as any).assignedTeachers ?? []);
                            const isMine = allTeachers.some((t: any) => t.id === user?.id) || paper.teacherId === user?.id || exam.teacherId === user?.id;

                            return (
                              <div
                                key={paper.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigateWithLoader(`/dashboard/teacher/exams&quizzes/papers/${paper.id}`);
                                }}
                                className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl p-3 shadow-xs bg-white/70 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 gap-3 group/paper hover:border-emerald-500/40 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 cursor-pointer transition-all"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="min-w-[28px] h-6 px-1.5 inline-flex items-center justify-center rounded-md font-mono text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                    #{paperNumStr}
                                  </span>
                                  <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-emerald-100 dark:bg-emerald-900/40 shrink-0">
                                    <FileText className="text-emerald-600 dark:text-emerald-400" size={16} />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-bold text-slate-900 dark:text-white group-hover/paper:text-emerald-600 dark:group-hover/paper:text-emerald-400 transition-colors">
                                        {(() => {
                                          const subjectName = paper.subject?.name || exam.subject?.name;
                                          return subjectName && subjectName !== paper.title
                                            ? `${subjectName} : ${paper.title}`
                                            : paper.title || 'Untitled Paper';
                                        })()}
                                      </p>
                                      {isMine && (
                                        <span className="flex items-center justify-center gap-1 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-[0.1em] rounded-md border border-primary/20 bg-primary/10 text-primary shrink-0">
                                          <User size={8} /> Mine
                                        </span>
                                      )}
                                    </div>
                                    {allTeachers.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                        <Users size={10} className="shrink-0" />
                                        <span className="shrink-0">Teachers:</span>
                                        {allTeachers.slice(0, 5).map((t: any) => (
                                          <span key={t.id} className="bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-md font-medium">
                                            {t.name || 'Unknown'}
                                          </span>
                                        ))}
                                        {allTeachers.length > 5 && (
                                          <span className="bg-slate-200 dark:bg-slate-700/80 px-2 py-0.5 rounded-md font-medium">
                                            +{allTeachers.length - 5} more
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                                  <div className="flex flex-col items-center">
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{paper.questionsCount || paper.questions?.length || 0}</p>
                                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Questions</p>
                                  </div>
                                  <div className="flex flex-col items-center">
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{paper.totalMarks || 0}</p>
                                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Marks</p>
                                  </div>
                                  {isMine && (
                                    <Link
                                      href={`/dashboard/teacher/exams&quizzes/papers/${paper.id}`}
                                      onClick={(e) => handleLinkClick(e, `/dashboard/teacher/exams&quizzes/papers/${paper.id}`)}
                                    >
                                      <button className="p-2 rounded-lg cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-primary hover:bg-primary/10 transition-all active:scale-90" title="Edit Paper">
                                        <Edit size={14} strokeWidth={2.5} />
                                      </button>
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
