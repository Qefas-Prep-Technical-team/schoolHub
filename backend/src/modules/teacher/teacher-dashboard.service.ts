import { LinkEntityType, LinkStatus, LinkType, Prisma } from "@prisma/client";
import prisma from "../../config/database";

/**
 * Get settings for a teacher
 */
export const getTeacherSettingsService = async (teacherId: string) => {
    const teacher = await prisma.teacher.findUnique({
        where: { id: teacherId },
        select: { settings: true },
    });
    return (teacher?.settings as any) || {};
};

/**
 * Update settings for a teacher
 */
export const updateTeacherSettingsService = async (teacherId: string, settings: any) => {
    const teacher = await prisma.teacher.update({
        where: { id: teacherId },
        data: { settings },
        select: { settings: true },
    });
    return teacher.settings;
};

/**
 * Fetch dashboard stats for a teacher, optionally filtered by school
 */
export const getTeacherDashboardStatsService = async (teacherId: string, schoolId?: string) => {
    // 1. Get classes assigned to the teacher (Core dependency for other queries)
    const classTeachers = await prisma.classTeacher.findMany({
        where: {
            teacherId,
            ...(schoolId ? { class: { schoolId } } : {}),
        },
        select: {
            classId: true,
            class: { select: { name: true, schoolId: true } }
        },
    });

    const assignedClassIds = classTeachers.map((ct) => ct.classId);
    const classNames = classTeachers.map((ct) => ct.class?.name).filter(Boolean) as string[];

    // Also include classes where the teacher has direct timetable period assignments in this school
    const directPeriodClasses = await prisma.timetablePeriod.findMany({
        where: {
            teacherId,
            ...(schoolId ? { class: { schoolId } } : {})
        },
        select: {
            classId: true,
            class: { select: { name: true } }
        },
        distinct: ['classId']
    });

    directPeriodClasses.forEach((d) => {
        if (d.classId && !assignedClassIds.includes(d.classId)) {
            assignedClassIds.push(d.classId);
            if (d.class?.name && !classNames.includes(d.class.name)) {
                classNames.push(d.class.name);
            }
        }
    });

    const totalClasses = assignedClassIds.length;

    // Calculate Session
    let currentSession = "Session Not Set";
    let sessionSchoolId = schoolId;

    if (!sessionSchoolId && assignedClassIds.length > 0) {
        // We can't await prisma here without moving it outside, but we can just use Prisma here since it's an async function
        const firstClass = await prisma.class.findUnique({ where: { id: assignedClassIds[0] }, select: { schoolId: true } });
        sessionSchoolId = firstClass?.schoolId || undefined;
    }

    if (sessionSchoolId) {
        // First try to get the active session
        let session = await prisma.session.findFirst({
            where: { schoolId: sessionSchoolId, isActive: true },
            select: { name: true, currentTerm: true }
        });

        // Fallback: If no active session, just grab the most recent one
        if (!session) {
            session = await prisma.session.findFirst({
                where: { schoolId: sessionSchoolId },
                orderBy: { createdAt: 'desc' },
                select: { name: true, currentTerm: true }
            });
        }

        if (session) {
            currentSession = `${session.name} - ${session.currentTerm?.replace('_', ' ') || 'Term'}`;
        }
    }

    if (totalClasses === 0) {
        return {
            stats: { totalClasses: 0, classNames: [], subjectNames: [], totalStudents: 0, upcomingLessons: 0, averagePerformance: 0, attendanceRate: 0, session: currentSession },
            performanceMetrics: { topStudents: [], distribution: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 } },
            recentExams: [],
            recentAssignments: [],
            todaySchedule: []
        };
    }

    // 2. Aggregate in the database instead of loading every grade/attendance row
    const [
        enrollmentCount,
        gradeTotalsByStudent,
        recentGrades,
        attendanceByStatus
    ] = await Promise.all([
        prisma.classEnrollment.count({
            where: { classId: { in: assignedClassIds } },
        }),

        // Per-student score/maxMarks totals (top students + overall average)
        prisma.grade.groupBy({
            by: ["studentId"],
            where: { classId: { in: assignedClassIds } },
            _sum: { score: true, maxMarks: true },
        }),

        // Grade distribution only uses the 200 most recent grades
        prisma.grade.findMany({
            where: { classId: { in: assignedClassIds } },
            select: { score: true, maxMarks: true },
            orderBy: { createdAt: "desc" },
            take: 200,
        }),

        prisma.attendance.groupBy({
            by: ["status"],
            where: {
                classId: { in: assignedClassIds },
                date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
            },
            _count: { _all: true },
        })
    ]);

    let totalAttendance = 0;
    let presentCount = 0;
    attendanceByStatus.forEach(a => {
        totalAttendance += a._count._all;
        if (a.status === "present" || (a.status as any) === "PRESENT") presentCount += a._count._all;
    });
    const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

    // 4. Process Performance
    let totalScore = 0;
    let totalMaxMarks = 0;
    const studentMap = new Map<string, { score: number; maxMarks: number }>();

    gradeTotalsByStudent.forEach(g => {
        const score = g._sum.score || 0;
        const maxMarks = g._sum.maxMarks || 0;
        totalScore += score;
        totalMaxMarks += maxMarks;
        studentMap.set(g.studentId, { score, maxMarks });
    });

    let averageScore = 0;
    if (totalMaxMarks > 0) {
        averageScore = Math.round((totalScore / totalMaxMarks) * 100);
    }

    // Calculate Today's Schedule Data Setup
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const currentDayIndex = new Date().getDay();
    const currentDayStr = days[currentDayIndex];

    // Batch 2: Lists and Detailed Data
    const [
        recentExams,
        rawSchedule,
        teacherSubjects,
        recentAssignments
    ] = await Promise.all([
        prisma.exam.findMany({
            where: {
                classId: { in: assignedClassIds },
                ...(schoolId ? { schoolId } : {}),
            },
            take: 5,
            orderBy: { createdAt: "desc" },
            include: { class: { select: { name: true } }, subject: { select: { name: true } } },
        }),

        prisma.timetablePeriod.findMany({
            where: {
                OR: [
                    { classId: { in: assignedClassIds } },
                    { teacherId }
                ],
                day: currentDayStr
            },
            include: {
                class: { select: { name: true } },
                subject: { select: { name: true } },
                teacher: { select: { id: true, name: true } }
            },
            orderBy: {
                startTime: 'asc'
            }
        }),

        prisma.teacherSubject.findMany({
            where: {
                teacherId,
                ...(schoolId ? { OR: [{ schoolId }, { schoolId: null }] } : {})
            },
            include: { subject: { select: { id: true, name: true } } }
        }),

        prisma.assignment.findMany({
            where: {
                classId: { in: assignedClassIds },
            },
            take: 10,
            orderBy: { createdAt: "desc" },
        })
    ]);

    // If today is a weekend and no periods exist, fallback to Monday schedule for upcoming preview
    let schedulePeriods = rawSchedule;
    if (schedulePeriods.length === 0 && (currentDayStr === "Saturday" || currentDayStr === "Sunday")) {
        schedulePeriods = await prisma.timetablePeriod.findMany({
            where: {
                OR: [
                    { classId: { in: assignedClassIds } },
                    { teacherId }
                ],
                day: "Monday"
            },
            include: {
                class: { select: { name: true } },
                subject: { select: { name: true } },
                teacher: { select: { id: true, name: true } }
            },
            orderBy: {
                startTime: 'asc'
            }
        });
    }

    // 5. Process Distribution
    const distribution = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
    // recentGrades is already the 200 most recent grades (createdAt desc)
    recentGrades.forEach((g) => {
        if (g.maxMarks > 0) {
            const avg = (g.score / g.maxMarks) * 100;
            if (avg >= 70) distribution.A++;
            else if (avg >= 60) distribution.B++;
            else if (avg >= 50) distribution.C++;
            else if (avg >= 45) distribution.D++;
            else if (avg >= 40) distribution.E++;
            else distribution.F++;
        }
    });

    // 6. Process Top Students (Fetch minimal info for top candidates)
    const topStudentStats = Array.from(studentMap.entries())
        .map(([studentId, data]) => ({ studentId, score: data.score, maxMarks: data.maxMarks }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);

    const topStudentIds = topStudentStats.map(s => s.studentId);
    const topStudents = await prisma.student.findMany({
        where: { id: { in: topStudentIds } },
        select: { id: true, name: true, profileImage: true, studentCode: true },
    });
    const dbStudentMap = new Map(topStudents.map(s => [s.id, s]));

    const topStudentsWithInfo = topStudentStats.map((s) => {
        const student = dbStudentMap.get(s.studentId);
        return {
            id: s.studentId,
            name: student?.name || "Unknown",
            studentCode: student?.studentCode || "N/A",
            image: student?.profileImage,
            average: s.maxMarks && s.maxMarks > 0 ? Math.round((s.score || 0) / s.maxMarks * 100) : 0,
        };
    });

    // 7. Process Timeline / Daily Agenda (Focused on teacher's subjects + shows Free when not teaching)
    const teacherSubjectIds = new Set(teacherSubjects.map(ts => ts.subjectId).filter(Boolean));
    const teacherSubjectNames = new Set(
        teacherSubjects.map(ts => ts.subject?.name?.toLowerCase().trim()).filter(Boolean) as string[]
    );

    // Also include any subjects directly assigned to this teacher on timetable periods
    schedulePeriods.forEach(p => {
        if (p.teacherId === teacherId) {
            if (p.subjectId) teacherSubjectIds.add(p.subjectId);
            if (p.subject?.name) teacherSubjectNames.add(p.subject.name.toLowerCase().trim());
        }
    });

    const parseMins = (timeStr: string) => {
        const [h, m] = (timeStr || "00:00").split(':').map(Number);
        return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
    };

    // Group periods across all assigned classes by standardized time slot
    interface SlotGroup {
        startTime: string;
        endTime: string;
        startMins: number;
        endMins: number;
        periods: typeof schedulePeriods;
    }

    const timeSlotMap = new Map<string, SlotGroup>();

    schedulePeriods.forEach(p => {
        if (!p.startTime || !p.endTime) return;
        const start = p.startTime.trim();
        const end = p.endTime.trim();
        const key = `${start}-${end}`;

        if (!timeSlotMap.has(key)) {
            timeSlotMap.set(key, {
                startTime: start,
                endTime: end,
                startMins: parseMins(start),
                endMins: parseMins(end),
                periods: []
            });
        }
        timeSlotMap.get(key)!.periods.push(p);
    });

    const sortedSlots = Array.from(timeSlotMap.values()).sort((a, b) => a.startMins - b.startMins);

    interface ScheduleOutputItem {
        id: string;
        time: string;
        title: string;
        subject: string;
        className: string;
        type: 'class' | 'break' | 'free';
        room: string;
        startTime: string;
        endTime: string;
        isFree: boolean;
    }

    const todaySchedule: ScheduleOutputItem[] = [];
    const activeTeachingIntervals: { start: number; end: number }[] = [];

    // Pass 1: Identify all slots where teacher is actively taking a subject
    sortedSlots.forEach(slot => {
        const teachingPeriod = slot.periods.find(p => {
            if (p.isBreak) return false;
            // Explicitly assigned to this teacher
            if (p.teacherId === teacherId) return true;
            // Assigned to teacher's class and matches teacher's subject (and not assigned to another teacher)
            if (!p.teacherId && assignedClassIds.includes(p.classId)) {
                if (p.subjectId && teacherSubjectIds.has(p.subjectId)) return true;
                if (p.subject?.name && teacherSubjectNames.has(p.subject.name.toLowerCase().trim())) return true;
            }
            return false;
        });

        if (teachingPeriod) {
            activeTeachingIntervals.push({ start: slot.startMins, end: slot.endMins });
            todaySchedule.push({
                id: teachingPeriod.id,
                time: `${slot.startTime} - ${slot.endTime}`,
                title: `${teachingPeriod.subject?.name || "Subject"} - ${teachingPeriod.class?.name || "Class"}`,
                subject: teachingPeriod.subject?.name || "Subject",
                className: teachingPeriod.class?.name || "Class",
                type: 'class',
                room: teachingPeriod.room || "Classroom",
                startTime: slot.startTime,
                endTime: slot.endTime,
                isFree: false
            });
        }
    });

    // Pass 2: Fill in school breaks and free periods
    sortedSlots.forEach(slot => {
        // Skip if teacher is already actively teaching during this time
        const isAlreadyTeaching = activeTeachingIntervals.some(
            interval => Math.max(interval.start, slot.startMins) < Math.min(interval.end, slot.endMins)
        );
        if (isAlreadyTeaching) return;

        // Check if period is a designated school break
        const breakPeriod = slot.periods.find(p => p.isBreak);
        if (breakPeriod) {
            todaySchedule.push({
                id: breakPeriod.id,
                time: `${slot.startTime} - ${slot.endTime}`,
                title: breakPeriod.breakLabel || "Break Time",
                subject: breakPeriod.breakLabel || "Recess / Break",
                className: "Break",
                type: 'break',
                room: "Campus / Grounds",
                startTime: slot.startTime,
                endTime: slot.endTime,
                isFree: false
            });
            return;
        }

        // Teacher has no teaching commitment during this period across their assigned classes: Free period
        todaySchedule.push({
            id: `free-${slot.startTime}-${slot.endTime}`,
            time: `${slot.startTime} - ${slot.endTime}`,
            title: "Free Period",
            subject: "Free Period",
            className: "Free",
            type: 'free',
            room: "Staff Room / Office",
            startTime: slot.startTime,
            endTime: slot.endTime,
            isFree: true
        });
    });

    // Sort final schedule chronologically
    todaySchedule.sort((a, b) => parseMins(a.startTime) - parseMins(b.startTime));

    const subjectNames = Array.from(new Set(teacherSubjects.map(ts => ts.subject?.name).filter(Boolean))) as string[];
    todaySchedule.forEach(s => {
        if (s.type === 'class' && s.subject && !subjectNames.includes(s.subject)) {
            subjectNames.push(s.subject);
        }
    });

    const classMap = new Map(classTeachers.map(ct => [ct.classId, ct.class?.name]));

    // 8. Fetch Connected School Grading System & Profile
    let schoolGradingSystem: any = null;
    const effectiveTargetSchoolId = schoolId || (classTeachers[0]?.class?.schoolId ?? null);
    if (effectiveTargetSchoolId) {
        const schoolRecord = await prisma.school.findUnique({
            where: { id: effectiveTargetSchoolId },
            select: {
                id: true,
                name: true,
                gradingSystem: true,
                logo: true,
                address: true,
                phone: true,
                schoolEmail: true,
            }
        });
        if (schoolRecord) {
            schoolGradingSystem = schoolRecord.gradingSystem;
        }
    }

    return {
        schoolGradingSystem,
        stats: {
            totalClasses,
            classNames,
            subjectNames,
            totalStudents: enrollmentCount,
            upcomingLessons: todaySchedule.filter(s => s.type === 'class').length,
            averagePerformance: averageScore,
            attendanceRate,
            session: currentSession,
        },
        performanceMetrics: {
            topStudents: topStudentsWithInfo.sort((a, b) => b.average - a.average || 0).slice(0, 5),
            distribution,
        },
        recentExams: recentExams.map((exam) => ({
            id: exam.id,
            title: exam.title,
            className: exam.class?.name || "N/A",
            subject: exam.subject?.name || "N/A",
            status: exam.status,
            date: exam.createdAt,
            term: exam.term || "N/A",
            category: exam.category,
        })),
        recentAssignments: recentAssignments.map((assignment) => ({
            id: assignment.id,
            title: assignment.title,
            className: classMap.get(assignment.classId) || "N/A",
            subject: "N/A",
            status: assignment.status,
            date: assignment.createdAt,
        })),
        todaySchedule
    };
};

/**
 * Fetch schools linked to the teacher
 */
export const getTeacherLinkedSchoolsService = async (teacherId: string) => {
    // Find active school-teacher links from RelationshipLink
    const links = await prisma.relationshipLink.findMany({
        where: {
            linkType: LinkType.SCHOOL_TEACHER,
            status: LinkStatus.ACTIVE,
            OR: [
                { leftEntityType: LinkEntityType.TEACHER, leftEntityId: teacherId },
                { rightEntityType: LinkEntityType.TEACHER, rightEntityId: teacherId },
            ],
        },
        include: {
            school: true
        }
    });

    // Also include the primary school associated with the teacher record
    const teacher = await prisma.teacher.findUnique({
        where: { id: teacherId },
        include: {
            primarySchool: true,
            currentSchool: true
        }
    });

    const schoolsMap = new Map();

    if (teacher?.primarySchool) schoolsMap.set(teacher.primarySchool.id, teacher.primarySchool);
    if (teacher?.currentSchool) schoolsMap.set(teacher.currentSchool.id, teacher.currentSchool);

    links.forEach(link => {
        // Find which side is the school
        // The RelationLink model doesn't have a direct 'school' relation that matches left/right automatically in queries usually
        // But based on RelationshipLink model: school School? @relation(fields: [schoolId], references: [id], onDelete: SetNull)
        if (link.schoolId && link.school) {
            schoolsMap.set(link.schoolId, link.school);
        }
    });
    return Array.from(schoolsMap.values()).map(school => ({
        id: school.id,
        name: school.name,
        logo: school.logo,
        schoolCode: school.schoolCode
    }));
};

/**
 * Fetch performance trends for a teacher, grouped by month
 */
export const getTeacherPerformanceTrendsService = async (teacherId: string, schoolId?: string, range: 'week' | 'month' | 'semester' = 'month') => {
    // 1. Get classes assigned to the teacher
    const classTeachers = await prisma.classTeacher.findMany({
        where: {
            teacherId,
            ...(schoolId ? { class: { schoolId } } : {}),
        },
        select: { classId: true },
    });

    const assignedClassIds = classTeachers.map((ct) => ct.classId);

    // 2. Determine date range and grouping
    let startDate = new Date();
    if (range === 'week') {
        startDate.setDate(startDate.getDate() - 7);
    } else if (range === 'month') {
        startDate.setMonth(startDate.getMonth() - 1);
    } else {
        startDate.setMonth(startDate.getMonth() - 6);
    }

    const grades = await prisma.grade.findMany({
        where: {
            classId: { in: assignedClassIds },
            createdAt: { gte: startDate },
        },
        select: {
            score: true,
            maxMarks: true,
            createdAt: true,
        },
        orderBy: { createdAt: "asc" },
    });

    // 3. Group by the appropriate time bucket
    const trendsMap = new Map<string, { total: number; count: number; top: number; low: number }>();

    grades.forEach((g) => {
        const date = new Date(g.createdAt);
        let label = '';
        if (range === 'week') {
            label = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
        } else if (range === 'month') {
            const weekNum = Math.ceil(date.getDate() / 7);
            label = `Wk ${weekNum}`;
        } else {
            label = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
        }

        const percentage = (g.score / g.maxMarks) * 100;

        if (!trendsMap.has(label)) {
            trendsMap.set(label, { total: percentage, count: 1, top: percentage, low: percentage });
        } else {
            const current = trendsMap.get(label)!;
            current.total += percentage;
            current.count += 1;
            current.top = Math.max(current.top, percentage);
            current.low = Math.min(current.low, percentage);
        }
    });

    // 4. Transform to array
    const trends = Array.from(trendsMap.entries()).map(([month, data]) => ({
        month,
        average: Math.round(data.total / data.count),
        top: Math.round(data.top),
        low: Math.round(data.low),
    }));

    // Ensure we have at least some data points for the chart if empty
    if (trends.length === 0) {
        let defaultLabel = 'Current';
        if (range === 'week') defaultLabel = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
        else if (range === 'month') defaultLabel = `Wk ${Math.ceil(new Date().getDate() / 7)}`;
        else defaultLabel = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][new Date().getMonth()];

        trends.push({ month: defaultLabel, average: 0, top: 0, low: 0 });
    }

    return {
        trends,
        summary: {
            currentAvg: trends.length > 0 ? trends[trends.length - 1].average : 0,
            previousAvg: trends.length > 1 ? trends[trends.length - 2].average : 0,
            status: trends.length > 1 && trends[trends.length - 1].average >= trends[trends.length - 2].average ? 'up' : 'down'
        }
    };
};

/**
 * Fetch students for a teacher, filtered by school
 */
export const getTeacherStudentsService = async (options: {
    teacherId: string;
    schoolId?: string;
    classId?: string;
    search?: string;
    page?: number;
    limit?: number;
}) => {
    const { teacherId, schoolId, classId, search, page = 1, limit = 8 } = options;
    const skip = (page - 1) * limit;

    // 1. Authorization: Resolve the school context first
    let targetSchoolId = schoolId;

    if (classId && !targetSchoolId) {
        const classInfo = await prisma.class.findUnique({
            where: { id: classId },
            select: { schoolId: true }
        });
        if (classInfo?.schoolId) targetSchoolId = classInfo.schoolId;
    }

    // Ensure teacher actually has access to this data (School or Class level)
    if (targetSchoolId) {
        const teacherProfile = await prisma.teacher.findUnique({
            where: { id: teacherId },
            select: { activeSchoolId: true, primarySchoolId: true }
        });

        const isDirectlyAssociated = teacherProfile?.activeSchoolId === targetSchoolId || teacherProfile?.primarySchoolId === targetSchoolId;

        if (!isDirectlyAssociated) {
            const link = await prisma.relationshipLink.findFirst({
                where: {
                    linkType: LinkType.SCHOOL_TEACHER,
                    status: LinkStatus.ACTIVE,
                    OR: [
                        { leftEntityId: targetSchoolId, rightEntityId: teacherId },
                        { leftEntityId: teacherId, rightEntityId: targetSchoolId }
                    ]
                }
            });

            if (!link) {
                // Final fallback: Are they explicitly assigned to ANY class in this school?
                const anyAssigned = await prisma.classTeacher.findFirst({
                    where: { teacherId, class: { schoolId: targetSchoolId } }
                });
                if (!anyAssigned) {
                    console.log(`LOG: [getTeacherStudentsService] UNAUTHORIZED for school ${targetSchoolId}`);
                    return { students: [], total: 0 };
                }
            }
        }
    }

    // 2. Resolve exactly which classes to pull students from across all assignment vectors
    let assignedIds: string[] = [];
    if (classId) {
        assignedIds = [classId];
    } else {
        const [classTeachers, timetablePeriods, createdClasses, teacherClassLinks] = await Promise.all([
            prisma.classTeacher.findMany({
                where: {
                    teacherId,
                    ...(targetSchoolId ? { class: { schoolId: targetSchoolId } } : {}),
                },
                select: { classId: true }
            }),
            prisma.timetablePeriod.findMany({
                where: {
                    teacherId,
                    ...(targetSchoolId ? { class: { schoolId: targetSchoolId } } : {}),
                },
                select: { classId: true }
            }),
            prisma.class.findMany({
                where: {
                    createdById: teacherId,
                    ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
                },
                select: { id: true }
            }),
            prisma.relationshipLink.findMany({
                where: {
                    classId: { not: null },
                    status: 'ACTIVE',
                    OR: [
                        { leftEntityId: teacherId, leftEntityType: 'TEACHER' },
                        { rightEntityId: teacherId, rightEntityType: 'TEACHER' },
                    ],
                    ...(targetSchoolId ? { class: { schoolId: targetSchoolId } } : {}),
                },
                select: { classId: true }
            })
        ]);

        const classIdSet = new Set<string>();
        classTeachers.forEach(ct => { if (ct.classId) classIdSet.add(ct.classId); });
        timetablePeriods.forEach(tp => { if (tp.classId) classIdSet.add(tp.classId); });
        createdClasses.forEach(c => { if (c.id) classIdSet.add(c.id); });
        teacherClassLinks.forEach(l => { if (l.classId) classIdSet.add(l.classId); });
        assignedIds = Array.from(classIdSet);
    }

    if (assignedIds.length === 0) {
        console.log(`LOG: [getTeacherStudentsService] No classes found for query.`);
        return { students: [], total: 0 };
    }

    // 3. Robust Querying for Students
    const whereClause = {
        classId: { in: assignedIds },
        ...(search ? {
            student: {
                OR: [
                    { name: { contains: search, mode: 'insensitive' as const } },
                    { studentCode: { contains: search, mode: 'insensitive' as const } }
                ]
            }
        } : {})
    };

    // Count enrollments
    const total = await prisma.classEnrollment.count({
        where: whereClause,
    });

    const enrollments = await prisma.classEnrollment.findMany({
        where: whereClause,
        include: {
            student: {
                include: {
                    grades: {
                        where: { classId: { in: assignedIds } },
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                    },
                    examAttempts: {
                        where: { status: { in: ['SUBMITTED', 'SCORED'] }, exam: { classId: { in: assignedIds } } },
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                    },
                    attendances: {
                        where: { classId: { in: assignedIds } },
                        take: 10,
                    }
                },
            },
            class: true,
        },
        distinct: ['studentId'],
        skip,
        take: limit,
        orderBy: { enrolledAt: 'desc' }
    });

    console.log(`LOG: [getTeacherStudentsService] Result sets: total=${total}, returned=${enrollments.length}`);

    // 4. Clean Mapping
    const students = enrollments.map(e => {
        const s = e.student;
        if (!s) return null; // Safety check

        const lastGrade = s.grades?.[0];
        const lastExamAttempt = s.examAttempts?.[0];

        let performance = 'Medium';
        let lastExamStr = 'N/A';
        let scorePercent: number | null = null;

        if (lastExamAttempt && lastExamAttempt.totalMarks > 0) {
            const ratio = lastExamAttempt.totalScore / lastExamAttempt.totalMarks;
            scorePercent = Math.round(ratio * 100);
            performance = ratio > 0.8 ? 'High' : ratio > 0.5 ? 'Medium' : 'Low';
            lastExamStr = `${lastExamAttempt.totalScore}/${lastExamAttempt.totalMarks}`;
        } else if (lastGrade && lastGrade.maxMarks > 0) {
            const ratio = lastGrade.score / lastGrade.maxMarks;
            scorePercent = Math.round(ratio * 100);
            performance = ratio > 0.8 ? 'High' : ratio > 0.5 ? 'Medium' : 'Low';
            lastExamStr = `${lastGrade.score}/${lastGrade.maxMarks}`;
        }

        const presentCount = s.attendances?.filter((a: any) => a.status === 'present').length || 0;
        const totalAttendance = s.attendances?.length || 0;
        const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 100;

        return {
            id: s.id,
            name: s.name,
            studentCode: s.studentCode,
            email: s.email,
            gender: s.gender?.toLowerCase() || 'male',
            status: (s as any).status?.toLowerCase() || 'active',
            grade: e.class.name,
            avatarUrl: s.profileImage,
            performance,
            scorePercent,
            attendance: attendanceRate,
            lastExam: lastExamStr,
            enrolledAt: e.enrolledAt,
            createdAt: (s as any).createdAt || e.enrolledAt,
        };
    }).filter(Boolean);

    return { students, total };
};

type GradeStatsRow = { classId: string; total: number; zeroMax: number; pctSum: number | null };

/**
 * Fetch classes assigned to a teacher, optionally filtered by school
 */
export const getTeacherClassesService = async (teacherId: string, schoolId?: string) => {
    console.log(`LOG: [getTeacherClassesService] Params: teacherId=${teacherId}, schoolId=${schoolId}`);

    // 1. Check School Connection
    if (schoolId) {
        // 1. Check direct association in Teacher profile
        const teacherProfile = await prisma.teacher.findUnique({
            where: { id: teacherId },
            select: { activeSchoolId: true, primarySchoolId: true }
        });

        const isDirectlyAssociated = teacherProfile?.activeSchoolId === schoolId || teacherProfile?.primarySchoolId === schoolId;

        if (!isDirectlyAssociated) {
            // 2. Check relationship links (robust bidirectional check)
            const activeLink = await prisma.relationshipLink.findFirst({
                where: {
                    linkType: LinkType.SCHOOL_TEACHER,
                    status: LinkStatus.ACTIVE,
                    OR: [
                        {
                            leftEntityType: LinkEntityType.SCHOOL,
                            leftEntityId: schoolId,
                            rightEntityType: LinkEntityType.TEACHER,
                            rightEntityId: teacherId,
                        },
                        {
                            leftEntityType: LinkEntityType.TEACHER,
                            leftEntityId: teacherId,
                            rightEntityType: LinkEntityType.SCHOOL,
                            rightEntityId: schoolId,
                        }
                    ]
                }
            });

            if (!activeLink) {
                console.log(`LOG: [getTeacherClassesService] No active SCHOOL_TEACHER link or direct association found for teacher ${teacherId} in school ${schoolId}`);
                return [];
            }
        }
    }

    // 2. Fetch all classes assigned to teacher across all assignment vectors
    const [assignedClassTeachers, assignedTimetablePeriods, createdClasses, teacherClassLinks] = await Promise.all([
        prisma.classTeacher.findMany({
            where: {
                teacherId,
                ...(schoolId ? { class: { schoolId } } : {}),
            },
            select: { classId: true }
        }),
        prisma.timetablePeriod.findMany({
            where: {
                teacherId,
                ...(schoolId ? { class: { schoolId } } : {}),
            },
            select: { classId: true }
        }),
        prisma.class.findMany({
            where: {
                createdById: teacherId,
                ...(schoolId ? { schoolId } : {}),
            },
            select: { id: true }
        }),
        prisma.relationshipLink.findMany({
            where: {
                classId: { not: null },
                status: 'ACTIVE',
                OR: [
                    { leftEntityId: teacherId, leftEntityType: 'TEACHER' },
                    { rightEntityId: teacherId, rightEntityType: 'TEACHER' },
                ],
                ...(schoolId ? { class: { schoolId } } : {}),
            },
            select: { classId: true }
        })
    ]);

    const allAssignedClassIds = new Set<string>();
    assignedClassTeachers.forEach(ct => { if (ct.classId) allAssignedClassIds.add(ct.classId); });
    assignedTimetablePeriods.forEach(tp => { if (tp.classId) allAssignedClassIds.add(tp.classId); });
    createdClasses.forEach(c => { if (c.id) allAssignedClassIds.add(c.id); });
    teacherClassLinks.forEach(l => { if (l.classId) allAssignedClassIds.add(l.classId); });

    const classIds = Array.from(allAssignedClassIds);

    if (classIds.length === 0) {
        console.log(`LOG: [getTeacherClassesService] Found 0 classes for teacher ${teacherId}`);
        return [];
    }

    const fetchedClasses = await prisma.class.findMany({
        where: {
            id: { in: classIds },
            ...(schoolId ? { schoolId } : {}),
        },
        include: {
            subjects: {
                include: {
                    subject: true,
                }
            },
            _count: {
                select: {
                    enrollments: true,
                    exams: {
                        where: {
                            status: 'PUBLISHED',
                            OR: [
                                { startDate: null },
                                { startDate: { lte: new Date() } }
                            ],
                            AND: [
                                {
                                    OR: [
                                        { endDate: null },
                                        { endDate: { gte: new Date() } }
                                    ]
                                }
                            ]
                        }
                    }
                }
            },
        }
    });

    // Per-class grade and attendance stats, aggregated in the database instead of
    // loading every grade and attendance row of every class into memory.
    const fetchedClassIds = fetchedClasses.map(c => c.id);
    const [gradeStatsRows, attendanceStatusRows] = fetchedClassIds.length === 0
        ? [[], []] as [GradeStatsRow[], { classId: string; status: string; _count: { _all: number } }[]]
        : await Promise.all([
            prisma.$queryRaw<GradeStatsRow[]>`
                SELECT "classId",
                       COUNT(*)::int AS "total",
                       COUNT(*) FILTER (WHERE "maxMarks" = 0)::int AS "zeroMax",
                       SUM(CASE WHEN "maxMarks" = 0 THEN 0 ELSE "score" / "maxMarks" * 100 END)::float8 AS "pctSum"
                FROM "grades"
                WHERE "classId" IN (${Prisma.join(fetchedClassIds)})
                GROUP BY "classId"`,
            prisma.attendance.groupBy({
                by: ['classId', 'status'],
                where: { classId: { in: fetchedClassIds } },
                _count: { _all: true },
            }),
        ]);
    const gradeStatsByClass = new Map(gradeStatsRows.map(r => [r.classId, r]));
    const attendanceByClass = new Map<string, { total: number; present: number }>();
    for (const row of attendanceStatusRows) {
        const entry = attendanceByClass.get(row.classId) || { total: 0, present: 0 };
        entry.total += row._count._all;
        if (row.status === 'present') entry.present += row._count._all;
        attendanceByClass.set(row.classId, entry);
    }

    console.log(`LOG: [getTeacherClassesService] Found ${fetchedClasses.length} classes`);
    const activeAssignments = await prisma.assignment.groupBy({
        by: ['classId'],
        where: {
            classId: { in: classIds },
            status: 'PUBLISHED',
            OR: [
                { dueDate: null },
                { dueDate: { gte: new Date() } }
            ]
        },
        _count: {
            _all: true
        }
    });
    const assignmentCounts = new Map(activeAssignments.map(a => [a.classId, a._count._all]));

    // Fetch subjects taught by this teacher to properly focus each class on their assigned subject
    const teacherSubjects = await prisma.teacherSubject.findMany({
        where: { teacherId },
        select: { subjectId: true, subject: { select: { id: true, name: true } } }
    });
    const teacherSubjectIds = new Set(teacherSubjects.map(ts => ts.subjectId));

    // 3. Map to final format with aggregated stats
    return fetchedClasses.map(c => {
        // Calculate attendance rate
        const attendanceStats = attendanceByClass.get(c.id);
        const totalAttendance = attendanceStats?.total ?? 0;
        const presentCount = attendanceStats?.present ?? 0;
        const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 100;

        // Calculate average grade (mean of per-grade percentages)
        const gradeStats = gradeStatsByClass.get(c.id);
        let averageGrade = 0;
        if (gradeStats && gradeStats.total > 0) {
            // A grade with maxMarks 0 made the old in-memory average Infinity/NaN (sent as null); keep that.
            averageGrade = gradeStats.zeroMax > 0
                ? NaN
                : Math.round(Number(gradeStats.pctSum) / gradeStats.total);
        }

        const taughtInClass = c.subjects
            .map(cs => cs.subject)
            .filter(sub => teacherSubjectIds.has(sub.id));
        const primarySubject = taughtInClass[0] || c.subjects[0]?.subject;
        const subjectDisplayName = taughtInClass.length > 0
            ? taughtInClass.map(s => s.name).join(', ')
            : (c.subjects[0]?.subject?.name || "Multiple Subjects");

        return {
            id: c.id,
            name: c.name,
            subject: subjectDisplayName,
            subjectId: primarySubject?.id || null,
            level: c.name.split(' ')[0] || "N/A", // Heuristic for level if not explicit
            section: c.section || "N/A",
            studentCount: c._count.enrollments,
            schedule: ["Mon 10:00 AM", "Wed 11:00 AM"], // TODO: Implement timetable fetching if needed
            image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAL0zLD-Zw46tNNL9EF1qqlpRbHgO1uuHKCc1UzyBWbcMscRxmReR48BycWbICZ1XucCngOmFuhIQypaoYOkrb_tyfO-EqXeyW0xp5nbQG3aN2C3YPS1PYFCsYngX4jGiAFreP25p26O9Qapvyl2IEgHYHbUWMbbGX3rQ89Gwk8FKCS9y7U3WBVV2lItx5X1EK1WgBsz1FlCTK_8BVi3B8LOqjtmgTT1H-323TgrkkE_t1syWBrbat_SnihV4WOPjvz-Tkg1US2yvY",
            assignments: assignmentCounts.get(c.id) || 0,
            exams: c._count.exams,
            attendance: attendanceRate,
            averageGrade: averageGrade,
        };
    });
};

/**
 * Fetch detailed data for a specific class
 */
export const getTeacherClassDetailService = async (teacherId: string, classId: string) => {
    console.log(`LOG: [getTeacherClassDetailService] Params: teacherId=${teacherId}, classId=${classId}`);

    // 1. Verify Teacher-Class Assignment
    const classTeacher = await prisma.classTeacher.findFirst({
        where: {
            teacherId,
            classId,
        },
        include: {
            class: {
                include: {
                    subjects: { include: { subject: true } },
                    _count: { select: { enrollments: true, exams: true } },
                    grades: {
                        include: {
                            student: true,
                            exam: { select: { title: true, subjectId: true } },
                            subjectPaper: { select: { title: true, subjectId: true } }
                        }
                    },
                    attendances: true,
                    exams: {
                        include: {
                            subject: true,
                            subjectExamPapers: {
                                include: {
                                    subjectPaper: {
                                        include: {
                                            subject: true
                                        }
                                    }
                                }
                            }
                        }
                    },
                }
            }
        }
    });

    if (!classTeacher) {
        throw new Error("Class not found or not assigned to you");
    }

    const c = classTeacher.class;

    // Fetch active session dynamically from Session table or SchoolSetting
    const activeSession = await prisma.session.findFirst({
        where: { schoolId: c.schoolId, isActive: true },
        select: { id: true, name: true, currentTerm: true }
    });

    const schoolSettings = await prisma.schoolSetting.findUnique({
        where: { schoolId: c.schoolId || '' },
        select: { defaultSession: true, defaultTerm: true }
    });

    const termMapping: Record<string, string> = {
        'FIRST': 'First Term',
        'SECOND': 'Second Term',
        'THIRD': 'Third Term'
    };

    // Priority: 1. Class level 2. Active Session 3. School Settings
    const resolvedSession = c.session || activeSession?.name || schoolSettings?.defaultSession || "Current Session";
    const rawTerm = c.term || activeSession?.currentTerm || schoolSettings?.defaultTerm || "Current Term";

    const academicYear = resolvedSession;
    const term = rawTerm ? (termMapping[rawTerm.toUpperCase()] || termMapping[rawTerm] || rawTerm) : "Current Term";

    // Determine the specific subjects this teacher teaches in this class
    const teacherSubjects = await prisma.teacherSubject.findMany({
        where: { teacherId },
        include: { subject: true }
    });
    const teacherSubjectIds = new Set(teacherSubjects.map(ts => ts.subjectId));
    const teacherSubjectNames = new Set(teacherSubjects.map(ts => ts.subject.name.toLowerCase()));

    // Filter class subjects to only those the teacher teaches
    const classSubjects = c.subjects.map(cs => cs.subject);
    const teacherSubjectsInClass = classSubjects.filter(sub => teacherSubjectIds.has(sub.id));

    // If the teacher has specific subjects, filter exams and grades by those subjects
    const hasSpecificSubjects = teacherSubjectsInClass.length > 0;

    // Filter exams
    const relevantExams = hasSpecificSubjects
        ? c.exams.filter(e => (e.subjectId && teacherSubjectIds.has(e.subjectId)) || e.teacherId === teacherId)
        : c.exams;

    // Filter grades strictly to teacher's assigned subjects
    const relevantGrades = hasSpecificSubjects
        ? c.grades.filter(g => {
            const matchesName = g.subject && teacherSubjectNames.has(g.subject.toLowerCase());
            const matchesPaper = g.subjectPaper?.subjectId && teacherSubjectIds.has(g.subjectPaper.subjectId);
            const matchesExam = g.exam?.subjectId && teacherSubjectIds.has(g.exam.subjectId);
            const matchesTeacher = g.teacherId === teacherId;
            return matchesName || matchesPaper || matchesExam || matchesTeacher;
        })
        : c.grades;

    const grades = relevantGrades;

    // 2. Aggregate Stats
    const totalAttendance = c.attendances.length;
    const presentCount = c.attendances.filter(a => a.status === 'present').length;
    const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 100;

    let averageGrade = 0;
    if (grades.length > 0) {
        const totalPercentage = grades.reduce((acc, g) => acc + (g.score / g.maxMarks) * 100, 0);
        averageGrade = Math.round(totalPercentage / grades.length);
    }

    // 3. Top Performing Students
    const studentGradesMap = new Map<string, { total: number; count: number; student: any }>();
    grades.forEach(g => {
        const current = studentGradesMap.get(g.studentId) || { total: 0, count: 0, student: g.student };
        studentGradesMap.set(g.studentId, {
            total: current.total + (g.score / g.maxMarks) * 100,
            count: current.count + 1,
            student: g.student
        });
    });

    const topStudents = Array.from(studentGradesMap.values())
        .map(data => ({
            id: data.student.id,
            name: data.student.name,
            studentCode: data.student.studentCode,
            score: Math.round(data.total / data.count),
            avatar: data.student.profileImage,
            rank: 0, // Assigned below
            improvement: "" // Removed mock

        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((s, idx) => ({ ...s, rank: idx + 1 }));

    // 4. Upcoming Activities (Exams/Quizzes) based on relevant exams
    const now = new Date();
    // Prioritize truly upcoming scheduled exams (startDate >= now or recent within 24h), then latest active exams
    const sortedExams = [...relevantExams].sort((a, b) => {
        const dateA = a.startDate ? new Date(a.startDate).getTime() : new Date(a.createdAt).getTime();
        const dateB = b.startDate ? new Date(b.startDate).getTime() : new Date(b.createdAt).getTime();
        return dateB - dateA;
    });

    const upcomingActivities = sortedExams
        .slice(0, 5)
        .map(e => {
            const subjectName = e.subject?.name
                || e.subjectExamPapers?.[0]?.subjectPaper?.subject?.name
                || e.title.replace(/exam|quiz|assessment/gi, '').trim()
                || "General Subject";
            const examDate = e.startDate
                ? new Date(e.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                : new Date(e.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            const isFuture = e.startDate ? new Date(e.startDate) >= now : false;

            return {
                id: e.id,
                title: e.title,
                type: e.category || 'EXAM',
                date: examDate,
                rawDate: e.startDate || e.createdAt,
                description: subjectName,
                status: isFuture ? 'upcoming' : (e.status === 'PUBLISHED' ? 'active' : 'scheduled'),
                totalMarks: e.totalMarks || null,
                durationMinutes: e.durationMinutes || null,
                icon: 'description',
                color: 'emerald'
            };
        });

    // 5. Recent Submissions (Pending Grades or recently graded)
    const recentSubmissions = grades
        .slice(0, 5)
        .map(g => ({
            id: g.id,
            studentName: g.student.name,
            assignment: g.exam?.title || "Assessment", // Generic fallback if no exam relation
            avatar: g.student.profileImage,
            submittedDate: new Date(g.createdAt).toLocaleDateString(),
            status: 'graded'
        }));

    // 6. Dynamic Schedule String
    let scheduleStr = "Schedule Not Set";
    if (activeSession && activeSession.currentTerm) {
        const termPeriod = await prisma.termPeriod.findFirst({
            where: {
                sessionId: activeSession.id,
                term: activeSession.currentTerm as any
            }
        });

        if (termPeriod) {
            const periods = await prisma.timetablePeriod.findMany({
                where: {
                    classId: c.id,
                    termPeriodId: termPeriod.id,
                    subjectId: { in: Array.from(teacherSubjectIds) },
                    isBreak: false
                }
            });

            if (periods.length > 0) {
                const dayMap = new Map<string, number>();
                periods.forEach(p => {
                    dayMap.set(p.day.substring(0, 3), (dayMap.get(p.day.substring(0, 3)) || 0) + 1);
                });
                const daysStr = Array.from(dayMap.keys()).join(', ');
                scheduleStr = `${daysStr} (${periods.length} slots)`;
            }
        }
    }

    return {
        classInfo: {
            id: c.id,
            name: c.name,
            subject: hasSpecificSubjects
                ? teacherSubjectsInClass.map(s => s.name).join(', ')
                : (c.subjects[0]?.subject.name || "Multiple Subjects"),
            subjectCode: c.classCode,
            level: c.name.split(' ')[0] || "N/A",
            teacher: "You",
            teacherId: teacherId,
            teacherSubjectIds: Array.from(teacherSubjectIds),
            studentCount: c._count.enrollments,
            academicYear: academicYear,
            term: term,
            room: "TBD",
            schedule: scheduleStr
        },
        stats: {
            averageGrade: averageGrade,
            assignmentsCompleted: grades.length,
            quizzesCompleted: 0,
            upcomingDeadlines: upcomingActivities.length,
            participationRate: attendanceRate
        },
        upcomingActivities,
        topStudents,
        attendance: {
            overallPercentage: attendanceRate,
            present: presentCount,
            absent: totalAttendance - presentCount,
            late: 0,
            trend: "+0%"
        },
        recentSubmissions
    };
};

/**
 * Fetch assessments (exams/quizzes/assignments) for a specific class
 */
export const getTeacherClassAssignmentsService = async (teacherId: string, classId: string, category?: string) => {
    // 1. Verify assignment
    const assigned = await prisma.classTeacher.findUnique({
        where: { classId_teacherId: { classId, teacherId } }
    });

    if (!assigned) {
        throw new Error("You are not assigned to this class");
    }

    // 2. Get subjects the teacher teaches
    const teacherSubjects = await prisma.teacherSubject.findMany({
        where: { teacherId },
        select: { subjectId: true }
    });
    const taughtSubjectIds = new Set(teacherSubjects.map(ts => ts.subjectId));

    // 3. Fetch assignments for this class scoped to the teacher's subject(s) or created by the teacher
    const assignments = await prisma.assignment.findMany({
        where: {
            classId,
            ...(taughtSubjectIds.size > 0 ? {
                OR: [
                    { subjectId: { in: Array.from(taughtSubjectIds) } },
                    { teacherId: teacherId }
                ]
            } : {})
        },
        include: {
            submissions: {
                select: { id: true }
            }
        },
        orderBy: { createdAt: 'desc' }
    });

    // 4. Get total students in class for submission ratio
    const totalStudents = await prisma.classEnrollment.count({
        where: { classId }
    });

    // 5. Fetch subjects and teachers for the assignments
    const subjectIds = [...new Set(assignments.map(a => a.subjectId))];
    const teacherIds = [...new Set(assignments.map(a => a.teacherId))];

    const [subjects, teachers, admins, schoolAdmins] = await Promise.all([
        prisma.subject.findMany({ where: { id: { in: subjectIds } } }),
        prisma.teacher.findMany({ where: { id: { in: teacherIds } } }),
        prisma.admin.findMany({ where: { id: { in: teacherIds } } }),
        prisma.schoolAdmin.findMany({ where: { id: { in: teacherIds } }, include: { admin: true } })
    ]);

    const subjectMap = new Map(subjects.map(s => [s.id, s.name]));

    const creatorMap = new Map();
    teachers.forEach(t => creatorMap.set(t.id, t.name));
    admins.forEach(a => creatorMap.set(a.id, a.name));
    schoolAdmins.forEach(sa => creatorMap.set(sa.id, sa.admin?.name || 'Admin'));

    return assignments.map(assignment => ({
        id: assignment.id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        status: assignment.status.toLowerCase(), // draft, published, etc
        submissions: {
            submitted: assignment.submissions.length,
            total: totalStudents
        },
        createdAt: assignment.createdAt,
        updatedAt: assignment.updatedAt,
        teacherId: assignment.teacherId,
        teacherName: creatorMap.get(assignment.teacherId) || 'Unknown',
        subjectName: subjectMap.get(assignment.subjectId) || 'Unknown',
        canGrade: assignment.teacherId === teacherId || taughtSubjectIds.has(assignment.subjectId)
    }));
};

/**
 * Fetch grades for students in a specific class
 */
export const getTeacherClassGradesService = async (teacherId: string, classId: string) => {
    // 1. Verify assignment
    const assigned = await prisma.classTeacher.findUnique({
        where: { classId_teacherId: { classId, teacherId } }
    });

    if (!assigned) {
        throw new Error("You are not assigned to this class");
    }

    // 2. Get subjects the teacher teaches
    const teacherSubjects = await prisma.teacherSubject.findMany({
        where: { teacherId },
        include: { subject: true }
    });
    const taughtSubjectIds = new Set(teacherSubjects.map(ts => ts.subjectId));
    const taughtSubjectNames = new Set(teacherSubjects.map(ts => ts.subject.name.toLowerCase()));

    // 3. Fetch all students in the class
    const enrollments = await prisma.classEnrollment.findMany({
        where: { classId },
        include: {
            student: {
                include: {
                    grades: {
                        where: { classId },
                        include: {
                            exam: { select: { title: true, subjectId: true } },
                            subjectPaper: { select: { title: true, subjectId: true, createdAt: true, updatedAt: true } },
                            subjectExamAttempt: { select: { submittedAt: true } }
                        }
                    }
                }
            }
        }
    });

    // 4. Map to StudentGrade format, filtered to the teacher's assigned subjects
    const studentGrades = enrollments.map(e => {
        const student = e.student;
        const grades = student.grades.filter(g => {
            if (taughtSubjectIds.size === 0) return true;
            const matchesName = g.subject && taughtSubjectNames.has(g.subject.toLowerCase());
            const matchesPaper = g.subjectPaper?.subjectId && taughtSubjectIds.has(g.subjectPaper.subjectId);
            const matchesExam = g.exam?.subjectId && taughtSubjectIds.has(g.exam.subjectId);
            const matchesTeacher = g.teacherId === teacherId;
            return matchesName || matchesPaper || matchesExam || matchesTeacher;
        });

        const caGrades = grades.filter(g => g.category !== 'EXAM');
        const examGrades = grades.filter(g => g.category === 'EXAM');

        const caScore = caGrades.reduce((acc, g) => acc + g.score, 0);
        const caTotal = caGrades.reduce((acc, g) => acc + g.maxMarks, 0);

        const examScore = examGrades.reduce((acc, g) => acc + g.score, 0);
        const examTotal = examGrades.reduce((acc, g) => acc + g.maxMarks, 0);

        const totalScore = caScore + examScore;
        const totalMarks = caTotal + examTotal;

        const individualGrades = grades.map(g => {
            let title = g.subject !== 'General' ? g.subject : '';
            if (g.assessmentType) {
                title += title ? ` (${g.assessmentType})` : g.assessmentType;
            }
            if (g.exam?.title) title = g.exam.title;
            if (!title) title = g.category;

            return {
                id: g.id,
                teacherId: g.teacherId,
                category: g.category,
                type: g.assessmentType || g.category,
                assessmentName: g.remarks || g.exam?.title || g.assessmentType || g.category,
                paper: g.subjectPaper?.title || undefined,
                subject: g.subject,
                title,
                score: g.score,
                maxMarks: g.maxMarks,
                status: g.status,
                submittedAt: g.createdAt,
                createdAt: g.subjectPaper?.createdAt || g.createdAt,
                updatedAt: g.subjectPaper?.updatedAt || g.updatedAt
            };
        });

        return {
            id: student.id,
            studentId: student.studentCode || student.id.slice(-5).toUpperCase(),
            studentName: student.name,
            avatar: student.profileImage,
            individualGrades,
            grades: {
                continuousAssessment: {
                    score: caTotal > 0 ? caScore : undefined,
                    total: caTotal > 0 ? caTotal : 50,
                    percentage: caTotal > 0 ? Math.round((caScore / caTotal) * 100) : 0
                },
                exams: {
                    score: examTotal > 0 ? examScore : undefined,
                    total: examTotal > 0 ? examTotal : 50,
                    percentage: examTotal > 0 ? Math.round((examScore / examTotal) * 100) : 0
                },
                total: totalMarks > 0 ? Math.round((totalScore / totalMarks) * 100) : 0,
                position: 0 // Will calculate after
            },
            status: grades.length > 0 ? 'graded' : 'pending',
            lastUpdated: grades.length > 0 ? grades[0].updatedAt : undefined
        };
    });

    // 4. Calculate positions
    const sorted = [...studentGrades].sort((a, b) => (b.grades.total || 0) - (a.grades.total || 0));
    studentGrades.forEach(sg => {
        sg.grades.position = sorted.findIndex(s => s.id === sg.id) + 1;
    });

    return studentGrades;
};

/**
 * Update the aggregate CA and EXAM grades for a student in a class.
 */
export const updateTeacherClassStudentGradeService = async (
    teacherId: string,
    classId: string,
    studentId: string,
    data: {
        gradeId?: string,
        score?: number,
        maxMarks?: number,
        continuousScore?: number,
        continuousTotal?: number,
        examScore?: number,
        examTotal?: number,
        status?: string,
        notes?: string
    }
) => {
    // 1. Verify assignment to class
    const assigned = await prisma.classTeacher.findUnique({
        where: { classId_teacherId: { classId, teacherId } }
    });

    if (!assigned) {
        throw new Error("You are not assigned to this class");
    }

    // 2. If a specific gradeId is provided, we update that individual grade
    if (data.gradeId) {
        const existingGrade = await prisma.grade.findUnique({
            where: { id: data.gradeId }
        });

        if (!existingGrade) {
            throw new Error("Grade not found");
        }

        // Security: Check the teacher is assigned to teach this grade's subject
        if (existingGrade.subject) {
            // Find the subject by name in this school
            const gradeSubject = await prisma.subject.findFirst({
                where: {
                    name: { equals: existingGrade.subject, mode: 'insensitive' },
                    schoolId: existingGrade.schoolId
                }
            });

            if (gradeSubject) {
                // Check if this teacher is assigned to this subject
                const teacherAssigned = await prisma.teacherSubject.findFirst({
                    where: { teacherId, subjectId: gradeSubject.id }
                });

                if (!teacherAssigned) {
                    throw new Error("You are not authorized to edit grades for this subject. Only the assigned subject teacher can modify these grades.");
                }
            }
        }

        const newStatus = (data.status as any) || existingGrade.status;

        const updatedGrade = await prisma.grade.update({
            where: { id: data.gradeId },
            data: {
                score: data.score !== undefined ? data.score : existingGrade.score,
                maxMarks: data.maxMarks !== undefined ? data.maxMarks : existingGrade.maxMarks,
                status: newStatus,
                remarks: data.notes !== undefined ? data.notes : existingGrade.remarks
            }
        });

        await prisma.gradeAuditLog.create({
            data: {
                gradeId: updatedGrade.id,
                schoolId: updatedGrade.schoolId,
                changedById: teacherId,
                changedByType: 'TEACHER',
                previousScore: existingGrade.score,
                newScore: updatedGrade.score,
                previousStatus: existingGrade.status,
                newStatus: updatedGrade.status,
                reason: 'Teacher dashboard individual grade update'
            }
        });

        // Notify all school admins about the grade change
        const teacher = await prisma.teacher.findUnique({ where: { id: teacherId }, select: { name: true } });
        const student = await prisma.student.findUnique({ where: { id: studentId }, select: { name: true } });
        const schoolAdmins = await prisma.schoolAdmin.findMany({
            where: { schoolId: existingGrade.schoolId, active: true },
            select: { adminId: true }
        });

        if (schoolAdmins.length > 0) {
            await prisma.notification.createMany({
                data: schoolAdmins.map(admin => ({
                    recipientType: 'ADMIN' as any,
                    recipientId: admin.adminId,
                    senderType: 'TEACHER' as any,
                    senderId: teacherId,
                    type: 'GENERAL' as any,
                    title: 'Grade Updated',
                    message: `${teacher?.name || 'A teacher'} updated ${student?.name || 'a student'}'s grade for ${existingGrade.subject} from ${existingGrade.score} to ${updatedGrade.score}/${updatedGrade.maxMarks}.`,
                    link: `/dashboard/admin/grades`,
                    meta: {
                        priority: 'NORMAL',
                        gradeId: updatedGrade.id,
                        studentId,
                        subject: existingGrade.subject,
                        previousScore: existingGrade.score,
                        newScore: updatedGrade.score,
                        classId
                    }
                }))
            });
        }

        return true;
    }

    const existingGrades = await prisma.grade.findMany({
        where: { studentId, classId },
        orderBy: { createdAt: 'desc' }
    });

    const caGrades = existingGrades.filter(g => g.category !== 'EXAM');
    const examGrades = existingGrades.filter(g => g.category === 'EXAM');

    const upsertAggregateGrade = async (gradesList: any[], category: any, score?: number, maxMarks: number = 100) => {
        if (score === undefined) return;

        if (gradesList.length > 0) {
            const oldGrade = gradesList[0];
            const newStatus = (data.status as any) || oldGrade.status;

            const updatedGrade = await prisma.grade.update({
                where: { id: oldGrade.id },
                data: { score, maxMarks, status: newStatus, remarks: data.notes }
            });

            await prisma.gradeAuditLog.create({
                data: {
                    gradeId: updatedGrade.id,
                    schoolId: updatedGrade.schoolId,
                    changedById: teacherId,
                    changedByType: 'TEACHER',
                    previousScore: oldGrade.score,
                    newScore: score,
                    previousStatus: oldGrade.status,
                    newStatus: newStatus,
                    reason: 'Teacher dashboard aggregate update'
                }
            });
        } else {
            const student = await prisma.student.findUnique({ where: { id: studentId } });
            if (!student) throw new Error("Student not found");

            const newGrade = await prisma.grade.create({
                data: {
                    studentId,
                    classId,
                    schoolId: student.schoolId as string,
                    teacherId,
                    category,
                    score,
                    maxMarks,
                    subject: 'General',
                    status: (data.status as any) || 'PUBLISHED',
                    remarks: data.notes
                }
            });

            await prisma.gradeAuditLog.create({
                data: {
                    gradeId: newGrade.id,
                    schoolId: newGrade.schoolId,
                    changedById: teacherId,
                    changedByType: 'TEACHER',
                    previousScore: null,
                    newScore: score,
                    previousStatus: null,
                    newStatus: newGrade.status,
                    reason: 'Teacher dashboard initial aggregate creation'
                }
            });
        }
    };

    if (data.continuousScore !== undefined) {
        await upsertAggregateGrade(caGrades, 'CA', data.continuousScore, data.continuousTotal || 50);
    }

    if (data.examScore !== undefined) {
        await upsertAggregateGrade(examGrades, 'EXAM', data.examScore, data.examTotal || 50);
    }

    return true;
};

/**
 * Delete an individual grade record, with subject ownership security check.
 */
export const deleteTeacherClassStudentGradeService = async (
    teacherId: string,
    classId: string,
    gradeId: string
) => {
    // 1. Verify class assignment
    const assigned = await prisma.classTeacher.findUnique({
        where: { classId_teacherId: { classId, teacherId } }
    });

    if (!assigned) {
        throw new Error("You are not assigned to this class");
    }

    // 2. Fetch the grade
    const grade = await prisma.grade.findUnique({ where: { id: gradeId } });
    if (!grade) {
        throw new Error("Grade not found");
    }

    // 3. Security: Check the teacher is assigned to the grade's subject
    if (grade.subject) {
        const gradeSubject = await prisma.subject.findFirst({
            where: {
                name: { equals: grade.subject, mode: 'insensitive' },
                schoolId: grade.schoolId
            }
        });

        if (gradeSubject) {
            const teacherAssigned = await prisma.teacherSubject.findFirst({
                where: { teacherId, subjectId: gradeSubject.id }
            });

            if (!teacherAssigned) {
                throw new Error("You are not authorized to delete grades for this subject.");
            }
        }
    }

    // 4. Delete the grade
    await prisma.grade.delete({ where: { id: gradeId } });

    // 5. Notify school admins
    const teacher = await prisma.teacher.findUnique({ where: { id: teacherId }, select: { name: true } });
    const student = await prisma.student.findUnique({ where: { id: grade.studentId }, select: { name: true } });
    const schoolAdmins = await prisma.schoolAdmin.findMany({
        where: { schoolId: grade.schoolId, active: true },
        select: { adminId: true }
    });

    if (schoolAdmins.length > 0) {
        await prisma.notification.createMany({
            data: schoolAdmins.map(admin => ({
                recipientType: 'ADMIN' as any,
                recipientId: admin.adminId,
                senderType: 'TEACHER' as any,
                senderId: teacherId,
                type: 'GENERAL' as any,
                title: 'Grade Deleted',
                message: `${teacher?.name || 'A teacher'} deleted ${student?.name || 'a student'}'s grade for ${grade.subject} (Score: ${grade.score}/${grade.maxMarks}).`,
                link: `/dashboard/admin/grades`,
                meta: { priority: 'NORMAL', gradeId, studentId: grade.studentId, subject: grade.subject, classId }
            }))
        });
    }

    return true;
};

/**
 * Fetch subjects assigned to a teacher, filtered by school.
 * This checks both direct assignment (Subject.teacherId) and the TeacherSubject relation.
 */
export const getTeacherSubjectsService = async (teacherId: string, schoolId?: string) => {
    // 1. Fetch teacher profile for focus subjects
    const teacherProfile = await prisma.teacher.findUnique({
        where: { id: teacherId },
        select: { subject: true }
    });

    const focusSubjectNames = teacherProfile?.subject
        ? teacherProfile.subject.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];

    const whereClause: any = {
        isArchived: false,
        OR: [
            { teacherId },
            { teacherSubjects: { some: { teacherId } } },
            { timetablePeriods: { some: { teacherId } } },
            ...(focusSubjectNames.length > 0 ? [{ name: { in: focusSubjectNames, mode: 'insensitive' } }] : [])
        ]
    };

    if (schoolId) {
        whereClause.schoolId = schoolId;
    } else {
        // Personal scope or unconstrained
        whereClause.scope = 'PERSONAL';
        whereClause.teacherId = teacherId;
        delete whereClause.OR;
    }

    return prisma.subject.findMany({
        where: whereClause,
        include: {
            teacher: {
                select: { name: true, id: true }
            },
            departments: {
                include: { department: true }
            },
            classes: {
                include: {
                    class: {
                        select: { id: true, name: true, section: true, level: true }
                    }
                }
            },
            _count: {
                select: { classes: true, teacherSubjects: true }
            }
        },
        orderBy: { name: 'asc' }
    });
};

/**
 * Fetch teacher profile
 */
export const getTeacherProfileService = async (teacherId: string) => {
    return prisma.teacher.findUnique({
        where: { id: teacherId },
        include: {
            school: { select: { id: true, name: true, schoolCode: true } },
            currentSchool: { select: { id: true, name: true, schoolCode: true } }
        }
    });
};

/**
 * Update teacher profile
 */
export const updateTeacherProfileService = async (teacherId: string, data: {
    name?: string;
    gender?: any;
    phone?: string;
    profileImage?: string;
    bannerImage?: string;
    department?: string;
    highestQualification?: string;
    yearsOfExperience?: number;
    address?: string;
}) => {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.gender) updateData.gender = data.gender;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.profileImage !== undefined) updateData.profileImage = data.profileImage;
    if (data.bannerImage !== undefined) updateData.bannerImage = data.bannerImage;
    if (data.department !== undefined) updateData.department = data.department;
    if (data.highestQualification !== undefined) updateData.highestQualification = data.highestQualification;
    if (data.yearsOfExperience !== undefined) updateData.yearsOfExperience = data.yearsOfExperience;
    if (data.address !== undefined) updateData.address = data.address;

    return prisma.teacher.update({
        where: { id: teacherId },
        data: updateData,
        include: {
            school: true,
            currentSchool: true
        }
    });
};

/**
 * Request email update for teacher
 */
export const requestTeacherEmailUpdateService = async (teacherId: string, newEmail: string) => {
    // Check if email is already taken in the teacher table
    const existingUser = await prisma.teacher.findUnique({ where: { email: newEmail } });
    if (existingUser) {
        throw new Error("This email is already registered with another account");
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await prisma.teacher.update({
        where: { id: teacherId },
        data: {
            // @ts-ignore - pending fields exist in schema
            pendingEmail: newEmail,
            emailVerificationCode: code,
            emailVerificationExpiry: expiry,
        } as any,
    });

    return code;
};

/**
 * Verify and finalize email update for teacher
 */
export const verifyTeacherEmailUpdateService = async (teacherId: string, code: string) => {
    const teacher = await prisma.teacher.findUnique({
        where: { id: teacherId },
    });

    if (!teacher) throw new Error("Teacher not found");

    const t = teacher as any;

    if (t.emailVerificationCode !== code) {
        throw new Error("Invalid verification code");
    }

    if (new Date() > new Date(t.emailVerificationExpiry)) {
        throw new Error("Verification code has expired");
    }

    if (!t.pendingEmail) {
        throw new Error("No pending email update found");
    }

    return prisma.teacher.update({
        where: { id: teacherId },
        data: {
            email: t.pendingEmail,
            // @ts-ignore - fields exist in schema
            pendingEmail: null,
            emailVerificationCode: null,
            emailVerificationExpiry: null,
        } as any,
    });
};
