"use client"
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { X } from 'lucide-react';

const OurStory: React.FC = () => {
    const [isCeoImageOpen, setIsCeoImageOpen] = useState(false);

    useEffect(() => {
        if (!isCeoImageOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsCeoImageOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isCeoImageOpen]);

    return (
        <section className="py-24 bg-white dark:bg-slate-950 overflow-hidden font-['Lexend']">
            <div className="max-w-[1440px] mx-auto px-6">
                <div className="grid lg:grid-cols-2 gap-16 items-center">

                    {/* Left: Bento Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            className="col-span-2 rounded-[2rem] overflow-hidden h-[300px]"
                        >
                            <img
                                src="/about/classrooom 2.jpeg"
                                alt="Teachers meeting"
                                className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                            />
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                            className="bg-blue-500 rounded-[2rem] p-8 flex flex-col items-center justify-center text-center h-[240px]"
                        >
                            <div className="w-10 h-10 bg-blue-950 rounded-full flex items-center justify-center mb-4">
                                <span className="material-symbols-outlined text-blue-500 text-sm">check</span>
                            </div>
                            <h3 className="text-4xl font-bold text-blue-950 mb-2">5K+</h3>
                            <p className="text-blue-950/80 text-sm font-semibold max-w-[120px]">Active Schools Enrolled</p>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.2 }}
                            className="rounded-[2rem] overflow-hidden h-[240px]"
                        >
                            <img
                                src="/about/about user 1.jpeg"
                                alt="Students"
                                className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                            />
                        </motion.div>
                    </div>

                    {/* Right: Text and Content */}
                    <div>
                        <div className="flex items-center gap-2 mb-4">
                            <span className="material-symbols-outlined text-sm">star</span>
                            <span className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Who We are?</span>
                        </div>
                        <h2 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-6 leading-[1.1]">
                            Comprehensive solution for educational excellence
                        </h2>
                        <p className="text-slate-600 dark:text-slate-400 mb-10 text-base font-medium leading-relaxed">
                            Discover innovative management strategies that help schools improve operations, increase profitability, and achieve long-term growth in a competitive academic landscape all over the world.
                        </p>

                        <div className="flex flex-wrap items-center gap-6 mb-12">
                            <Link href="/signup">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    className="border-2 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white pl-6 pr-2 py-2 rounded-full font-bold transition-all flex items-center gap-4 group cursor-pointer"
                                >
                                    Get Started
                                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-blue-950 group-hover:rotate-45 transition-transform">
                                        <span className="material-symbols-outlined text-lg">arrow_forward</span>
                                    </div>
                                </motion.button>
                            </Link>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCeoImageOpen(true)}
                                    aria-label="Expand Patricia Gbadegeshin portrait"
                                    title="Click to expand photo"
                                    className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 cursor-pointer group"
                                >
                                    <img
                                        src="/image/director.jpg"
                                        alt="Patricia Gbadegeshin - CEO of Qefas Hub"
                                        className="w-12 h-12 rounded-full object-cover object-top ring-2 ring-transparent group-hover:ring-blue-500 group-hover:scale-105 transition-all"
                                    />
                                </button>
                                <div>
                                    <p className="text-slate-900 dark:text-white font-bold">Patricia Gbadegeshin</p>
                                    <p className="text-slate-500 text-xs font-semibold">CEO of Qefas Hub</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-[#FDFBF7] dark:bg-slate-900 rounded-[1.5rem] p-6">
                                <div className="flex text-yellow-400 text-sm mb-2">
                                    {[1, 2, 3, 4, 5].map(i => <span key={i}>★</span>)}
                                </div>
                                <div className="flex items-end gap-1 mb-2">
                                    <h4 className="text-4xl font-bold text-slate-900 dark:text-white leading-none">4.9</h4>
                                    <span className="text-sm text-slate-500 font-bold">/5.0</span>
                                </div>
                                <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">Avg. clients ratings</p>
                            </div>

                            <div className="bg-[#FDFBF7] dark:bg-slate-900 rounded-[1.5rem] p-6">
                                <p className="text-sm font-bold text-slate-900 dark:text-white mb-4">Premium features</p>
                                <div className="flex flex-wrap gap-2">
                                    {["ADVISING", "GRADING", "TIMETABLES", "PAYMENTS"].map((skill, i) => (
                                        <span key={i} className="text-[10px] font-bold text-slate-500 bg-white dark:bg-slate-800 px-2 py-1 rounded">
                                            {skill}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            <AnimatePresence>
                {isCeoImageOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsCeoImageOpen(false)}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 sm:p-6"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Patricia Gbadegeshin - CEO of Qefas Hub"
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={(e) => e.stopPropagation()}
                            className="relative max-w-2xl w-full bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200/20 dark:border-slate-800"
                        >
                            <button
                                type="button"
                                onClick={() => setIsCeoImageOpen(false)}
                                aria-label="Close expanded photo"
                                className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
                                <img
                                    src="/image/director.jpg"
                                    alt="Patricia Gbadegeshin - CEO of Qefas Hub"
                                    className="w-full h-full max-h-[75vh] object-contain"
                                />
                            </div>
                            <div className="px-6 py-4 flex items-center justify-between bg-white dark:bg-slate-900">
                                <div>
                                    <p className="text-slate-900 dark:text-white font-bold text-base">Patricia Gbadegeshin</p>
                                    <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">CEO of Qefas Hub</p>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
};

export default OurStory;
