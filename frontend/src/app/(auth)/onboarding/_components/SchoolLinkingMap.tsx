"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, QrCode, ShieldCheck, UserRound, Users } from 'lucide-react';

/**
 * Admin onboarding, step 3 (Staff & Students): a map of who links to the
 * school and how. Admins, teachers and students join with the school code;
 * parents link to a student with the student's code.
 *
 * Desktop: cards around the school code, joined by lines drawn in an SVG that
 * shares the container's 760 x 440 coordinate space. Mobile: a stacked list.
 */

type Node = {
    key: string;
    label: string;
    sub: string;
    icon: React.ElementType;
    /** Card box in the 760 x 440 space. */
    x: number;
    y: number;
    tone: 'blue' | 'orange';
};

const W = 760;
const H = 440;
const CARD_W = 220;
const CARD_H = 80;
const CENTER = { x: 380, y: 210 };

const NODES: Node[] = [
    { key: 'admins', label: 'Admins', sub: 'Join Existing School + code', icon: ShieldCheck, x: 0, y: 20, tone: 'blue' },
    { key: 'teachers', label: 'Teachers', sub: 'Code, QR code or invite link', icon: BookOpen, x: W - CARD_W, y: 20, tone: 'blue' },
    { key: 'students', label: 'Students', sub: 'Code, QR code or invite link', icon: Users, x: 0, y: 330, tone: 'blue' },
    { key: 'parents', label: 'Parents', sub: "Link with their child's code", icon: UserRound, x: W - CARD_W, y: 330, tone: 'orange' },
];

const pct = (v: number, total: number) => `${(v / total) * 100}%`;

const toneClasses = {
    blue: {
        card: 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800',
        icon: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400',
    },
    orange: {
        card: 'bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/30',
        icon: 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400',
    },
};

function NodeCard({ node, className = '', style }: { node: Node; className?: string; style?: React.CSSProperties }) {
    const Icon = node.icon;
    const tone = toneClasses[node.tone];
    return (
        <div className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${tone.card} ${className}`} style={style}>
            <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}>
                <Icon className="size-5" />
            </div>
            <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white leading-tight">{node.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{node.sub}</p>
            </div>
        </div>
    );
}

function SchoolCodeChip({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
    return (
        <div
            className={`flex items-center gap-3.5 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 px-5 py-4 text-white shadow-xl shadow-blue-600/30 ${className}`}
            style={style}
        >
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <QrCode className="size-7" />
            </div>
            <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-200">School code</p>
                <p className="text-lg font-black leading-tight">Your school</p>
                <p className="text-xs text-blue-100">from your Linking Hub</p>
            </div>
        </div>
    );
}

export default function SchoolLinkingMap() {
    const lineFrom = (n: Node) => ({
        x: n.x + CARD_W / 2,
        y: n.y < CENTER.y ? n.y + CARD_H : n.y,
    });
    const linked = NODES.filter((n) => n.key !== 'parents');
    const students = NODES.find((n) => n.key === 'students')!;
    const parents = NODES.find((n) => n.key === 'parents')!;

    return (
        <div className="bg-white dark:bg-slate-950 p-6 sm:p-8 rounded-2xl border border-slate-100 dark:border-slate-800/50 mt-6">
            <div className="mb-6">
                <h4 className="font-bold text-slate-900 dark:text-white text-lg">How everyone links to your school</h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    One school code connects your team and students. Parents link through their child.
                </p>
            </div>

            {/* Desktop / tablet: connected map */}
            <div className="relative hidden sm:block w-full max-w-3xl mx-auto" style={{ aspectRatio: `${W} / ${H}` }}>
                <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
                    {linked.map((n, i) => {
                        const p = lineFrom(n);
                        return (
                            <motion.line
                                key={n.key}
                                x1={p.x}
                                y1={p.y}
                                x2={CENTER.x}
                                y2={CENTER.y}
                                className="stroke-blue-500/60"
                                strokeWidth={2}
                                initial={{ pathLength: 0 }}
                                whileInView={{ pathLength: 1 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.6, delay: 0.3 + i * 0.2 }}
                            />
                        );
                    })}
                    <motion.line
                        x1={students.x + CARD_W}
                        y1={students.y + CARD_H / 2}
                        x2={parents.x}
                        y2={parents.y + CARD_H / 2}
                        className="stroke-orange-500"
                        strokeWidth={2}
                        strokeDasharray="6 6"
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: 1.2 }}
                    />
                </svg>

                <motion.div
                    className="absolute"
                    style={{ left: pct(CENTER.x - 150, W), top: pct(CENTER.y - 52, H), width: pct(300, W) }}
                    initial={{ opacity: 0, scale: 0.85 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4 }}
                >
                    <SchoolCodeChip />
                </motion.div>

                <motion.p
                    className="absolute text-center text-xs text-slate-500 dark:text-slate-400"
                    style={{ left: pct(CENTER.x - 170, W), top: pct(CENTER.y + 62, H), width: pct(340, W) }}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.9 }}
                >
                    You accept each request on the Team page
                </motion.p>

                {NODES.map((n, i) => (
                    <motion.div
                        key={n.key}
                        className="absolute"
                        style={{ left: pct(n.x, W), top: pct(n.y, H), width: pct(CARD_W, W) }}
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: n.key === 'parents' ? 1.2 : 0.2 + i * 0.2 }}
                    >
                        <NodeCard node={n} />
                    </motion.div>
                ))}

                <motion.span
                    className="absolute -translate-x-1/2 text-xs font-bold text-orange-600 dark:text-orange-400"
                    style={{ left: pct(CENTER.x, W), top: pct(students.y + CARD_H / 2 + 10, H) }}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 1.3 }}
                >
                    student code
                </motion.span>
            </div>

            {/* Mobile: stacked */}
            <div className="sm:hidden space-y-3">
                <SchoolCodeChip />
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">Joins with the school code:</p>
                {linked.map((n) => (
                    <NodeCard key={n.key} node={n} />
                ))}
                <p className="text-xs font-bold text-orange-600 dark:text-orange-400 text-center">Links with a student code:</p>
                <NodeCard node={parents} />
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">You accept each request on the Team page.</p>
            </div>
        </div>
    );
}
