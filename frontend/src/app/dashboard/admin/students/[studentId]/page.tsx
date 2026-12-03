"use client"

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { studentService } from '@/lib/api/services/studentService'
import { gradeService } from '@/lib/api/services/gradeService'
import { useAuthStore } from '@/app/(auth)/login/services/auth-store'
import { useSchoolSettings } from '@/lib/api/hooks/useSchool'
import {
    Loader2, ArrowLeft, Edit2, Mail, Phone, MapPin,
    BookOpen, GraduationCap, Users, Briefcase, Star,
    ShieldCheck, Clock, ChevronRight, ChevronLeft, Award, UserCheck,
    Building2, Calendar, Hash, User, Activity, TrendingUp,
    Target, BarChart3, PieChart, ShieldAlert, Heart, ThumbsUp, Smile,
    Trash2, Plus, UserMinus, Info, RotateCcw
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
    Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
    ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
    CartesianGrid, Tooltip, BarChart, Bar, Cell, LineChart, Line, Legend
} from 'recharts'
import { format, addWeeks, startOfWeek, endOfWeek, addDays } from 'date-fns'
import { TranscriptModal } from './components/TranscriptModal'
import { HistoryDetailsModal } from '../components/HistoryDetailsModal'
import { ExitStudentModal } from '../components/ExitStudentModal'
import { GraduateStudentModal } from '../components/GraduateStudentModal'
import { UngraduateStudentModal } from '../components/UngraduateStudentModal'
import { StudentHistoryTimeline } from '../components/StudentHistoryTimeline'
import StudentHistoryView from './components/history/StudentHistoryView'
import AttendanceCalendar from './components/attendance/AttendanceCalendar'
import StudentFinalResultsTab from '../components/StudentFinalResultsTab'
import { PromoteStudentModal } from './components/PromoteStudentModal'
import StudentSchoolHistoryTab from './components/schools/StudentSchoolHistoryTab'
import { toast } from 'react-toastify'
import {
    useStudentBehaviourProfile,
    useUpdateStudentBehaviourProfile,
    useTermlyEvaluation,
    useUpsertTermlyEvaluation
} from '@/lib/api/hooks/useStudent'
import { useSessions } from '@/lib/api/hooks/useSessions'
import {
    useClassBehaviourAlerts,
    useCreateBehaviourAlert,
    useUpdateBehaviourAlert,
    useDeleteBehaviourAlert
} from '@/lib/api/hooks/useClasses'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog"
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const STRENGTH_ICONS: Record<string, React.ElementType> = {
    Star: Star,
    Award: Award,
    Heart: Heart,
    ShieldCheck: ShieldCheck,
    Users: Users,
    ThumbsUp: ThumbsUp,
    Smile: Smile,
    Activity: Activity
}

// ─── Helper Components ───────────────────────────────────────────────────────

function InfoRow({ label, value, icon: Icon, themeColor }: { label: string; value: string; icon: React.ElementType; themeColor: string }) {
    return (
        <div className="flex items-start gap-4">
            <div className="size-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: `${themeColor}12`, color: themeColor }}>
                <Icon size={18} strokeWidth={2.5} />
            </div>
            <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="text-[15px] font-semibold text-slate-900 dark:text-white break-words">{value || '—'}</p>
            </div>
        </div>
    )
}

const TrendChartTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        const dataPoint = payload[0].payload;
        const color = payload[0].color || payload[0].stroke || '#2563eb';
        const displayLabel = typeof label === 'string' ? label.split('|')[0] : label;
        return (
            <div className="bg-white dark:bg-slate-800 p-3 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 dark:border-slate-700 space-y-1.5 z-50">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{displayLabel}</p>
                <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                    {dataPoint.subject || 'Assessment'}: <span style={{ color }}>{dataPoint.score}%</span>
                </p>
            </div>
        );
    }
    return null;
};

function TrendChart({ title, description, data, themeColor }: { title: string, description: string, data: any[], themeColor: string }) {
    const avg = data?.length > 0 ? Math.round(data.reduce((acc, curr) => acc + curr.score, 0) / data.length) : 0;

    let insight = '';
    let colorClass = 'text-slate-600 bg-slate-100 dark:bg-white/5 dark:text-slate-300';
    if (data?.length > 0) {
        if (avg >= 80) {
            insight = 'Excellent performance with high consistency.';
            colorClass = 'text-emerald-700 bg-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-400';
        } else if (avg >= 60) {
            insight = 'Solid performance, maintaining a steady average.';
            colorClass = 'text-blue-700 bg-blue-100 dark:bg-blue-500/20 dark:text-blue-400';
        } else if (avg >= 40) {
            insight = 'Average performance, showing room for improvement.';
            colorClass = 'text-amber-700 bg-amber-100 dark:bg-amber-500/20 dark:text-amber-400';
        } else {
            insight = 'Needs attention. Performance is currently below expectations.';
            colorClass = 'text-red-700 bg-red-100 dark:bg-red-500/20 dark:text-red-400';
        }
    }

    if (!data || data.length === 0) {
        return (
            <SectionCard title={title} info={description}>
                <div className="py-12 text-center space-y-3">
                    <Activity size={32} className="text-slate-200 dark:text-slate-700 mx-auto" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">No data available yet</p>
                </div>
            </SectionCard>
        );
    }

    return (
        <SectionCard title={title} info={description}>
            <div className="space-y-2 mb-6">
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md transition-colors", colorClass)}>
                        Avg: {avg}%
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">{insight}</span>
                </div>
            </div>
            <div className="h-48 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id={`color-${title.replace(/\s+/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={themeColor} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={themeColor} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <XAxis
                            dataKey="uniqueLabel"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            tickFormatter={(val) => typeof val === 'string' ? val.split('|')[0] : val}
                            dy={10}
                        />
                        <YAxis
                            hide={true}
                            domain={[0, 100]}
                        />
                        <Tooltip content={<TrendChartTooltip />} />
                        <Area
                            type="monotone"
                            dataKey="score"
                            stroke={themeColor}
                            strokeWidth={3}
                            fillOpacity={1}
                            fill={`url(#color-${title.replace(/\s+/g, '-')})`}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </SectionCard>
    );
}

const OverallPerformanceTooltip = ({ active, payload, label }: any) => {
    const [activeIndex, setActiveIndex] = React.useState(0);
    const [isPaused, setIsPaused] = React.useState(false);

    React.useEffect(() => {
        // Reset index when hovering a new date
        setActiveIndex(0);
    }, [label]);

    const lengthRef = React.useRef(0);

    React.useEffect(() => {
        if (active && payload && payload.length) {
            const dataPoint = payload[0].payload;
            const validPayloads = payload.filter((entry: any) =>
                dataPoint.realValues && dataPoint.realValues[entry.dataKey] !== undefined
            );
            lengthRef.current = validPayloads.length;
        }
    }, [active, payload]);

    React.useEffect(() => {
        if (!active || isPaused || lengthRef.current <= 1) return;

        const timer = setInterval(() => {
            setActiveIndex((prev) => (prev < lengthRef.current - 1 ? prev + 1 : 0));
        }, 2500);

        return () => clearInterval(timer);
    }, [active, isPaused, label]);

    if (active && payload && payload.length) {
        const dataPoint = payload[0].payload;

        const validPayloads = payload.filter((entry: any) =>
            dataPoint.realValues && dataPoint.realValues[entry.dataKey] !== undefined
        );

        if (validPayloads.length === 0) return null;

        const safeIndex = Math.min(Math.max(activeIndex, 0), validPayloads.length - 1);
        const activeEntry = validPayloads[safeIndex];
        const realData = dataPoint.realValues[activeEntry.dataKey];

        const handlePrev = (e: React.MouseEvent) => {
            e.stopPropagation();
            setActiveIndex((prev) => (prev > 0 ? prev - 1 : validPayloads.length - 1));
        };

        const handleNext = (e: React.MouseEvent) => {
            e.stopPropagation();
            setActiveIndex((prev) => (prev < validPayloads.length - 1 ? prev + 1 : 0));
        };

        return (
            <div
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-[0_20px_40px_rgb(0,0,0,0.15)] border border-slate-100 dark:border-slate-700 z-50 min-w-[240px] pointer-events-auto"
                onWheel={(e) => e.stopPropagation()}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
            >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3 mb-3">
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{label}</p>

                    {validPayloads.length > 1 && (
                        <div className="flex items-center gap-1">
                            <button
                                onClick={handlePrev}
                                className="size-6 rounded-md bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-500 transition-colors"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="text-[9px] font-bold text-slate-400 w-8 text-center">
                                {safeIndex + 1} / {validPayloads.length}
                            </span>
                            <button
                                onClick={handleNext}
                                className="size-6 rounded-md bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-500 transition-colors"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    <p className="text-[13px] font-black tracking-tight" style={{ color: activeEntry.color }}>
                        {activeEntry.name}: {realData.avg}%
                    </p>
                    <div className="pl-3 border-l-2 border-slate-100 dark:border-slate-700 ml-1 mt-2">
                        {realData.subjects.length > 0 ? (
                            <div className="max-h-[140px] overflow-y-auto custom-scrollbar pr-2 space-y-1.5">
                                {realData.subjects.map((sub: any, i: number) => (
                                    <p key={i} className="text-[11px] font-medium text-slate-600 dark:text-slate-300 flex justify-between gap-4">
                                        <span className="truncate">{sub.subject}</span>
                                        <span className="font-bold shrink-0">{sub.score}%</span>
                                    </p>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[10px] font-medium text-slate-400 italic">No breakdown available.</p>
                        )}
                    </div>
                </div>
            </div>
        );
    }
    return null;
};

function OverallPerformanceChart({ data }: { data: any[] }) {
    if (!data || data.length === 0) {
        return (
            <div className="py-12 text-center space-y-3">
                <Activity size={32} className="text-slate-200 dark:text-slate-700 mx-auto" />
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">No data available yet</p>
            </div>
        );
    }

    return (
        <div className="h-80 w-full mt-6">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        dy={10}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        domain={[0, 100]}
                    />
                    <Tooltip
                        content={<OverallPerformanceTooltip />}
                        cursor={{ stroke: '#e2e8f0', strokeWidth: 2, strokeDasharray: '3 3' }}
                        wrapperStyle={{ pointerEvents: 'auto' }}
                    />
                    <Legend wrapperStyle={{ paddingTop: '10px' }} iconType="circle" />
                    <Line type="monotone" connectNulls dataKey="assignment" name="Assignment" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" connectNulls dataKey="quiz" name="Quiz/Test" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" connectNulls dataKey="ca" name="Continuous Assessment" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" connectNulls dataKey="exam" name="Examination" stroke="#10b981" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

function SectionCard({ title, children, className = '', headerAction, info }: { title: string; children: React.ReactNode; className?: string; headerAction?: React.ReactNode; info?: string }) {
    return (
        <div className={cn("bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 rounded-2xl shadow-sm overflow-hidden", className)}>
            <div className="p-5 md:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/50 pb-4">
                    <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
                        {info && (
                            <UITooltip>
                                <TooltipTrigger asChild>
                                    <div className="text-slate-400 hover:text-primary transition-colors cursor-help p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                                        <Info size={16} />
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs text-xs font-medium">
                                    <p>{info}</p>
                                </TooltipContent>
                            </UITooltip>
                        )}
                    </div>
                    {headerAction && <div className="w-full sm:w-auto">{headerAction}</div>}
                </div>
                {children}
            </div>
        </div>
    )
}

function StatBadge({ label, value, icon: Icon, themeColor, trend, info }: { label: string; value: string | number; icon: React.ElementType; themeColor: string; trend?: string; info?: string }) {
    return (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 shadow-sm space-y-4 flex flex-col justify-between group">
            <div className="flex items-start justify-between">
                <div className="size-12 rounded-[14px] flex items-center justify-center" style={{ backgroundColor: `${themeColor}12`, color: themeColor }}>
                    <Icon size={22} strokeWidth={2.5} />
                </div>
                <div className="flex items-center gap-2">
                    {trend && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                            {trend}
                        </span>
                    )}
                    {info && (
                        <UITooltip>
                            <TooltipTrigger asChild>
                                <div className="text-slate-300 dark:text-slate-600 hover:text-primary dark:hover:text-primary transition-colors cursor-help opacity-0 group-hover:opacity-100">
                                    <Info size={16} />
                                </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-xs font-medium">
                                <p>{info}</p>
                            </TooltipContent>
                        </UITooltip>
                    )}
                </div>
            </div>
            <div>
                <p className="text-[12px] font-medium text-slate-500 mb-1">{label}</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">{value}</p>
            </div>
        </div>
    )
}

function WeekControls({ currentDate, onPrev, onNext, themeColor }: { currentDate: Date, onPrev: () => void, onNext: () => void, themeColor: string }) {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 })
    const label = `${format(weekStart, 'MMM dd')} - ${format(weekEnd, 'MMM dd, yyyy')}`

    return (
        <div className="flex items-center gap-4 bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 rounded-2xl p-1.5 shadow-sm">
            <button
                onClick={onPrev}
                className="size-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-primary hover:bg-white dark:hover:bg-slate-800 transition-all shadow-sm active:scale-90"
            >
                <ChevronLeft size={20} />
            </button>
            <div className="px-4 text-center">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">Academic Week</p>
                <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{label}</p>
            </div>
            <button
                onClick={onNext}
                className="size-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-primary hover:bg-white dark:hover:bg-slate-800 transition-all shadow-sm active:scale-90"
            >
                <ChevronRight size={20} />
            </button>
        </div>
    )
}

function ScheduleGrid({ type, themeColor, onCellClick, currentDate }: {
    type: 'attendance' | 'timetable',
    themeColor: string,
    onCellClick: (day: string, hour: string) => void,
    currentDate: Date
}) {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day, i) => ({
        full: day,
        short: day.slice(0, 3),
        date: format(addDays(weekStart, i), 'dd')
    }));
    const HOURS = ['7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM'];

    return (
        <div className="space-y-8">
            {/* Legend */}
            {type === 'attendance' && (
                <div className="flex flex-wrap gap-6 px-2">
                    <div className="flex items-center gap-2">
                        <div className="size-3 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/20" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Present</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="size-3 rounded-full bg-amber-400 shadow-lg shadow-amber-400/20" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Late</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="size-3 rounded-full bg-rose-500 shadow-lg shadow-rose-500/20" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Absent</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="size-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Unrecorded</span>
                    </div>
                </div>
            )}

            <div className="overflow-x-auto custom-scrollbar pb-6">
                <div className="min-w-[1000px]">
                    <div className="grid grid-cols-[140px_repeat(12,1fr)] gap-3">
                        {/* Empty corner */}
                        <div className="h-12" />

                        {/* Time Headers */}
                        {HOURS.map(hour => (
                            <div key={hour} className="h-12 flex items-center justify-center text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-white/5">
                                {hour}
                            </div>
                        ))}

                        {/* Day Rows */}
                        {DAYS.map((day, dIdx) => (
                            <div key={day.full} className="contents group/row">
                                <div className="h-20 flex flex-col justify-center px-6 bg-slate-50/50 dark:bg-white/[0.01] rounded-2xl border border-transparent group-hover/row:border-slate-200 dark:group-hover/row:border-white/10 transition-all">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{day.short}</span>
                                    <span className="text-[14px] font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none">{day.date}</span>
                                </div>

                                {HOURS.map((hour, hIdx) => {
                                    // Find class for this slot (if timetable)
                                    // ...
                                    const dayName = day.full;
                                    const isPast = dIdx < 3 || (dIdx === 3 && hIdx < 5);
                                    const statusChance = Math.random();

                                    return (
                                        <div
                                            key={`${day.full}-${hour}`}
                                            onClick={() => onCellClick(day.full, hour)}
                                            className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 flex flex-col items-center justify-center gap-2 group hover:border-primary/30 dark:hover:border-primary/30 transition-all cursor-pointer shadow-sm hover:shadow-xl hover:-translate-y-0.5"
                                            style={{ '--primary': themeColor } as any}
                                        >
                                            {type === 'attendance' ? (
                                                isPast ? (
                                                    statusChance > 0.2 ? (
                                                        <div className="size-4 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/20 animate-in zoom-in duration-500" />
                                                    ) : statusChance > 0.05 ? (
                                                        <div className="size-4 rounded-full bg-amber-400 shadow-lg shadow-amber-400/20 animate-in zoom-in duration-500" />
                                                    ) : (
                                                        <div className="size-4 rounded-full bg-rose-500 shadow-lg shadow-rose-500/20 animate-in zoom-in duration-500" />
                                                    )
                                                ) : (
                                                    <div className="size-1.5 rounded-full bg-slate-200 dark:bg-white/10" />
                                                )
                                            ) : (
                                                // Timetable Mock
                                                hIdx % 3 === 0 && dIdx !== 2 ? (
                                                    <div className="text-center px-1">
                                                        <p className="text-[9px] font-black text-primary uppercase tracking-tighter leading-none" style={{ color: themeColor }}>Mathematics</p>
                                                        <p className="text-[7px] font-bold text-slate-400 uppercase mt-1">RM 204</p>
                                                    </div>
                                                ) : (hIdx + dIdx) % 5 === 0 ? (
                                                    <div className="text-center px-1">
                                                        <p className="text-[9px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-tighter leading-none">English</p>
                                                        <p className="text-[7px] font-bold text-slate-400 uppercase mt-1">LAB 1</p>
                                                    </div>
                                                ) : null
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'academic', label: 'Academic' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'timetable', label: 'Time Table' },
    { id: 'behaviour', label: 'Behaviour' },
    { id: 'evaluation', label: 'Evaluation' },
    { id: 'final', label: 'Final Result' },
    { id: 'history', label: 'History' },
    { id: 'schools', label: 'School History' },
    { id: 'analytics', label: 'Analytics' },
]

export default function StudentProfilePage() {
    const params = useParams()
    const router = useRouter()
    const searchParams = useSearchParams()
    const { user } = useAuthStore()
    const schoolId = user?.schools?.[0]?.schoolId || user?.tenantId || ''
    const studentId = typeof params.studentId === 'string' ? params.studentId : Array.isArray(params.studentId) ? params.studentId[0] : ''

    // ── Queries ──────────────────────────────────────────────────────────────
    const { data: student, isLoading: isStudentLoading, error: studentError } = useQuery({
        queryKey: ['student-details', studentId],
        queryFn: () => studentService.getStudentById(studentId),
        enabled: !!studentId
    })

    const { data: gradesData, isLoading: isGradesLoading } = useQuery({
        queryKey: ['student-grades', studentId],
        queryFn: () => gradeService.getStudentGrades(studentId, { limit: 1000 }),
        enabled: !!studentId
    })

    const { data: historyData, isLoading: isHistoryLoading } = useQuery({
        queryKey: ['student-history', studentId],
        queryFn: () => studentService.getStudentHistory(studentId),
        enabled: !!studentId
    })

    const { data: sessionsData } = useSessions(schoolId)

    const { data: settings } = useSchoolSettings(schoolId)
    const primaryColor = settings?.themeColor || '#2563eb'

    const tabParam = searchParams.get('tab')
    const [activeTab, setActiveTab] = useState(
        tabParam === 'session' ? 'schools' : (tabParam || 'overview')
    )
    const [academicSubTab, setAcademicSubTab] = useState<'exams' | 'papers'>('exams')
    const [overallChartFilter, setOverallChartFilter] = useState<'TERM' | 'SESSION'>('TERM')
    const [overallChartSubjectFilter, setOverallChartSubjectFilter] = useState<string>('ALL')

    useEffect(() => {
        if (tabParam) {
            setActiveTab(tabParam === 'session' ? 'schools' : tabParam)
        }
    }, [tabParam])
    const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false)
    const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false)
    const [isExitModalOpen, setIsExitModalOpen] = useState(false)
    const [isGraduateModalOpen, setIsGraduateModalOpen] = useState(false)
    const [isUngraduateModalOpen, setIsUngraduateModalOpen] = useState(false)
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false)
    const [selectedHistoryEvent, setSelectedHistoryEvent] = useState<any>(null)
    const [selectedScheduleCell, setSelectedScheduleCell] = useState<{ day: string; hour: string; type: 'attendance' | 'timetable' } | null>(null)
    const [scheduleDate, setScheduleDate] = useState(new Date())

    // ── Behaviour Queries & Mutations ─────────────────────────────────────────
    const behaviorStudentClass = student?.classes?.[0]?.class
    const classId = behaviorStudentClass?.id || ''

    const { data: behaviourProfile, isLoading: isBehaviourProfileLoading } = useStudentBehaviourProfile(studentId)
    const { data: behaviourAlerts, isLoading: isAlertsLoading } = useClassBehaviourAlerts(classId, studentId)

    const updateBehaviourProfileMutation = useUpdateStudentBehaviourProfile(studentId)
    const createBehaviourAlertMutation = useCreateBehaviourAlert(classId)
    const updateBehaviourAlertMutation = useUpdateBehaviourAlert(classId)
    const deleteBehaviourAlertMutation = useDeleteBehaviourAlert(classId)

    // ── Behaviour Dialog States ─────────────────────────────────────────────
    const [isEditProfileOpen, setIsEditProfileOpen] = useState(false)
    const [isLogAlertOpen, setIsLogAlertOpen] = useState(false)
    const [isEditAlertOpen, setIsEditAlertOpen] = useState(false)
    const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false)
    const [selectedAlert, setSelectedAlert] = useState<any>(null)

    // Form states for profile edit
    const [conductScore, setConductScore] = useState<number>(100)
    const [strengths, setStrengths] = useState<{ name: string; description: string; icon: string }[]>([])

    // Form states for adding a new strength (inside edit profile modal)
    const [newStrengthName, setNewStrengthName] = useState('')
    const [newStrengthDesc, setNewStrengthDesc] = useState('')
    const [newStrengthIcon, setNewStrengthIcon] = useState('Star')

    // Form states for alert creation/editing
    const [alertType, setAlertType] = useState<'WARNING' | 'DANGER'>('WARNING')
    const [alertTitle, setAlertTitle] = useState('')
    const [alertDesc, setAlertDesc] = useState('')

    const handleOpenEditProfile = () => {
        setConductScore(behaviourProfile?.conductScore ?? 100)
        setStrengths(behaviourProfile?.strengths ?? [])
        setIsEditProfileOpen(true)
    }

    const handleOpenEditAlert = (alert: any) => {
        setSelectedAlert(alert)
        setAlertType(alert.type)
        setAlertTitle(alert.title)
        setAlertDesc(alert.description || '')
        setIsEditAlertOpen(true)
    }

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            let finalStrengths = [...strengths]
            if (newStrengthName.trim() && newStrengthDesc.trim()) {
                finalStrengths.push({
                    name: newStrengthName.trim(),
                    description: newStrengthDesc.trim(),
                    icon: newStrengthIcon
                })
                setNewStrengthName('')
                setNewStrengthDesc('')
                setNewStrengthIcon('Star')
            }
            await updateBehaviourProfileMutation.mutateAsync({
                conductScore,
                strengths: finalStrengths
            })
            setIsEditProfileOpen(false)
        } catch (error) {
            // Error toast handled by hook
        }
    }

    const handleAddStrength = () => {
        if (!newStrengthName || !newStrengthDesc) {
            toast.error('Strength name and description are required')
            return
        }
        setStrengths([...strengths, { name: newStrengthName, description: newStrengthDesc, icon: newStrengthIcon }])
        setNewStrengthName('')
        setNewStrengthDesc('')
        setNewStrengthIcon('Star')
    }

    const handleRemoveStrength = (index: number) => {
        setStrengths(strengths.filter((_, i) => i !== index))
    }

    const handleCreateAlert = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!alertTitle) {
            toast.error('Title is required')
            return
        }
        try {
            await createBehaviourAlertMutation.mutateAsync({
                type: alertType,
                title: alertTitle,
                description: alertDesc,
                studentId
            })
            setIsLogAlertOpen(false)
            setAlertTitle('')
            setAlertDesc('')
            setAlertType('WARNING')
        } catch (error) {
            // Error toast handled by hook
        }
    }

    const handleUpdateAlert = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!alertTitle) {
            toast.error('Title is required')
            return
        }
        try {
            await updateBehaviourAlertMutation.mutateAsync({
                alertId: selectedAlert.id,
                data: {
                    type: alertType,
                    title: alertTitle,
                    description: alertDesc
                }
            })
            setIsEditAlertOpen(false)
            setSelectedAlert(null)
        } catch (error) {
            // Error toast handled by hook
        }
    }

    const handleDeleteAlert = async () => {
        try {
            await deleteBehaviourAlertMutation.mutateAsync(selectedAlert.id)
            setIsDeleteAlertOpen(false)
            setSelectedAlert(null)
        } catch (error) {
            // Error toast handled by hook
        }
    }

    const isBehaviourLoading = isBehaviourProfileLoading || isAlertsLoading

    // ── Pagination State ─────────────────────────────────────────────────────
    const [examsPage, setExamsPage] = useState(1);
    const [papersPage, setPapersPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    // ── Termly Evaluation State ──────────────────────────────────────────────
    const [evaluationData, setEvaluationData] = useState({
        attentiveness: 0,
        honesty: 0,
        neatness: 0,
        politeness: 0,
        punctuality: 0,
        selfControl: 0,
        obedience: 0,
        reliability: 0,
        responsibility: 0,
        relationship: 0,
        handlingTools: 0,
        drawingPainting: 0,
        handwriting: 0,
        publicSpeaking: 0,
        speechFluency: 0,
        sportsGames: 0,
        teacherRemark: '',
        principalRemark: ''
    });

    const [isEditingEvaluation, setIsEditingEvaluation] = useState(false);
    const [evaluationSession, setEvaluationSession] = useState('');
    const [evaluationTerm, setEvaluationTerm] = useState('FIRST');

    useEffect(() => {
        const sessions = sessionsData?.data || [];
        if (sessions.length > 0 && !evaluationSession) {
            const active = sessions.find((s: any) => s.isActive) || sessions[0];
            setEvaluationSession(active.id);
            if (active.currentTerm) {
                setEvaluationTerm(active.currentTerm);
            }
        }
    }, [sessionsData, evaluationSession]);

    const { data: serverEvaluation, isLoading: isEvaluationLoading } = useTermlyEvaluation(
        studentId,
        classId,
        evaluationSession,
        evaluationTerm
    );

    useEffect(() => {
        if (serverEvaluation) {
            setEvaluationData({
                attentiveness: serverEvaluation.attentiveness || 0,
                honesty: serverEvaluation.honesty || 0,
                neatness: serverEvaluation.neatness || 0,
                politeness: serverEvaluation.politeness || 0,
                punctuality: serverEvaluation.punctuality || 0,
                selfControl: serverEvaluation.selfControl || 0,
                obedience: serverEvaluation.obedience || 0,
                reliability: serverEvaluation.reliability || 0,
                responsibility: serverEvaluation.responsibility || 0,
                relationship: serverEvaluation.relationship || 0,
                handlingTools: serverEvaluation.handlingTools || 0,
                drawingPainting: serverEvaluation.drawingPainting || 0,
                handwriting: serverEvaluation.handwriting || 0,
                publicSpeaking: serverEvaluation.publicSpeaking || 0,
                speechFluency: serverEvaluation.speechFluency || 0,
                sportsGames: serverEvaluation.sportsGames || 0,
                teacherRemark: serverEvaluation.teacherRemark || '',
                principalRemark: serverEvaluation.principalRemark || ''
            });
        } else {
            // Reset if no data
            setEvaluationData({
                attentiveness: 0, honesty: 0, neatness: 0, politeness: 0, punctuality: 0,
                selfControl: 0, obedience: 0, reliability: 0, responsibility: 0, relationship: 0,
                handlingTools: 0, drawingPainting: 0, handwriting: 0, publicSpeaking: 0,
                speechFluency: 0, sportsGames: 0, teacherRemark: '', principalRemark: ''
            });
        }
    }, [serverEvaluation, evaluationSession, evaluationTerm]);

    const upsertEvaluationMutation = useUpsertTermlyEvaluation(studentId);

    const handleEvaluationChange = (field: string, value: any) => {
        setEvaluationData(prev => ({ ...prev, [field]: value }));
    };

    const handleSaveEvaluation = async () => {
        if (!classId) {
            toast.error("Student must be enrolled in a class to receive an evaluation.");
            return;
        }
        if (!evaluationSession) {
            toast.error("An active academic session is required.");
            return;
        }

        try {
            // Convert 0s to nulls for the backend schema which expects 1-5 or null
            const sanitizedData: any = {};
            for (const [key, value] of Object.entries(evaluationData)) {
                if (typeof value === 'number' && value === 0) {
                    sanitizedData[key] = null;
                } else {
                    sanitizedData[key] = value;
                }
            }

            await upsertEvaluationMutation.mutateAsync({
                classId,
                sessionId: evaluationSession,
                term: evaluationTerm,
                ...sanitizedData
            });
            toast.success("Termly Evaluation saved successfully!");
            setIsEditingEvaluation(false);
        } catch (error) {
            // Error handling is inside the hook
        }
    };

    const [strengthsPage, setStrengthsPage] = useState(1);
    const [behaviourPage, setBehaviourPage] = useState(1);
    const STRENGTHS_PER_PAGE = 3;
    const ALERTS_PER_PAGE = 3;

    const totalStrengths = (behaviourProfile?.strengths as any[])?.length || 0;
    const totalStrengthsPages = Math.ceil(totalStrengths / STRENGTHS_PER_PAGE);
    const activeStrengthsPage = Math.min(strengthsPage, Math.max(1, totalStrengthsPages));
    const paginatedStrengths = (behaviourProfile?.strengths as any[])?.slice(
        (activeStrengthsPage - 1) * STRENGTHS_PER_PAGE,
        activeStrengthsPage * STRENGTHS_PER_PAGE
    ) || [];

    const totalAlerts = behaviourAlerts?.length || 0;
    const totalAlertsPages = Math.ceil(totalAlerts / ALERTS_PER_PAGE);
    const activeAlertsPage = Math.min(behaviourPage, Math.max(1, totalAlertsPages));
    const paginatedAlerts = behaviourAlerts?.slice(
        (activeAlertsPage - 1) * ALERTS_PER_PAGE,
        activeAlertsPage * ALERTS_PER_PAGE
    ) || [];

    // ── Data Transformation ──────────────────────────────────────────────────
    const grades = gradesData?.grades || []

    // ── Filter for Academic Tab ──────────────────────────────────────────────
    const currentSessionId = sessionsData?.data?.find((s: any) => s.isActive)?.id || sessionsData?.data?.[0]?.id;
    const currentTerm = sessionsData?.data?.find((s: any) => s.isActive)?.currentTerm || sessionsData?.data?.[0]?.currentTerm;

    const currentSessionGrades = useMemo(() => {
        if (!currentSessionId || !currentTerm) return grades;
        return grades.filter(g => {
            const isSession = g.sessionId === currentSessionId || g.exam?.session?.id === currentSessionId;
            const isTerm = g.term === currentTerm || g.exam?.term === currentTerm || g.exam?.session?.currentTerm === currentTerm;
            return isSession && isTerm;
        });
    }, [grades, currentSessionId, currentTerm]);

    const { examSections, standalonePapers, totalExams, totalPapers } = useMemo(() => {
        const sectionsMap: Record<string, any> = {};
        const standalone: any[] = [];

        currentSessionGrades.forEach(g => {
            if (g.exam) {
                // Group by Exam (Transcript-style)
                const subjectName = g.subject?.toLowerCase() || '';
                const examTitle = g.exam.title?.toLowerCase() || '';
                const isTotalRecord = subjectName.includes('(total)') ||
                    subjectName === examTitle ||
                    g.assessmentType === 'TOTAL';

                if (isTotalRecord) return;

                const examId = g.examId || g.exam.title;
                if (!sectionsMap[examId]) {
                    sectionsMap[examId] = {
                        id: examId,
                        title: g.exam.title,
                        session: g.exam.session?.name || 'Academic Session',
                        createdAt: g.createdAt,
                        papers: [],
                        totalScore: 0,
                        totalMax: 0
                    };
                }
                sectionsMap[examId].papers.push(g);
                sectionsMap[examId].totalScore += g.score;
                sectionsMap[examId].totalMax += g.maxMarks;
            } else {
                // Standalone Subject Paper
                standalone.push(g);
            }
        });

        const sortedSections = Object.values(sectionsMap).sort((a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        const sortedStandalone = standalone.sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        return {
            examSections: sortedSections,
            standalonePapers: sortedStandalone,
            totalExams: sortedSections.length,
            totalPapers: sortedStandalone.length
        };
    }, [grades]);

    const performanceStats = useMemo(() => {
        if (!grades.length) return { avg: 0, highest: 0, total: 0, subjectData: [], trendData: [] }

        const total = grades.length
        const sum = grades.reduce((acc, g) => {
            const max = g.maxMarks > 0 ? g.maxMarks : 100
            const percentage = Math.min((g.score / max) * 100, 100)
            return acc + percentage
        }, 0)
        const avg = Math.round(sum / total)
        const highest = Math.round(Math.max(...grades.map(g => {
            const max = g.maxMarks > 0 ? g.maxMarks : 100
            return Math.min((g.score / max) * 100, 100)
        })))

        // Radar Chart Data (Group by Subject)
        const subjectMap: Record<string, { subject: string; score: number; count: number }> = {}
        grades.forEach(g => {
            const max = g.maxMarks > 0 ? g.maxMarks : 100
            const percentage = Math.min((g.score / max) * 100, 100)
            if (!subjectMap[g.subject]) {
                subjectMap[g.subject] = { subject: g.subject, score: 0, count: 0 }
            }
            subjectMap[g.subject].score += percentage
            subjectMap[g.subject].count += 1
        })
        const subjectData = Object.values(subjectMap).map(s => ({
            subject: s.subject,
            fullMark: 100,
            score: Math.round(s.score / s.count)
        }))

        // Area Chart Data (Trend by Date)
        const trendData = grades
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
            .map(g => {
                const max = g.maxMarks > 0 ? g.maxMarks : 100
                const percentage = Math.min((g.score / max) * 100, 100)
                return {
                    date: new Date(g.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                    score: Math.round(percentage)
                }
            })

        return { avg, highest, total, subjectData, trendData }
    }, [grades])

    const filteredDashboardGrades = useMemo(() => {
        let baseGrades = grades;
        if (overallChartSubjectFilter !== 'ALL') {
            baseGrades = grades.filter(g => g.subject === overallChartSubjectFilter);
        }

        return overallChartFilter === 'SESSION'
            ? baseGrades
            : baseGrades.length > 0
                ? (() => {
                    const sorted = [...baseGrades].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                    const mostRecentDate = new Date(sorted[0].createdAt);
                    const termStart = new Date(mostRecentDate);
                    termStart.setMonth(mostRecentDate.getMonth() - 3);
                    return baseGrades.filter(g => new Date(g.createdAt) >= termStart);
                })()
                : [];
    }, [grades, overallChartFilter, overallChartSubjectFilter]);

    const analyticsData = useMemo(() => {
        if (!filteredDashboardGrades.length) return { assignment: [], quiz: [], exam: [], ca: [], overallPerformance: [] }

        const filterAndFormat = (types: string[]) => {
            return filteredDashboardGrades
                .filter(g => {
                    const type = (g.assessmentType || '').toUpperCase()
                    return types.some(t => type.includes(t))
                })
                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                .map((g, index) => {
                    const max = g.maxMarks > 0 ? g.maxMarks : 100;
                    const dateStr = new Date(g.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    return {
                        uniqueLabel: `${dateStr}|${index}`,
                        date: dateStr,
                        score: Math.min(Math.round((g.score / max) * 100), 100),
                        subject: g.subject
                    }
                })
        }

        return {
            assignment: filterAndFormat(['ASSIGNMENT']),
            quiz: filterAndFormat(['QUIZ', 'TEST']),
            exam: filterAndFormat(['EXAM', 'TOTAL']),
            ca: filterAndFormat(['CA', 'CONTINUOUS', 'AC'])
        }
    }, [filteredDashboardGrades])

    const overallPerformanceLine = useMemo(() => {
        const filtered = filteredDashboardGrades;

        const byDateMap: Record<string, any> = {};
        filtered.forEach(g => {
            const dateObj = new Date(g.createdAt);
            const date = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            if (!byDateMap[date]) byDateMap[date] = { date, timestamp: dateObj.getTime(), assignment: [], quiz: [], ca: [], exam: [] };

            const type = (g.assessmentType || '').toUpperCase();
            const max = g.maxMarks > 0 ? g.maxMarks : 100;
            const score = Math.min(Math.round((g.score / max) * 100), 100);

            if (['ASSIGNMENT'].some(t => type.includes(t))) byDateMap[date].assignment.push({ subject: g.subject, score });
            else if (['QUIZ', 'TEST'].some(t => type.includes(t))) byDateMap[date].quiz.push({ subject: g.subject, score });
            else if (['CA', 'CONTINUOUS', 'AC'].some(t => type.includes(t))) byDateMap[date].ca.push({ subject: g.subject, score });
            else if (['EXAM', 'TOTAL'].some(t => type.includes(t))) byDateMap[date].exam.push({ subject: g.subject, score });
        });

        const sortedData = Object.values(byDateMap).sort((a: any, b: any) => a.timestamp - b.timestamp);

        let lastAssignment = 0, lastQuiz = 0, lastCa = 0, lastExam = 0;
        let lastAssignmentSubjects: any[] = [];
        let lastQuizSubjects: any[] = [];
        let lastCaSubjects: any[] = [];
        let lastExamSubjects: any[] = [];

        sortedData.forEach((d: any) => {
            const calcAvg = (arr: any[]) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b.score, 0) / arr.length) : null;

            const aAvg = calcAvg(d.assignment);
            const qAvg = calcAvg(d.quiz);
            const cAvg = calcAvg(d.ca);
            const eAvg = calcAvg(d.exam);

            if (aAvg !== null) { lastAssignment = aAvg; lastAssignmentSubjects = d.assignment; }
            if (qAvg !== null) { lastQuiz = qAvg; lastQuizSubjects = d.quiz; }
            if (cAvg !== null) { lastCa = cAvg; lastCaSubjects = d.ca; }
            if (eAvg !== null) { lastExam = eAvg; lastExamSubjects = d.exam; }

            d.realValues = {};
            if (lastAssignmentSubjects.length > 0) d.realValues.assignment = { avg: lastAssignment, subjects: lastAssignmentSubjects };
            if (lastQuizSubjects.length > 0) d.realValues.quiz = { avg: lastQuiz, subjects: lastQuizSubjects };
            if (lastCaSubjects.length > 0) d.realValues.ca = { avg: lastCa, subjects: lastCaSubjects };
            if (lastExamSubjects.length > 0) d.realValues.exam = { avg: lastExam, subjects: lastExamSubjects };

            d.assignment = lastAssignment;
            d.quiz = lastQuiz;
            d.ca = lastCa;
            d.exam = lastExam;
        });

        return sortedData;
    }, [filteredDashboardGrades]);

    const attendanceStats = useMemo(() => {
        if (!student?.attendances?.length) return { rate: 0 }
        const total = student.attendances.length
        const presentCount = student.attendances.filter(a => a.status.toUpperCase() === 'PRESENT').length
        return { rate: Math.round((presentCount / total) * 100) }
    }, [student?.attendances])

    // ── Loading & Errors ─────────────────────────────────────────────────────
    if (isStudentLoading) {
        return (
            <TooltipProvider>
                <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 pb-20">
                    {/* ── Top Actions ──────────────────────────────────────────────────── */}
                    <div className="w-full px-4 sm:px-6 lg:px-12 pt-6">
                        <div className="w-24 h-4 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                    </div>

                    {/* ── Profile Header ─────────────────────── */}
                    <div className="w-full px-4 sm:px-6 lg:px-12 mt-6">
                        <div className="rounded-[2rem] overflow-hidden p-8 md:p-12 shadow-xl border border-slate-100 dark:border-white/10 bg-slate-200 dark:bg-slate-800/50 animate-pulse">
                            <div className="relative z-20 flex flex-col md:flex-row gap-6 md:gap-8 items-start md:items-center">
                                <div className="size-24 md:size-32 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                                <div className="flex-1 w-full space-y-4">
                                    <div className="flex flex-col md:flex-row justify-between gap-4">
                                        <div className="space-y-3 w-full max-w-sm">
                                            <div className="h-8 bg-slate-300 dark:bg-slate-700 rounded w-3/4" />
                                            <div className="h-4 bg-slate-300 dark:bg-slate-700 rounded w-1/2" />
                                            <div className="flex gap-4 pt-2">
                                                <div className="h-6 w-20 bg-slate-300 dark:bg-slate-700 rounded-lg" />
                                                <div className="h-6 w-20 bg-slate-300 dark:bg-slate-700 rounded-lg" />
                                            </div>
                                        </div>
                                        <div className="flex gap-3">
                                            <div className="h-10 w-32 bg-slate-300 dark:bg-slate-700 rounded-xl" />
                                            <div className="h-10 w-24 bg-slate-300 dark:bg-slate-700 rounded-xl" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Tabs ─────────────────────────────────────── */}
                    <div className="w-full px-4 sm:px-6 lg:px-12 mt-8">
                        <div className="flex gap-6 border-b border-slate-200 dark:border-slate-800/50 pb-4">
                            {[1, 2, 3, 4, 5].map(i => (
                                <div key={i} className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                            ))}
                        </div>
                    </div>

                    {/* ── Overview Content ─────────────────────────────────────────────── */}
                    <div className="w-full px-4 sm:px-6 lg:px-12 mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10 pb-20">
                        <div className="lg:col-span-2 space-y-6 md:space-y-10">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                {[1, 2].map(i => (
                                    <div key={i} className="p-6 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 h-32 animate-pulse flex flex-col justify-between">
                                        <div className="size-12 rounded-[14px] bg-slate-200 dark:bg-slate-800" />
                                        <div className="space-y-2">
                                            <div className="h-6 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
                                            <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 rounded-2xl p-6 md:p-8 space-y-6 animate-pulse">
                                <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="flex gap-4">
                                            <div className="size-10 rounded-2xl bg-slate-200 dark:bg-slate-800 shrink-0" />
                                            <div className="space-y-2 w-full">
                                                <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
                                                <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/50 rounded-2xl p-6 md:p-8 space-y-6 animate-pulse h-64">
                                <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                                <div className="space-y-4">
                                    <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded" />
                                    <div className="h-4 w-5/6 bg-slate-200 dark:bg-slate-800 rounded" />
                                    <div className="h-4 w-4/6 bg-slate-200 dark:bg-slate-800 rounded" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </TooltipProvider>
        )
    }

    if (studentError || !student) {
        return (
            <TooltipProvider>
                <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4">
                    <ShieldCheck size={48} className="text-slate-200" />
                    <p className="text-sm font-bold text-red-500">Student not found.</p>
                    <button onClick={() => router.back()} className="text-xs font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 transition-colors flex items-center gap-2">
                        <ArrowLeft size={14} /> Go Back
                    </button>
                </div>
            </TooltipProvider>
        )
    }

    const name = student.name || 'Unknown Student'
    const email = student.email || 'No email registered'
    const studentCode = student.studentCode || 'UNASSIGNED'
    const gender = student.gender || 'Not specified'
    const dob = student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString() : 'Not specified'
    const studentClass = student.classes?.[0]?.class
    const classNameLabel = studentClass ? `${studentClass.name} ${studentClass.section || ''}` : 'Unassigned Class'
    const department = student.department?.name || 'General'
    const avatar = student.profileImage || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=2563eb&fontFamily=Arial&fontSize=40&fontWeight=900`
    const isVerified = !!student.verified
    const isGraduated = student.status === 'GRADUATED' || student.status === 'ALUMNI'
    const graduationHistoryMeta = (
        student.histories?.find((h) => h.eventType === 'GRADUATED')?.meta as
            | { classId?: string; className?: string }
            | undefined
    )
    const previousGraduatedClassId = graduationHistoryMeta?.classId || null
    const previousGraduatedClassName = graduationHistoryMeta?.className || null

    const conductScoreVal = behaviourProfile?.conductScore ?? 100
    let conductStrokeColor = '#10b981'
    let conductGlowColor = 'rgba(16, 185, 129, 0.4)'
    let conductStatusBg = 'bg-emerald-500/10 dark:bg-emerald-500/5'
    let conductStatusText = 'text-emerald-500'
    let conductStatusLabel = 'Exemplary standing'
    let conductStatusDesc = 'Perfect behavioral record, showing positive engagement and peer collaboration.'
    let conductGradientStart = '#10b981'
    let conductGradientEnd = '#34d399'

    if (conductScoreVal < 70) {
        conductStrokeColor = '#ef4444'
        conductGlowColor = 'rgba(239, 68, 68, 0.4)'
        conductStatusBg = 'bg-rose-500/10 dark:bg-rose-500/5'
        conductStatusText = 'text-rose-500'
        conductStatusLabel = 'Critical standing'
        conductStatusDesc = 'Urgent attention required. Behavioral record indicates serious recurring issues.'
        conductGradientStart = '#ef4444'
        conductGradientEnd = '#f87171'
    } else if (conductScoreVal < 85) {
        conductStrokeColor = '#f59e0b'
        conductGlowColor = 'rgba(245, 158, 11, 0.4)'
        conductStatusBg = 'bg-amber-500/10 dark:bg-amber-500/5'
        conductStatusText = 'text-amber-500'
        conductStatusLabel = 'Needs attention'
        conductStatusDesc = 'Moderate behavioral alerts recorded. Subject to active monitoring.'
        conductGradientStart = '#f59e0b'
        conductGradientEnd = '#fbbf24'
    }

    return (
        <TooltipProvider>
            <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 transition-colors duration-500 pb-20">

                {/* ── Top Actions ──────────────────────────────────────────────────── */}
                <div className="w-full px-4 sm:px-6 lg:px-12 pt-6 flex justify-between items-center">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                        <ArrowLeft size={16} /> Back to List
                    </button>
                </div>

                {/* ── Profile Header (Skillery Style Hero) ─────────────────────── */}
                <div className="w-full px-4 sm:px-6 lg:px-12 mt-6">
                    <div
                        className="rounded-[2rem] overflow-hidden relative p-8 md:p-12 shadow-xl border border-slate-100 dark:border-white/10"
                        style={{ background: `linear-gradient(to bottom right, ${primaryColor}, ${primaryColor}dd, ${primaryColor}aa)` }}
                    >
                        <div className="absolute inset-0 opacity-20"
                            style={{ backgroundImage: 'radial-gradient(circle at 100% 0%, white 0%, transparent 50%)' }} />

                        <div className="relative z-20 flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-center text-center md:text-left">
                            {/* Avatar */}
                            <div className="size-24 md:size-32 rounded-full bg-white p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-lg border border-white/20">
                                <div className="w-full h-full rounded-full overflow-hidden border-2 border-white/50 relative">
                                    <img src={avatar} alt={name} className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 rounded-full border-2 border-transparent" style={{ borderColor: `${primaryColor}40` }} />
                                </div>
                            </div>

                            {/* Info */}
                            <div className="flex-1 w-full text-white space-y-4">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div className="space-y-2 flex flex-col items-center md:items-start">
                                        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
                                            {name}
                                        </h1>
                                        <p className="text-sm md:text-base font-medium text-white/80">
                                            {classNameLabel} · {department}
                                        </p>
                                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-white/90 bg-black/10 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                                                <Hash size={14} />
                                                {studentCode}
                                            </span>
                                            <span className={cn(
                                                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold backdrop-blur-sm",
                                                isVerified ? 'bg-emerald-500/20 text-emerald-50' : 'bg-amber-500/20 text-amber-50'
                                            )}>
                                                <ShieldCheck size={14} />
                                                {isVerified ? 'Verified' : 'Pending'}
                                            </span>
                                            {isGraduated && (
                                                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black backdrop-blur-sm bg-amber-400/25 text-amber-100 border border-amber-300/40 shadow-sm">
                                                    <GraduationCap size={14} className="text-amber-300" />
                                                    Graduated Scholar (Alumni)
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-row flex-wrap gap-2.5 w-full md:w-auto mt-2 md:mt-0">
                                        {!isGraduated ? (
                                            <button
                                                onClick={() => setIsGraduateModalOpen(true)}
                                                className="flex-1 md:flex-none px-4 md:px-5 py-3 md:py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                                            >
                                                <GraduationCap size={16} /> <span>Graduate Student</span>
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => setIsGraduateModalOpen(true)}
                                                    className="flex-1 md:flex-none px-4 md:px-5 py-3 md:py-2.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-300/40 text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
                                                >
                                                    <Award size={16} /> <span>Graduation Record</span>
                                                </button>
                                                <button
                                                    onClick={() => setIsUngraduateModalOpen(true)}
                                                    className="flex-1 md:flex-none px-4 md:px-5 py-3 md:py-2.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 text-rose-100 border border-rose-300/40 text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
                                                >
                                                    <RotateCcw size={16} /> <span>Ungraduate</span>
                                                </button>
                                            </>
                                        )}
                                        <button
                                            onClick={() => setIsPromoteModalOpen(true)}
                                            className="flex-1 md:flex-none px-4 md:px-5 py-3 md:py-2.5 rounded-xl bg-white/20 text-white text-sm font-bold shadow-sm hover:bg-white/30 backdrop-blur-md transition-colors flex items-center justify-center gap-2 active:scale-95"
                                        >
                                            <TrendingUp size={16} /> <span>Promote</span>
                                        </button>
                                        <Link
                                            href={`/dashboard/admin/transcript?studentId=${studentId}`}
                                            className="flex-1 md:flex-none px-4 md:px-5 py-3 md:py-2.5 rounded-xl bg-white/20 text-white text-sm font-bold shadow-sm hover:bg-white/30 backdrop-blur-md transition-colors flex items-center justify-center gap-2 active:scale-95"
                                        >
                                            <GraduationCap size={16} /> <span>Transcript</span>
                                        </Link>
                                        <button
                                            className="flex-1 md:flex-none px-4 md:px-6 py-3 md:py-2.5 rounded-xl bg-white text-sm font-bold shadow-sm hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 active:scale-95"
                                            style={{ color: primaryColor }}
                                        >
                                            <Edit2 size={16} /> <span className="hidden sm:inline">Manage Student</span><span className="sm:hidden">Manage</span>
                                        </button>
                                        <a
                                            href={`mailto:${email}`}
                                            className="flex-1 md:flex-none px-4 md:px-6 py-3 md:py-2.5 rounded-xl bg-black/20 text-white text-sm font-bold shadow-sm hover:bg-black/30 backdrop-blur-md transition-colors flex items-center justify-center gap-2 active:scale-95"
                                        >
                                            <Mail size={16} /> Contact
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Tabs (Verlof Style) ─────────────────────────────────────── */}
                <div className="w-full px-4 sm:px-6 lg:px-12 mt-8">
                    <div className="flex gap-6 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800/50">
                        {TABS.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    "pb-4 text-[13px] font-bold transition-all whitespace-nowrap border-b-2",
                                    activeTab === tab.id
                                        ? "text-slate-900 dark:text-white"
                                        : "text-slate-400 border-transparent hover:text-slate-600 dark:hover:text-slate-300"
                                )}
                                style={activeTab === tab.id ? { borderColor: primaryColor } : {}}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── Overview Tab ─────────────────────────────────────────────── */}
                {activeTab === 'overview' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10 pb-20">

                        <div className="lg:col-span-2 space-y-6 md:space-y-10">
                            {/* Summary Metrics */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <StatBadge
                                    label="Academic Average"
                                    value={`${performanceStats.avg}%`}
                                    icon={Star}
                                    themeColor={primaryColor}
                                />
                                <StatBadge
                                    label="Attendance Rate"
                                    value={`${attendanceStats.rate}%`}
                                    icon={Activity}
                                    themeColor="#10b981"
                                />
                            </div>

                            {/* Personal Information */}
                            <SectionCard title="Personal Information">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                                    <InfoRow icon={Mail} label="Email Address" value={email} themeColor={primaryColor} />
                                    <InfoRow icon={Calendar} label="Date of Birth" value={dob} themeColor={primaryColor} />
                                    <InfoRow icon={Users} label="Gender" value={gender} themeColor={primaryColor} />
                                    <InfoRow icon={GraduationCap} label="Grade Level" value={student.gradeLevel || 'Level 1'} themeColor={primaryColor} />
                                </div>
                            </SectionCard>

                            {/* Institutional Links */}
                            <SectionCard title="Academic Context">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                                    <InfoRow icon={Building2} label="Current School" value={student.school?.name || 'Not linked'} themeColor={primaryColor} />
                                    <InfoRow icon={BookOpen} label="Assigned Class" value={classNameLabel} themeColor={primaryColor} />
                                    <InfoRow icon={Briefcase} label="Department" value={department} themeColor={primaryColor} />
                                    <InfoRow icon={Hash} label="Student ID" value={studentCode} themeColor={primaryColor} />
                                </div>
                            </SectionCard>
                        </div>

                        {/* ── Sidebar ──────────────────────────────────────────── */}
                        <div className="space-y-6 md:space-y-10">

                            {/* Quick Actions */}
                            <SectionCard title="Quick Actions">
                                <div className="space-y-3">
                                    {[
                                        { label: isGraduated ? 'Graduation Record' : 'Graduate Student', icon: GraduationCap, onClick: () => setIsGraduateModalOpen(true) },
                                        ...(isGraduated
                                            ? [{ label: 'Ungraduate Student', icon: RotateCcw, onClick: () => setIsUngraduateModalOpen(true) }]
                                            : []),
                                        { label: 'Promote Student', icon: TrendingUp, onClick: () => setIsPromoteModalOpen(true) },
                                        { label: 'Issue Transcript', icon: Award, onClick: () => setIsTranscriptModalOpen(true) },
                                        {
                                            label: 'Log Behaviour',
                                            icon: ShieldAlert,
                                            onClick: () => {
                                                setActiveTab('behaviour');
                                                if (classId) {
                                                    setIsLogAlertOpen(true);
                                                } else {
                                                    toast.error('Student is not enrolled in a class.');
                                                }
                                            }
                                        },
                                        { label: 'Exit Student', icon: UserMinus, onClick: () => setIsExitModalOpen(true) },
                                        { label: 'Attendance Entry', icon: Calendar, onClick: () => toast.info('Attendance entry is coming soon.') },
                                    ].map((act, i) => (
                                        <button
                                            key={i}
                                            onClick={act.onClick}
                                            className="w-full flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/5 transition-all group border border-transparent hover:border-slate-200 dark:hover:border-white/10"
                                        >
                                            <div className="flex items-center gap-3">
                                                <act.icon size={16} className="text-slate-400 group-hover:text-primary transition-colors" style={{ color: 'inherit' }} />
                                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400">{act.label}</span>
                                            </div>
                                            <ChevronRight size={14} className="text-slate-300 group-hover:translate-x-1 transition-transform" />
                                        </button>
                                    ))}
                                </div>
                            </SectionCard>

                            {/* Guardian Details */}
                            <SectionCard title="Guardian Details">
                                {student.parentLinks && student.parentLinks.length > 0 ? (
                                    <div className="space-y-4">
                                        {student.parentLinks.map((link: any, i: number) => (
                                            <div key={i} className="p-5 rounded-[1.5rem] bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-3">
                                                <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{link.parent.fullName || link.parent.name}</p>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold">
                                                        <Mail size={12} className="text-slate-400" /> {link.parent.email}
                                                    </div>
                                                    {link.parent.phone && (
                                                        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold">
                                                            <Phone size={12} className="text-slate-400" /> {link.parent.phone}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="py-10 text-center space-y-3">
                                        <Users size={32} className="text-slate-200 mx-auto" />
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">No Guardians Linked</p>
                                    </div>
                                )}
                            </SectionCard>
                        </div>
                    </main>
                )}

                {/* ── History Tab ─────────────────────────────────────────────── */}
                {activeTab === 'history' && (
                    <StudentHistoryView
                        studentId={studentId}
                        student={student as unknown as Record<string, unknown>}
                        historyData={historyData}
                        isLoading={isHistoryLoading}
                        primaryColor={primaryColor}
                    />
                )}

                {/* ── Behaviour Tab ────────────────────────────────────────────── */}
                {activeTab === 'behaviour' && isBehaviourLoading && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10">
                        <div className="space-y-6">
                            {/* Conduct Standing Skeleton */}
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 space-y-6 animate-pulse">
                                <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/2" />
                                <div className="size-36 rounded-full bg-slate-200 dark:bg-slate-800 mx-auto" />
                                <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-3/4 mx-auto" />
                            </div>
                            {/* Core Strengths Skeleton */}
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 space-y-6 animate-pulse">
                                <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/2" />
                                <div className="space-y-4">
                                    <div className="h-16 bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full" />
                                    <div className="h-16 bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full" />
                                </div>
                            </div>
                        </div>
                        <div className="lg:col-span-2 space-y-6">
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 space-y-6 animate-pulse">
                                <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3" />
                                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-xl w-full" />
                                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-xl w-full" />
                            </div>
                        </div>
                    </main>
                )}

                {activeTab === 'behaviour' && !isBehaviourLoading && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20 grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10">
                        {/* Left Panel: Score and Strengths */}
                        <div className="space-y-6">
                            <SectionCard
                                title="Conduct Standing"
                                headerAction={
                                    <button
                                        onClick={handleOpenEditProfile}
                                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                }
                            >
                                <div className="flex flex-col items-center justify-center py-6 relative">
                                    {/* SVG Circular Progress */}
                                    <div className="relative size-36">
                                        <svg className="size-full -rotate-90" viewBox="0 0 144 144">
                                            <defs>
                                                <linearGradient id="conductGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                                    <stop offset="0%" stopColor={conductGradientStart} />
                                                    <stop offset="100%" stopColor={conductGradientEnd} />
                                                </linearGradient>
                                                <radialGradient id="conductInnerGlow" cx="50%" cy="50%" r="50%">
                                                    <stop offset="0%" stopColor={`${conductGradientStart}12`} />
                                                    <stop offset="100%" stopColor="transparent" />
                                                </radialGradient>
                                            </defs>

                                            {/* Radial glow background */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="52"
                                                fill="url(#conductInnerGlow)"
                                            />

                                            {/* Thin outer decorative track */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="64"
                                                className="stroke-slate-100/50 dark:stroke-slate-800/20"
                                                strokeWidth="1"
                                                fill="transparent"
                                            />

                                            {/* Background track */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="58"
                                                className="stroke-slate-100 dark:stroke-slate-800/80"
                                                strokeWidth="7"
                                                fill="transparent"
                                            />

                                            {/* Filled track glow */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="58"
                                                className="transition-all duration-1000 ease-out blur-[4px] opacity-40"
                                                strokeWidth="11"
                                                fill="transparent"
                                                strokeDasharray={2 * Math.PI * 58}
                                                strokeDashoffset={2 * Math.PI * 58 - (conductScoreVal / 100) * (2 * Math.PI * 58)}
                                                strokeLinecap="round"
                                                stroke="url(#conductGrad)"
                                            />

                                            {/* Main filled track */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="58"
                                                className="transition-all duration-1000 ease-out"
                                                strokeWidth="7"
                                                fill="transparent"
                                                strokeDasharray={2 * Math.PI * 58}
                                                strokeDashoffset={2 * Math.PI * 58 - (conductScoreVal / 100) * (2 * Math.PI * 58)}
                                                strokeLinecap="round"
                                                stroke="url(#conductGrad)"
                                            />

                                            {/* Inner technical boundary ring */}
                                            <circle
                                                cx="72"
                                                cy="72"
                                                r="52"
                                                className="stroke-slate-100/50 dark:stroke-slate-800/30"
                                                strokeWidth="1"
                                                fill="transparent"
                                            />
                                        </svg>
                                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                                            <div className="flex items-baseline gap-0.5 mt-2">
                                                <span className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                                                    {conductScoreVal}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                                    /100
                                                </span>
                                            </div>
                                            <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-0.5">Conduct</span>
                                        </div>
                                    </div>
                                    <div className="text-center mt-6 px-4">
                                        <span className={cn(
                                            "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                                            conductStatusBg,
                                            conductStatusText
                                        )}>
                                            {conductStatusLabel}
                                        </span>
                                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                                            {conductStatusDesc}
                                        </p>
                                    </div>
                                </div>
                            </SectionCard>

                            <SectionCard
                                title="Core Strengths"
                                headerAction={
                                    <button
                                        onClick={handleOpenEditProfile}
                                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    >
                                        <Plus size={16} />
                                    </button>
                                }
                            >
                                <div className="space-y-4">
                                    {paginatedStrengths.length > 0 ? (
                                        <>
                                            <div className="space-y-4">
                                                {paginatedStrengths.map((str: any, index: number) => {
                                                    const Icon = STRENGTH_ICONS[str.icon] || Star
                                                    return (
                                                        <div key={index} className="flex gap-4 p-5 rounded-3xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 items-start">
                                                            <div className="size-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                                                                style={{ backgroundColor: `${primaryColor}12`, color: primaryColor }}>
                                                                <Icon size={16} />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{str.name}</p>
                                                                <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{str.description}</p>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                            {/* Core Strengths Pagination */}
                                            {totalStrengths > STRENGTHS_PER_PAGE && (
                                                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-white/5">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                        Page {activeStrengthsPage} of {totalStrengthsPages}
                                                    </p>
                                                    <div className="flex gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setStrengthsPage(p => Math.max(1, p - 1))}
                                                            disabled={activeStrengthsPage === 1}
                                                            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                                                        >
                                                            Prev
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setStrengthsPage(p => Math.min(totalStrengthsPages, p + 1))}
                                                            disabled={activeStrengthsPage === totalStrengthsPages}
                                                            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                                                        >
                                                            Next
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="py-8 text-center space-y-3">
                                            <Award size={32} className="text-slate-300 dark:text-slate-700 mx-auto animate-pulse" />
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">No core strengths registered</p>
                                            <button
                                                onClick={handleOpenEditProfile}
                                                className="mt-2 h-9 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-300 text-[9px] font-black uppercase tracking-widest transition-all hover:scale-[1.01]"
                                            >
                                                Add First Strength
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </SectionCard>
                        </div>

                        {/* Right Panel: Timeline */}
                        <div className="lg:col-span-2 space-y-6">
                            <SectionCard
                                title="Conduct Timeline"
                                headerAction={
                                    <button
                                        disabled={!classId}
                                        onClick={() => setIsLogAlertOpen(true)}
                                        className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black uppercase tracking-widest text-[9px] rounded-xl hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100 transition-all shadow-md"
                                    >
                                        Log Alert
                                    </button>
                                }
                            >
                                {!classId ? (
                                    <div className="py-16 text-center space-y-4">
                                        <ShieldAlert size={48} className="text-slate-200 mx-auto" />
                                        <div className="max-w-xs mx-auto">
                                            <p className="text-xs font-black uppercase tracking-widest text-slate-400">Class Not Enrolled</p>
                                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 font-medium">
                                                This student is not currently enrolled in any class. Conduct alerts can only be logged for enrolled students.
                                            </p>
                                        </div>
                                    </div>
                                ) : paginatedAlerts.length > 0 ? (
                                    <div className="space-y-6">
                                        <div className="space-y-6">
                                            {paginatedAlerts.map((alert: any) => (
                                                <div key={alert.id} className="relative pl-8 group">
                                                    <div className="absolute left-[11px] top-7 bottom-0 w-0.5 bg-slate-100 dark:bg-slate-800 group-last:hidden" />
                                                    <div className={cn(
                                                        "absolute left-0 top-1.5 size-6 rounded-full border-4 flex items-center justify-center bg-white dark:bg-slate-950",
                                                        alert.type === 'DANGER'
                                                            ? "border-rose-500 text-rose-500"
                                                            : "border-amber-400 text-amber-400"
                                                    )}>
                                                        <div className={cn("size-1.5 rounded-full", alert.type === 'DANGER' ? "bg-rose-500" : "bg-amber-400")} />
                                                    </div>
                                                    <div className="p-6 rounded-3xl bg-slate-50 dark:bg-white/[0.01] border border-slate-100 dark:border-white/5 space-y-3 relative hover:border-slate-200 dark:hover:border-white/10 transition-all shadow-sm">
                                                        <div className="flex items-start justify-between gap-4">
                                                            <div>
                                                                <span className={cn(
                                                                    "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md",
                                                                    alert.type === 'DANGER'
                                                                        ? "bg-rose-500/10 text-rose-500"
                                                                        : "bg-amber-500/10 text-amber-500"
                                                                )}>
                                                                    {alert.type}
                                                                </span>
                                                                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-2">{alert.title}</h4>
                                                            </div>
                                                            <div className="flex items-center gap-1">
                                                                <button
                                                                    onClick={() => handleOpenEditAlert(alert)}
                                                                    className="size-8 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
                                                                >
                                                                    <Edit2 size={12} />
                                                                </button>
                                                                <button
                                                                    onClick={() => { setSelectedAlert(alert); setIsDeleteAlertOpen(true); }}
                                                                    className="size-8 rounded-lg hover:bg-slate-200 dark:hover:bg-rose-950/30 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-colors"
                                                                >
                                                                    <Trash2 size={12} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                        {alert.description && (
                                                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">{alert.description}</p>
                                                        )}
                                                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-bold pt-2 border-t border-slate-100 dark:border-white/5">
                                                            <span>By {alert.reporter?.fullName || alert.reporter?.name || 'Administrator'}</span>
                                                            <span>{format(new Date(alert.createdAt), 'MMM dd, yyyy · hh:mm a')}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {/* Timeline Pagination */}
                                        {totalAlerts > ALERTS_PER_PAGE && (
                                            <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-white/5">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    Page {activeAlertsPage} of {totalAlertsPages}
                                                </p>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setBehaviourPage(p => Math.max(1, p - 1))}
                                                        disabled={activeAlertsPage === 1}
                                                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                                                    >
                                                        Prev
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setBehaviourPage(p => Math.min(totalAlertsPages, p + 1))}
                                                        disabled={activeAlertsPage === totalAlertsPages}
                                                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                                                    >
                                                        Next
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="py-16 text-center space-y-4">
                                        <Award size={48} className="text-slate-200 mx-auto" />
                                        <div className="max-w-xs mx-auto">
                                            <p className="text-xs font-black uppercase tracking-widest text-slate-400">Exemplary Conduct Record</p>
                                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 font-medium">
                                                There are no behaviour alerts logged for this student.
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </SectionCard>
                        </div>
                    </main>
                )}

                {/* ── Academic Tab ─────────────────────────────────────────────── */}
                {activeTab === 'academic' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20 space-y-10">

                        {/* Charts Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">

                            {/* Radar Chart: Subject Mastery */}
                            <SectionCard
                                title="Performance by Subject"
                                info="A radar analysis comparing student proficiency across all active subjects. A wider shape indicates well-rounded mastery."
                            >
                                <div className="h-[400px] w-full">
                                    {performanceStats.subjectData.length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={performanceStats.subjectData}>
                                                <PolarGrid stroke="#94a3b833" />
                                                <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 900 }} />
                                                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                                                <Radar
                                                    name={name}
                                                    dataKey="score"
                                                    stroke={primaryColor}
                                                    fill={primaryColor}
                                                    fillOpacity={0.4}
                                                />
                                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px', color: '#fff', fontWeight: 'bold' }} />
                                            </RadarChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-400">
                                            <BarChart3 size={48} className="opacity-20" />
                                            <p className="text-[10px] font-black uppercase tracking-widest">Insufficient data for mastery analysis</p>
                                        </div>
                                    )}
                                </div>
                            </SectionCard>

                            {/* Area Chart: Performance Trend */}
                            <SectionCard
                                title="Academic Progress"
                                info="A chronological trend tracking the student's historical average scores. Used to identify general academic momentum."
                            >
                                <div className="h-[400px] w-full">
                                    {performanceStats.trendData.length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={performanceStats.trendData}>
                                                <defs>
                                                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor={primaryColor} stopOpacity={0.3} />
                                                        <stop offset="95%" stopColor={primaryColor} stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b811" vertical={false} />
                                                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 900 }} axisLine={false} tickLine={false} />
                                                <YAxis tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 900 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px', color: '#fff', fontWeight: 'bold' }} />
                                                <Area type="monotone" dataKey="score" stroke={primaryColor} strokeWidth={4} fillOpacity={1} fill="url(#colorScore)" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-400">
                                            <TrendingUp size={48} className="opacity-20" />
                                            <p className="text-[10px] font-black uppercase tracking-widest">No historical metrics available</p>
                                        </div>
                                    )}
                                </div>
                            </SectionCard>
                        </div>

                        {/* Recent Grades Table */}
                        {/* Recent Grades Table */}
                        <SectionCard
                            title="Recent Grades"
                            headerAction={
                                <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl">
                                    <button
                                        onClick={() => setAcademicSubTab('exams')}
                                        className={cn(
                                            "px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                                            academicSubTab === 'exams'
                                                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                                                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Examinations
                                    </button>
                                    <button
                                        onClick={() => setAcademicSubTab('papers')}
                                        className={cn(
                                            "px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                                            academicSubTab === 'papers'
                                                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                                                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Standalone Papers
                                    </button>
                                </div>
                            }
                        >
                            {academicSubTab === 'exams' ? (
                                <div className="space-y-8">
                                    {examSections.length > 0 ? (
                                        <>
                                            <div className="space-y-8">
                                                {examSections.slice((examsPage - 1) * ITEMS_PER_PAGE, examsPage * ITEMS_PER_PAGE).map((section: any, idx: number) => (
                                                    <div key={idx} className="space-y-4">
                                                        <div className="flex items-end justify-between border-b-2 border-slate-100 dark:border-white/5 pb-4">
                                                            <div className="space-y-1">
                                                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{section.title}</h3>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{section.session}</p>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-sm font-black text-slate-900 dark:text-white">{Math.round((section.totalScore / section.totalMax) * 100)}%</p>
                                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Aggregate</p>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            {section.papers.map((paper: any, pIdx: number) => (
                                                                <div key={pIdx} className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 flex items-center justify-between group hover:border-slate-300 dark:hover:border-white/20 transition-all">
                                                                    <div className="space-y-1">
                                                                        <p className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-tight">{paper.subject}</p>
                                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{paper.assessmentType}</p>
                                                                    </div>
                                                                    <div className="text-right">
                                                                        <p className="text-xs font-black text-slate-900 dark:text-white">{paper.score}/{paper.maxMarks}</p>
                                                                        <p className="text-[8px] font-bold text-emerald-500 uppercase tracking-widest">Graded</p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Exam Pagination */}
                                            {totalExams > ITEMS_PER_PAGE && (
                                                <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-white/5">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                        Page {examsPage} of {Math.ceil(totalExams / ITEMS_PER_PAGE)}
                                                    </p>
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => setExamsPage(p => Math.max(1, p - 1))}
                                                            disabled={examsPage === 1}
                                                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10"
                                                        >
                                                            Prev
                                                        </button>
                                                        <button
                                                            onClick={() => setExamsPage(p => Math.min(Math.ceil(totalExams / ITEMS_PER_PAGE), p + 1))}
                                                            disabled={examsPage === Math.ceil(totalExams / ITEMS_PER_PAGE)}
                                                            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10"
                                                        >
                                                            Next
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="py-20 text-center space-y-4">
                                            <Award size={40} className="mx-auto text-slate-200" />
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">No examination records found</p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-100 dark:border-white/5">
                                                    <th className="py-6 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Subject</th>
                                                    <th className="py-6 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Assessment Type</th>
                                                    <th className="py-6 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Score</th>
                                                    <th className="py-6 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                                    <th className="py-6 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50 dark:divide-white/[0.02]">
                                                {standalonePapers.slice((papersPage - 1) * ITEMS_PER_PAGE, papersPage * ITEMS_PER_PAGE).map((grade, i) => (
                                                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-colors">
                                                        <td className="py-5 px-4">
                                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">{grade.subject}</p>
                                                        </td>
                                                        <td className="py-5 px-4">
                                                            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">{grade.assessmentType}</p>
                                                        </td>
                                                        <td className="py-5 px-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm font-black text-slate-900 dark:text-white">{grade.score}/{grade.maxMarks}</span>
                                                                <div className="h-1.5 w-16 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden hidden sm:block">
                                                                    <div
                                                                        className="h-full rounded-full"
                                                                        style={{
                                                                            width: `${(grade.score / grade.maxMarks) * 100}%`,
                                                                            backgroundColor: (grade.score / grade.maxMarks) * 100 > 70 ? '#10b981' : (grade.score / grade.maxMarks) * 100 > 40 ? primaryColor : '#ef4444'
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="py-5 px-4">
                                                            <span className={cn(
                                                                "px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border",
                                                                (grade.score / grade.maxMarks) * 100 > 50
                                                                    ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                                                    : "bg-red-50 text-red-600 border-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20"
                                                            )}>
                                                                {(grade.score / grade.maxMarks) * 100 > 50 ? 'Pass' : 'Critical'}
                                                            </span>
                                                        </td>
                                                        <td className="py-5 px-4 text-right text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                            {new Date(grade.createdAt).toLocaleDateString()}
                                                        </td>
                                                    </tr>
                                                ))}
                                                {standalonePapers.length === 0 && (
                                                    <tr>
                                                        <td colSpan={5} className="py-20 text-center">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">No standalone subject papers found</p>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Papers Pagination */}
                                    {totalPapers > ITEMS_PER_PAGE && (
                                        <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-white/5">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                Page {papersPage} of {Math.ceil(totalPapers / ITEMS_PER_PAGE)}
                                            </p>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => setPapersPage(p => Math.max(1, p - 1))}
                                                    disabled={papersPage === 1}
                                                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10"
                                                >
                                                    Prev
                                                </button>
                                                <button
                                                    onClick={() => setPapersPage(p => Math.min(Math.ceil(totalPapers / ITEMS_PER_PAGE), p + 1))}
                                                    disabled={papersPage === Math.ceil(totalPapers / ITEMS_PER_PAGE)}
                                                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest disabled:opacity-30 transition-all hover:bg-slate-200 dark:hover:bg-white/10"
                                                >
                                                    Next
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </SectionCard>
                    </main>
                )}

                {/* ── Attendance Tab ─────────────────────────────────────────────── */}
                {activeTab === 'attendance' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20">
                        <AttendanceCalendar 
                            studentId={studentId} 
                            themeColor={primaryColor} 
                            student={student}
                            classId={classId}
                        />
                    </main>
                )}

                {/* ── Time Table Tab ────────────────────────────────────────────── */}
                {activeTab === 'timetable' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20">
                        <SectionCard
                            title="Weekly Schedule"
                            headerAction={
                                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full sm:w-auto mt-2 sm:mt-0">
                                    <WeekControls
                                        currentDate={scheduleDate}
                                        onPrev={() => setScheduleDate(d => addWeeks(d, -1))}
                                        onNext={() => setScheduleDate(d => addWeeks(d, 1))}
                                        themeColor={primaryColor}
                                    />
                                    <button className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline w-full sm:w-auto text-center" style={{ color: primaryColor }}>
                                        Download PDF
                                    </button>
                                </div>
                            }
                        >
                            <ScheduleGrid
                                type="timetable"
                                themeColor={primaryColor}
                                onCellClick={(day, hour) => setSelectedScheduleCell({ day, hour, type: 'timetable' })}
                                currentDate={scheduleDate}
                            />
                        </SectionCard>
                    </main>
                )}

                {/* ── Evaluation Tab ────────────────────────────────────────────── */}
                {activeTab === 'evaluation' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20 space-y-8">
                        {/* Header / Edit Controls */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div className="space-y-1">
                                <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Termly Evaluation</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    {isEditingEvaluation ? 'Editing Mode' : 'Review Mode'}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <select
                                    value={evaluationSession}
                                    onChange={(e) => setEvaluationSession(e.target.value)}
                                    className={cn(
                                        "px-4 py-2 rounded-xl text-xs font-bold focus:outline-none focus:border-primary transition-all bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300"
                                    )}
                                    style={{ '--tw-border-opacity': 1, '--primary': primaryColor } as any}
                                >
                                    {(sessionsData?.data || []).map((s: any) => (
                                        <option key={s.id} value={s.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{s.name}</option>
                                    ))}
                                </select>
                                <select
                                    value={evaluationTerm}
                                    onChange={(e) => setEvaluationTerm(e.target.value)}
                                    className={cn(
                                        "px-4 py-2 rounded-xl text-xs font-bold focus:outline-none focus:border-primary transition-all bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300"
                                    )}
                                    style={{ '--tw-border-opacity': 1, '--primary': primaryColor } as any}
                                >
                                    <option value="FIRST" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">First Term</option>
                                    <option value="SECOND" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Second Term</option>
                                    <option value="THIRD" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Third Term</option>
                                </select>

                                {!isEditingEvaluation && (
                                    <button
                                        onClick={() => setIsEditingEvaluation(true)}
                                        className="px-6 py-2.5 rounded-xl text-white text-[10px] font-black uppercase tracking-widest shadow-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 ml-2"
                                        style={{ backgroundColor: primaryColor }}
                                    >
                                        <Edit2 size={14} /> Edit Evaluation
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Affective Domain */}
                            <SectionCard title="Affective Domain (Character)">
                                <div className="space-y-4">
                                    {['attentiveness', 'honesty', 'neatness', 'politeness', 'punctuality', 'selfControl', 'obedience', 'reliability', 'responsibility', 'relationship'].map((trait) => (
                                        <div key={trait} className={cn(
                                            "flex items-center justify-between p-4 rounded-xl border transition-all",
                                            isEditingEvaluation ? "bg-slate-50 dark:bg-white/[0.02] border-slate-100 dark:border-white/5" : "bg-transparent border-transparent"
                                        )}>
                                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize">{trait.replace(/([A-Z])/g, ' $1').trim()}</p>
                                            <div className="flex gap-1">
                                                {[1, 2, 3, 4, 5].map((rating) => (
                                                    <button
                                                        key={rating}
                                                        onClick={() => isEditingEvaluation && handleEvaluationChange(trait, rating)}
                                                        disabled={!isEditingEvaluation}
                                                        className={cn(
                                                            "size-7 sm:size-8 rounded-full flex items-center justify-center text-[10px] font-black transition-all shrink-0",
                                                            (evaluationData as any)[trait] === rating
                                                                ? "text-white shadow-md border-transparent"
                                                                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-400",
                                                            isEditingEvaluation && (evaluationData as any)[trait] === rating && "scale-110",
                                                            !isEditingEvaluation && (evaluationData as any)[trait] !== rating && "opacity-30",
                                                            !isEditingEvaluation && "cursor-default"
                                                        )}
                                                        style={(evaluationData as any)[trait] === rating ? { backgroundColor: primaryColor } : {}}
                                                    >
                                                        {rating}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </SectionCard>

                            <div className="space-y-8">
                                {/* Psychomotor Skills */}
                                <SectionCard title="Psychomotor Skills">
                                    <div className="space-y-4">
                                        {['handlingTools', 'drawingPainting', 'handwriting', 'publicSpeaking', 'speechFluency', 'sportsGames'].map((trait) => (
                                            <div key={trait} className={cn(
                                                "flex items-center justify-between p-4 rounded-xl border transition-all",
                                                isEditingEvaluation ? "bg-slate-50 dark:bg-white/[0.02] border-slate-100 dark:border-white/5" : "bg-transparent border-transparent"
                                            )}>
                                                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize">{trait.replace(/([A-Z])/g, ' $1').trim()}</p>
                                                <div className="flex gap-1">
                                                    {[1, 2, 3, 4, 5].map((rating) => (
                                                        <button
                                                            key={rating}
                                                            onClick={() => isEditingEvaluation && handleEvaluationChange(trait, rating)}
                                                            disabled={!isEditingEvaluation}
                                                            className={cn(
                                                                "size-7 sm:size-8 rounded-full flex items-center justify-center text-[10px] font-black transition-all shrink-0",
                                                                (evaluationData as any)[trait] === rating
                                                                    ? "text-white shadow-md border-transparent"
                                                                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-400",
                                                                isEditingEvaluation && (evaluationData as any)[trait] === rating && "scale-110",
                                                                !isEditingEvaluation && (evaluationData as any)[trait] !== rating && "opacity-30",
                                                                !isEditingEvaluation && "cursor-default"
                                                            )}
                                                            style={(evaluationData as any)[trait] === rating ? { backgroundColor: primaryColor } : {}}
                                                        >
                                                            {rating}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </SectionCard>

                                {/* Remarks */}
                                <SectionCard title="Remarks">
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Class Teacher's Remark</label>
                                            <textarea
                                                rows={3}
                                                value={evaluationData.teacherRemark}
                                                onChange={(e) => isEditingEvaluation && handleEvaluationChange('teacherRemark', e.target.value)}
                                                readOnly={!isEditingEvaluation}
                                                placeholder={isEditingEvaluation ? "Enter remark here..." : "No remark"}
                                                className={cn(
                                                    "w-full p-4 rounded-xl text-sm resize-none transition-all",
                                                    isEditingEvaluation
                                                        ? "bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-1"
                                                        : "bg-transparent border-transparent px-0 py-2 text-slate-700 dark:text-slate-300 cursor-default focus:outline-none"
                                                )}
                                                style={isEditingEvaluation ? { '--tw-ring-color': primaryColor } as any : {}}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Principal's Remark</label>
                                            <textarea
                                                rows={3}
                                                value={evaluationData.principalRemark}
                                                onChange={(e) => isEditingEvaluation && handleEvaluationChange('principalRemark', e.target.value)}
                                                readOnly={!isEditingEvaluation}
                                                placeholder={isEditingEvaluation ? "Enter remark here..." : "No remark"}
                                                className={cn(
                                                    "w-full p-4 rounded-xl text-sm resize-none transition-all",
                                                    isEditingEvaluation
                                                        ? "bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-1"
                                                        : "bg-transparent border-transparent px-0 py-2 text-slate-700 dark:text-slate-300 cursor-default focus:outline-none"
                                                )}
                                                style={isEditingEvaluation ? { '--tw-ring-color': primaryColor } as any : {}}
                                            />
                                        </div>
                                    </div>
                                </SectionCard>

                                {/* Save Button */}
                                {isEditingEvaluation && (
                                    <div className="flex justify-end gap-4">
                                        <button
                                            onClick={() => setIsEditingEvaluation(false)}
                                            disabled={upsertEvaluationMutation.isPending}
                                            className="px-6 py-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-black uppercase tracking-widest text-[11px] transition-colors disabled:opacity-50"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSaveEvaluation}
                                            disabled={upsertEvaluationMutation.isPending}
                                            className="px-8 py-4 rounded-2xl text-white font-black uppercase tracking-widest text-[11px] shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                            style={{ backgroundColor: primaryColor }}
                                        >
                                            {upsertEvaluationMutation.isPending ? (
                                                <>
                                                    <Loader2 size={16} className="animate-spin" />
                                                    Saving...
                                                </>
                                            ) : (
                                                "Save Evaluation"
                                            )}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </main>
                )}

                {activeTab === 'final' && (
                    <StudentFinalResultsTab studentId={studentId} primaryColor={primaryColor} />
                )}

                {(activeTab === 'schools' || activeTab === 'session') && (
                    <StudentSchoolHistoryTab
                        studentId={studentId}
                        student={student as unknown as Record<string, unknown>}
                        primaryColor={primaryColor}
                    />
                )}

                {activeTab === 'analytics' && (
                    <main className="w-full px-4 sm:px-6 lg:px-12 mt-10 pb-20 space-y-8">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 md:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div className="space-y-3 max-w-3xl">
                                <div className="flex flex-wrap items-center gap-3">
                                    <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Session Analytics</h2>
                                    {sessionsData?.data?.length > 0 && (
                                        <span className="px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}>
                                            {(() => {
                                                const active = sessionsData.data.find((s: any) => s.isActive) || sessionsData.data[0];
                                                const termMap: Record<string, string> = { 'FIRST': 'First Term', 'SECOND': 'Second Term', 'THIRD': 'Third Term' };
                                                return `${active.name} · ${termMap[active.currentTerm] || active.currentTerm || 'Current Term'}`;
                                            })()}
                                        </span>
                                    )}
                                </div>
                                <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                    This dashboard visualizes the student's academic progress over time. It aggregates scores across different assessment types—such as assignments, quizzes, continuous assessments, and formal examinations—allowing you to easily identify performance trends, strengths, and areas needing improvement throughout the current academic period.
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
                            <TrendChart title="Assignment Trend" description="Tracks scores on all individual assignments over time. Use this to identify how well the student is keeping up with daily/weekly homework and short-term deliverables." data={analyticsData.assignment} themeColor="#8b5cf6" />
                            <TrendChart title="Quiz & Test Trend" description="Measures performance across pop quizzes and short tests. This highlights the student's ability to recall recently taught material and perform under lower-stakes testing conditions." data={analyticsData.quiz} themeColor="#0ea5e9" />
                            <TrendChart title="Continuous Assessment (CA)" description="Evaluates overall continuous assessment (CA) progress throughout the term. This combined metric reflects consistent effort, participation, and mid-term evaluations before the final exams." data={analyticsData.ca} themeColor="#f59e0b" />
                            <TrendChart title="Examination Trend" description="Highlights results from major formal examinations. This provides a clear picture of the student's performance under high-pressure, comprehensive testing environments at the end of the term." data={analyticsData.exam} themeColor={primaryColor} />
                        </div>

                        <div className="mt-12 space-y-6 pt-6 border-t border-slate-100 dark:border-slate-800/50">
                            <SectionCard
                                title="Overall Performance Trend"
                                info={`This chart provides a comprehensive, timeline-based view of the student's academic trajectory by aggregating all recorded assessments. It compares parallel trends across Assignments, Quizzes, Continuous Assessments, and Examinations, allowing you to easily spot correlations—such as whether strong homework grades translate to high exam scores. You are currently viewing data for the ${overallChartFilter === 'TERM' ? 'current term' : 'entire session'}${overallChartSubjectFilter !== 'ALL' ? `, specifically filtered for ${overallChartSubjectFilter}` : ' across all subjects'}.`}
                                headerAction={
                                    <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto mt-2 sm:mt-0">
                                        <select
                                            value={overallChartSubjectFilter}
                                            onChange={(e) => setOverallChartSubjectFilter(e.target.value)}
                                            className="px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer"
                                        >
                                            <option className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium" value="ALL">All Subjects</option>
                                            {Array.from(new Set(grades.map(g => g.subject).filter(Boolean))).sort().map(sub => (
                                                <option className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium" key={sub} value={sub}>{sub}</option>
                                            ))}
                                        </select>
                                        <div className="flex bg-slate-100 dark:bg-slate-800/50 rounded-xl p-1 border border-slate-200 dark:border-slate-700/50">
                                            <button
                                                onClick={() => setOverallChartFilter('TERM')}
                                                className={cn("px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all", overallChartFilter === 'TERM' ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200")}
                                            >
                                                Current Term
                                            </button>
                                            <button
                                                onClick={() => setOverallChartFilter('SESSION')}
                                                className={cn("px-4 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all", overallChartFilter === 'SESSION' ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200")}
                                            >
                                                Full Session
                                            </button>
                                        </div>
                                    </div>
                                }
                            >
                                <OverallPerformanceChart data={overallPerformanceLine} />
                            </SectionCard>
                        </div>
                    </main>
                )}

                <TranscriptModal
                    isOpen={isTranscriptModalOpen}
                    onClose={() => setIsTranscriptModalOpen(false)}
                    student={student}
                    school={{
                        name: settings?.schoolName || student?.school?.name || 'Academic Institution',
                        logo: settings?.logo
                    }}
                    grades={grades}
                    className={classNameLabel}
                    primaryColor={primaryColor}
                />

                <Dialog open={!!selectedScheduleCell} onOpenChange={() => setSelectedScheduleCell(null)}>
                    <DialogContent className="max-w-md rounded-[2.5rem] p-8 bg-white dark:bg-slate-900 border-none shadow-3xl">
                        <DialogHeader className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="size-14 rounded-2xl flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${primaryColor}12`, color: primaryColor }}>
                                    {selectedScheduleCell?.type === 'attendance' ? <UserCheck size={28} /> : <BookOpen size={28} />}
                                </div>
                                <div className="text-left">
                                    <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                        {selectedScheduleCell?.type === 'attendance' ? 'Attendance Details' : 'Class Session'}
                                    </DialogTitle>
                                    <DialogDescription className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                        {selectedScheduleCell?.day} · {selectedScheduleCell?.hour}
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>

                        <div className="mt-8 space-y-6">
                            {selectedScheduleCell?.type === 'attendance' ? (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Status</p>
                                            <p className="text-sm font-black text-emerald-500 uppercase">Present</p>
                                        </div>
                                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Check-in</p>
                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase">08:05 AM</p>
                                        </div>
                                    </div>
                                    <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-3">
                                        <div className="flex items-center gap-3">
                                            <div className="size-8 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=Admin`} alt="Admin" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-tight">Logged by Admin</p>
                                                <p className="text-[8px] font-bold text-slate-400 uppercase">Institutional Registry</p>
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium italic">
                                            "Automated biometric verification completed at main gate terminal."
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    <div className="p-6 rounded-3xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] font-black text-primary uppercase tracking-widest" style={{ color: primaryColor }}>Course Module</p>
                                            <span className="px-3 py-1 rounded-lg bg-primary/10 text-primary text-[8px] font-black uppercase tracking-widest" style={{ color: primaryColor, backgroundColor: `${primaryColor}15` }}>Core Subject</span>
                                        </div>
                                        <h4 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Advanced Mathematics</h4>
                                        <div className="grid grid-cols-2 gap-4 pt-2">
                                            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                                <MapPin size={14} className="text-slate-400" /> Building B, RM 402
                                            </div>
                                            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                                <Clock size={14} className="text-slate-400" /> 60 Minutes
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-white/5">
                                        <div className="size-10 rounded-xl bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
                                            <img src={`https://api.dicebear.com/7.x/initials/svg?seed=Teacher`} alt="Teacher" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-tight">Dr. Sarah Jenkins</p>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Lead Instructor</p>
                                        </div>
                                        <button className="size-10 rounded-xl bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center text-slate-400 hover:text-primary transition-colors">
                                            <Mail size={16} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mt-8">
                            <button
                                onClick={() => setSelectedScheduleCell(null)}
                                className="w-full h-14 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black uppercase tracking-[0.2em] text-[10px] shadow-2xl hover:scale-[1.02] active:scale-95 transition-all"
                            >
                                Dismiss Record
                            </button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* ── Edit Behaviour Profile Modal ────────────────────────────── */}
                <Dialog open={isEditProfileOpen} onOpenChange={setIsEditProfileOpen}>
                    <DialogContent className="max-w-lg rounded-[2.5rem] p-8 bg-white dark:bg-slate-900 border-none shadow-3xl overflow-y-auto max-h-[85vh] custom-scrollbar">
                        <DialogHeader className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="size-14 rounded-2xl flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${primaryColor}12`, color: primaryColor }}>
                                    <Award size={28} />
                                </div>
                                <div className="text-left">
                                    <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                        Edit Behaviour Profile
                                    </DialogTitle>
                                    <DialogDescription className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                        Update conduct score and manage student strengths
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>

                        <form onSubmit={handleSaveProfile} className="mt-8 space-y-6">
                            {/* Conduct Score */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Conduct Score (0-100)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={conductScore}
                                    onChange={(e) => setConductScore(parseInt(e.target.value) || 0)}
                                    className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-primary transition-colors"
                                    style={{ '--primary': primaryColor } as any}
                                />
                            </div>

                            {/* Current Strengths */}
                            <div className="space-y-4">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Current Strengths</label>
                                {strengths.length > 0 ? (
                                    <div className="space-y-3">
                                        {strengths.map((str, index) => {
                                            const Icon = STRENGTH_ICONS[str.icon] || Star
                                            return (
                                                <div key={index} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.01] border border-slate-100 dark:border-white/5">
                                                    <div className="flex gap-3 items-center">
                                                        <div className="size-8 rounded-xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-500">
                                                            <Icon size={14} />
                                                        </div>
                                                        <div>
                                                            <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{str.name}</p>
                                                            <p className="text-[9px] font-medium text-slate-400 mt-0.5 line-clamp-1">{str.description}</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveStrength(index)}
                                                        className="size-8 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors"
                                                    >
                                                        <Trash2 size={12} />
                                                    </button>
                                                </div>
                                            )
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest italic py-2">No strengths added yet.</p>
                                )}
                            </div>

                            {/* Add Strength Subform */}
                            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200/60 dark:border-white/5 space-y-4">
                                <p className="text-[9px] font-black text-slate-900 dark:text-white uppercase tracking-widest">Add New Strength</p>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Name</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Leadership"
                                            value={newStrengthName}
                                            onChange={(e) => setNewStrengthName(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-xs font-bold focus:outline-none"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Icon</label>
                                        <select
                                            value={newStrengthIcon}
                                            onChange={(e) => setNewStrengthIcon(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-xs font-bold focus:outline-none"
                                        >
                                            <option value="Star">Star</option>
                                            <option value="Award">Award</option>
                                            <option value="Heart">Heart</option>
                                            <option value="ShieldCheck">Shield</option>
                                            <option value="Users">Users</option>
                                            <option value="ThumbsUp">Thumbs Up</option>
                                            <option value="Smile">Smile</option>
                                            <option value="Activity">Activity</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Description</label>
                                    <textarea
                                        rows={2}
                                        placeholder="Describe this strength..."
                                        value={newStrengthDesc}
                                        onChange={(e) => setNewStrengthDesc(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-xs font-bold focus:outline-none resize-none"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAddStrength}
                                    className="w-full h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 hover:border-slate-300 text-slate-700 dark:text-slate-300 text-[9px] font-black uppercase tracking-widest shadow-sm flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-95 transition-all"
                                >
                                    <Plus size={12} /> Add to Profile
                                </button>
                            </div>

                            {/* Save Button */}
                            <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setIsEditProfileOpen(false)}
                                    className="flex-1 h-12 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black uppercase tracking-widest text-[9px] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={updateBehaviourProfileMutation.isPending}
                                    className="flex-1 h-12 rounded-xl text-white font-black uppercase tracking-widest text-[9px] shadow-lg hover:scale-[1.01] active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                                    style={{ backgroundColor: primaryColor }}
                                >
                                    {updateBehaviourProfileMutation.isPending ? 'Saving...' : 'Save Profile'}
                                </button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* ── Log Behaviour Alert Modal ─────────────────────────────── */}
                <Dialog open={isLogAlertOpen} onOpenChange={setIsLogAlertOpen}>
                    <DialogContent className="max-w-md rounded-[2.5rem] p-8 bg-white dark:bg-slate-900 border-none shadow-3xl">
                        <DialogHeader className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="size-14 rounded-2xl flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${primaryColor}12`, color: primaryColor }}>
                                    <ShieldAlert size={28} />
                                </div>
                                <div className="text-left">
                                    <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                        Log Behaviour Alert
                                    </DialogTitle>
                                    <DialogDescription className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                        Record a new warning or danger alert
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>

                        <form onSubmit={handleCreateAlert} className="mt-8 space-y-6">
                            {/* Alert Type */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Alert Type</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setAlertType('WARNING')}
                                        className={cn(
                                            "h-12 rounded-xl font-black uppercase tracking-widest text-[9px] border transition-all",
                                            alertType === 'WARNING'
                                                ? "bg-amber-500/10 text-amber-500 border-amber-500/30 shadow-sm"
                                                : "bg-slate-50 dark:bg-white/[0.01] border-slate-100 dark:border-white/5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Warning
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAlertType('DANGER')}
                                        className={cn(
                                            "h-12 rounded-xl font-black uppercase tracking-widest text-[9px] border transition-all",
                                            alertType === 'DANGER'
                                                ? "bg-rose-500/10 text-rose-500 border-rose-500/30 shadow-sm"
                                                : "bg-slate-50 dark:bg-white/[0.01] border-slate-100 dark:border-white/5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Danger
                                    </button>
                                </div>
                            </div>

                            {/* Title */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Title</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Talking in Lecture"
                                    value={alertTitle}
                                    onChange={(e) => setAlertTitle(e.target.value)}
                                    className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-primary transition-colors"
                                    style={{ '--primary': primaryColor } as any}
                                    required
                                />
                            </div>

                            {/* Description */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</label>
                                <textarea
                                    rows={3}
                                    placeholder="Provide context and details..."
                                    value={alertDesc}
                                    onChange={(e) => setAlertDesc(e.target.value)}
                                    className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-primary transition-colors resize-none"
                                    style={{ '--primary': primaryColor } as any}
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setIsLogAlertOpen(false)}
                                    className="flex-1 h-12 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black uppercase tracking-widest text-[9px] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createBehaviourAlertMutation.isPending}
                                    className="flex-1 h-12 rounded-xl text-white font-black uppercase tracking-widest text-[9px] shadow-lg hover:scale-[1.01] active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                                    style={{ backgroundColor: primaryColor }}
                                >
                                    {createBehaviourAlertMutation.isPending ? 'Logging...' : 'Log Alert'}
                                </button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* ── Edit Behaviour Alert Modal ─────────────────────────────── */}
                <Dialog open={isEditAlertOpen} onOpenChange={setIsEditAlertOpen}>
                    <DialogContent className="max-w-md rounded-[2.5rem] p-8 bg-white dark:bg-slate-900 border-none shadow-3xl">
                        <DialogHeader className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="size-14 rounded-2xl flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${primaryColor}12`, color: primaryColor }}>
                                    <Edit2 size={28} />
                                </div>
                                <div className="text-left">
                                    <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                        Edit Behaviour Alert
                                    </DialogTitle>
                                    <DialogDescription className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                        Modify alert information
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>

                        <form onSubmit={handleUpdateAlert} className="mt-8 space-y-6">
                            {/* Alert Type */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Alert Type</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setAlertType('WARNING')}
                                        className={cn(
                                            "h-12 rounded-xl font-black uppercase tracking-widest text-[9px] border transition-all",
                                            alertType === 'WARNING'
                                                ? "bg-amber-500/10 text-amber-500 border-amber-500/30 shadow-sm"
                                                : "bg-slate-50 dark:bg-white/[0.01] border-slate-100 dark:border-white/5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Warning
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAlertType('DANGER')}
                                        className={cn(
                                            "h-12 rounded-xl font-black uppercase tracking-widest text-[9px] border transition-all",
                                            alertType === 'DANGER'
                                                ? "bg-rose-500/10 text-rose-500 border-rose-500/30 shadow-sm"
                                                : "bg-slate-50 dark:bg-white/[0.01] border-slate-100 dark:border-white/5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        )}
                                    >
                                        Danger
                                    </button>
                                </div>
                            </div>

                            {/* Title */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Title</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Talking in Lecture"
                                    value={alertTitle}
                                    onChange={(e) => setAlertTitle(e.target.value)}
                                    className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-primary transition-colors"
                                    style={{ '--primary': primaryColor } as any}
                                    required
                                />
                            </div>

                            {/* Description */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</label>
                                <textarea
                                    rows={3}
                                    placeholder="Provide context and details..."
                                    value={alertDesc}
                                    onChange={(e) => setAlertDesc(e.target.value)}
                                    className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-primary transition-colors resize-none"
                                    style={{ '--primary': primaryColor } as any}
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setIsEditAlertOpen(false)}
                                    className="flex-1 h-12 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black uppercase tracking-widest text-[9px] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={updateBehaviourAlertMutation.isPending}
                                    className="flex-1 h-12 rounded-xl text-white font-black uppercase tracking-widest text-[9px] shadow-lg hover:scale-[1.01] active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                                    style={{ backgroundColor: primaryColor }}
                                >
                                    {updateBehaviourAlertMutation.isPending ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* ── Remove Behaviour Alert Modal ───────────────────────────── */}
                <Dialog open={isDeleteAlertOpen} onOpenChange={setIsDeleteAlertOpen}>
                    <DialogContent className="max-w-md rounded-[2.5rem] p-8 bg-white dark:bg-slate-900 border-none shadow-3xl">
                        <DialogHeader className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="size-14 rounded-2xl flex items-center justify-center shrink-0 bg-rose-500/10 text-rose-500">
                                    <Trash2 size={28} />
                                </div>
                                <div className="text-left">
                                    <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                        Remove Alert
                                    </DialogTitle>
                                    <DialogDescription className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                        Delete conduct timeline entry
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>

                        <div className="mt-8 space-y-6">
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                Are you sure you want to remove the behavior alert <strong className="text-slate-800 dark:text-white">"{selectedAlert?.title}"</strong>? This action is permanent and cannot be undone.
                            </p>

                            <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-white/5">
                                <button
                                    onClick={() => setIsDeleteAlertOpen(false)}
                                    className="flex-1 h-12 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black uppercase tracking-widest text-[9px] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteAlert}
                                    disabled={deleteBehaviourAlertMutation.isPending}
                                    className="flex-1 h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-widest text-[9px] shadow-lg hover:scale-[1.01] active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                                >
                                    {deleteBehaviourAlertMutation.isPending ? 'Removing...' : 'Remove Alert'}
                                </button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* ── Exit Student Modal ───────────────────────────────────────────── */}
                <ExitStudentModal
                    isOpen={isExitModalOpen}
                    onClose={() => setIsExitModalOpen(false)}
                    studentId={studentId}
                    studentName={name}
                />
                {/* ── Graduate Student Modal ───────────────────────────────────────── */}
                <GraduateStudentModal
                    isOpen={isGraduateModalOpen}
                    onClose={() => setIsGraduateModalOpen(false)}
                    studentId={studentId}
                    studentName={name}
                    studentAvatar={avatar}
                    studentCode={studentCode}
                    classNameLabel={classNameLabel}
                    isAlreadyGraduated={isGraduated}
                    onRequestUngraduate={() => {
                        setIsGraduateModalOpen(false)
                        setIsUngraduateModalOpen(true)
                    }}
                />
                {/* ── Ungraduate Student Modal ─────────────────────────────────────── */}
                <UngraduateStudentModal
                    isOpen={isUngraduateModalOpen}
                    onClose={() => setIsUngraduateModalOpen(false)}
                    studentId={studentId}
                    studentName={name}
                    studentAvatar={avatar}
                    studentCode={studentCode}
                    schoolId={schoolId}
                    previousClassId={previousGraduatedClassId}
                    previousClassName={previousGraduatedClassName}
                />
                {/* ── Promote Student Modal ─────────────────────────────────────────── */}
                <PromoteStudentModal
                    isOpen={isPromoteModalOpen}
                    onClose={() => setIsPromoteModalOpen(false)}
                    studentId={studentId}
                    studentName={name}
                    studentAvatar={avatar}
                    studentCode={studentCode}
                    currentClass={studentClass ? {
                        id: studentClass.id,
                        name: studentClass.name,
                        section: studentClass.section,
                        level: (studentClass as { level?: string }).level,
                    } : null}
                    schoolId={schoolId}
                    primaryColor={primaryColor}
                />
                {/* History Details Modal */}
                <HistoryDetailsModal
                    isOpen={isHistoryModalOpen}
                    onClose={() => setIsHistoryModalOpen(false)}
                    eventData={selectedHistoryEvent}
                    primaryColor={primaryColor}
                />
            </div>
        </TooltipProvider>
    )
}
