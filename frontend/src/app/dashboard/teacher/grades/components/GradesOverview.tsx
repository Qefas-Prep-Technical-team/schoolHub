'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { HeaderTooltip } from "@/app/dashboard/teacher/components/dashboard/HeaderTooltip";
import {
  AlertCircle,
  Settings2,
  Lock,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { useRouter } from 'next/navigation';

import { FilterOption, GradeLetter, StudentGrade, GradeStatus } from './types';
import PageHeader from './PageHeader';
import Filters from './Filters';
import GradesTable from './GradesTable';
import GradeStatsCards from './GradeStatsCards';
import { useDashboardStore } from '@/lib/api/hooks/useDashboardStore';
import { useAuthStore } from '@/app/(auth)/login/services/auth-store';
import { gradeService } from '@/lib/api/services/gradeService';
import { teacherService } from '@/lib/api/services/teacherService';
import { sessionService } from '@/lib/api/services/sessionService';
import { useGradeSettingsStore } from '@/lib/api/hooks/useGradeSettingsStore';
import { calculateGrade } from '../utils/gradeCalculator';
import GradeSettingsModal from './GradeSettingsModal';
import { TeacherGradeExportModal } from './TeacherGradeExportModal';
import EditGradeModal from './EditGradeModal';
import GradeDetailsModal from './GradeDetailsModal';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useFeatureAccess } from '@/lib/api/hooks/useFeatureAccess';
import { usePublicPlatformSettings } from '@/lib/api/hooks/usePlatformGovernance';
import { useSchoolProfile } from '@/lib/api/hooks/useSchool';
import { useSubscriptionUsage } from '@/lib/api/hooks/useSubscriptionUsage';
import { toast } from 'react-toastify';
import GradeEntryModal from '@/app/dashboard/admin/grades/components/GradeEntryModal';
import GradeUploadModal from '@/app/dashboard/admin/grades/components/GradeUploadModal';
import GradeUploadInstructionsModal from '@/app/dashboard/admin/grades/components/GradeUploadInstructionsModal';
import GradeOCRModal from '@/app/dashboard/admin/grades/components/GradeOCRModal';
import { generatePDF } from '@/utils/pdfGenerator';
import { getEffectiveGradingSystem, DEFAULT_GRADING_SYSTEM } from '@/utils/gradingSystem';

const GradesOverview: React.FC = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<StudentGrade | null>(null);
  const [gradeToDelete, setGradeToDelete] = useState<StudentGrade | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Standalone Grade options modal states
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUploadInstructionsModalOpen, setIsUploadInstructionsModalOpen] = useState(false);
  const [isOCRModalOpen, setIsOCRModalOpen] = useState(false);
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);

  // Filter States
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSessionId, setSelectedSessionId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const [sortConfig, setSortConfig] = useState<{ field: string, order: 'asc' | 'desc' } | null>(null);
  const [selectedGradeForDetails, setSelectedGradeForDetails] = useState<StudentGrade | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

  // Default to Grid View on mobile devices
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('grid');
    }
  }, []);

  const { selectedSchoolId, selectedSchoolName } = useDashboardStore();
  const { user } = useAuthStore();
  const { gradingScale } = useGradeSettingsStore();

  const isPersonal = !selectedSchoolId || selectedSchoolId === user?.id;
  const filterId = isPersonal ? undefined : selectedSchoolId;

  // Standalone Grade options logic
  const modalSchoolId = selectedSchoolId || user?.schools?.[0]?.schoolId || user?.tenantId || '';
  const aiFeatureKey = process.env.NEXT_PUBLIC_FEATURE_KEY_AI_INSIGHTS || 'aiInsights';
  const { data: hasOCRAccess } = useFeatureAccess(aiFeatureKey, modalSchoolId);
  const { data: platformSettings } = usePublicPlatformSettings();
  const subEnforcedTeachers = platformSettings?.sub_enforced_teachers !== "false";

  const { data: usageData } = useSubscriptionUsage();
  const { data: schoolProfile } = useSchoolProfile(modalSchoolId);

  const isTeacherPaying = usageData?.subscriptionStatus?.toLowerCase() === 'active' || usageData?.isTrial;
  const isSchoolPaying = schoolProfile?.subscriptionStatus?.toLowerCase() === 'active' || schoolProfile?.isTrialActive;

  const hasCSVAccess = subEnforcedTeachers ? !!isTeacherPaying : !!isSchoolPaying;

  const handleOpenOCR = () => {
    if (!hasOCRAccess) {
      setIsUpgradePopupOpen(true);
      return;
    }
    setIsOCRModalOpen(true);
  };

  const handleOpenUploadModal = () => {
    if (!hasCSVAccess) {
      setIsUpgradePopupOpen(true);
      return;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      const hideInstructions = localStorage.getItem('hideGradeUploadInstructions') === 'true';
      if (hideInstructions) {
        setIsUploadModalOpen(true);
      } else {
        setIsUploadInstructionsModalOpen(true);
      }
    } else {
      setIsUploadInstructionsModalOpen(true);
    }
  };

  const proceedToUpload = () => {
    setIsUploadInstructionsModalOpen(false);
    setIsUploadModalOpen(true);
  };

  const { data: classesData } = useQuery({
    queryKey: ['teacher-classes', selectedSchoolId],
    queryFn: () => teacherService.getClasses({ schoolId: filterId }),
    staleTime: 1000 * 60 * 10,
  });

  const { data: sessionsData } = useQuery({
    queryKey: ['school-sessions', filterId],
    queryFn: () => sessionService.getSessions(filterId),
    // Personal workspace has no school, so there are no school sessions to list.
    enabled: !!filterId,
    staleTime: 1000 * 60 * 10,
  });

  const { data: response, isLoading, error } = useQuery({
    queryKey: ['teacher-grades', selectedSchoolId, currentPage, pageSize, searchQuery, selectedClassId, selectedSessionId, selectedCategory],
    queryFn: async () => {
      try {
        const result = await gradeService.getGradeHub(filterId || '', {
          page: currentPage.toString(),
          search: searchQuery,
          teacherId: isPersonal ? user?.id : undefined,
          classId: selectedClassId !== 'all' ? selectedClassId : undefined,
          sessionId: selectedSessionId !== 'all' ? selectedSessionId : undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          limit: pageSize
        });
        return result;
      } catch (err) {
        console.error("Error fetching grades:", err);
        throw err;
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: exportResponse, isLoading: isExportLoading } = useQuery({
    queryKey: ['teacher-grades-export', selectedSchoolId, searchQuery, selectedClassId, selectedSessionId, selectedCategory],
    queryFn: async () => {
      try {
        const result = await gradeService.getGradeHub(filterId || '', {
          page: '1',
          search: searchQuery,
          teacherId: isPersonal ? user?.id : undefined,
          classId: selectedClassId !== 'all' ? selectedClassId : undefined,
          sessionId: selectedSessionId !== 'all' ? selectedSessionId : undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          limit: 1000
        });
        return result;
      } catch (err) {
        console.error("Error fetching export grades:", err);
        throw err;
      }
    },
    enabled: isExportModalOpen,
    staleTime: 1000 * 60 * 5,
  });

  const updateGradeMutation = useMutation({
    mutationFn: ({ id, score, remarks }: { id: string, score: number, remarks: string }) =>
      gradeService.updateGradeScore(id, { score, remarks }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
      setEditingGrade(null);
      toast.success("Grade updated successfully!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || err?.message || "Failed to update grade");
    }
  });

  const publishGradeMutation = useMutation({
    mutationFn: (id: string) => gradeService.publishGrade(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
      toast.success("Grade published successfully!");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to publish grade");
    }
  });

  const bulkPublishMutation = useMutation({
    mutationFn: () => {
      return gradeService.bulkPublishGrades({
        schoolId: filterId,
        teacherId: isPersonal ? user?.id : undefined,
        classId: selectedClassId !== 'all' ? selectedClassId : undefined,
        sessionId: selectedSessionId !== 'all' ? selectedSessionId : undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
      });
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
      toast.success(res.message || "All pending grades published!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || err?.message || "Failed to publish grades");
    }
  });

  const deleteGradeMutation = useMutation({
    mutationFn: (id: string) => gradeService.deleteGrade(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
      toast.success("Grade record deleted successfully!");
      setGradeToDelete(null);
      setDeleteConfirmName('');
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete grade");
    }
  });

  const handleConfirmDelete = () => {
    if (!gradeToDelete) return;
    deleteGradeMutation.mutate(gradeToDelete.id);
  };

  const handleViewDetails = (grade: StudentGrade) => {
    setSelectedGradeForDetails(grade);
  };

  const handleSortToggle = () => {
    setSortConfig(current => {
      if (!current) return { field: 'score', order: 'desc' };
      if (current.field === 'score' && current.order === 'desc') return { field: 'score', order: 'asc' };
      if (current.field === 'score' && current.order === 'asc') return { field: 'name', order: 'asc' };
      if (current.field === 'name' && current.order === 'asc') return { field: 'name', order: 'desc' };
      return null;
    });
  };

  const rawData = useMemo(() => response?.data || [], [response?.data]);
  const apiPagination = response?.pagination || { totalPages: 1, total: 0 };

  const activeGradingScale = useMemo(() => {
    return getEffectiveGradingSystem(schoolProfile?.gradingSystem);
  }, [schoolProfile?.gradingSystem]);

  const mappedGrades: StudentGrade[] = useMemo(() => {
    if (!rawData || !Array.isArray(rawData)) return [];

    interface HubGradeItem {
      id?: string | number;
      score?: number;
      maxMarks?: number;
      student?: {
        id?: string;
        name?: string;
        studentCode?: string;
        profileImage?: string;
        avatar?: string;
      };
      name?: string;
      studentId?: string;
      subjectPaper?: { id?: string; title?: string };
      subjectPaperId?: string | null;
      exam?: { id?: string; title?: string } | null;
      examId?: string | null;
      examAttemptId?: string | null;
      subjectExamAttemptId?: string | null;
      class?: { id?: string; name?: string; section?: string | null } | null;
      creatorName?: string | null;
      teacher?: { id: string; name: string } | null;
      subject?: string;
      category?: string;
      status?: string;
      remarks?: string;
      createdAt?: string | Date | null;
      updatedAt?: string | Date | null;
    }

    const grades = (rawData as HubGradeItem[]).map((item): StudentGrade => {
      const score = item.score || 0;
      const maxMarks = item.maxMarks || 100;
      const percentage = (score / maxMarks) * 100;
      const isOnline = Boolean(item.examAttemptId || item.subjectExamAttemptId);
      const isOverride = isOnline && item.remarks === 'MANUAL_OVERRIDE';

      return {
        id: String(item.id || Math.random()),
        studentId: item.studentId || item.student?.id || '',
        name: item.student?.name || item.name || 'Unknown Student',
        studentCode: item.student?.studentCode || item.studentId || 'S-0000',
        subjectPaper: item.subjectPaper?.title || item.subject || '-',
        assessmentType: item.category || 'Assignment', // Backend uses 'category' for the enum
        score: `${score}/${maxMarks}`,
        rawScore: score,
        maxMarks: maxMarks,
        totalScore: `${percentage.toFixed(1)}%`,
        grade: calculateGrade(score, maxMarks, activeGradingScale) as GradeLetter,
        status: (item.status || 'Graded') as GradeStatus,
        remarks: item.remarks,
        profilePicture: item.student?.profileImage || item.student?.avatar || '',
        examId: item.examId || item.exam?.id || null,
        subjectPaperId: item.subjectPaperId || item.subjectPaper?.id || null,
        examAttemptId: item.examAttemptId || null,
        subjectExamAttemptId: item.subjectExamAttemptId || null,
        className: item.class
          ? `${item.class.name}${item.class.section ? ` (${item.class.section})` : ''}`
          : null,
        creatorName: item.creatorName || item.teacher?.name || null,
        submissionType: isOverride ? 'OVERRIDE' : isOnline ? 'ONLINE' : 'MANUAL',
        createdAt: item.createdAt || null,
        updatedAt: item.updatedAt || null,
      };
    });

    if (sortConfig) {
      grades.sort((a, b) => {
        if (sortConfig.field === 'score') {
          return sortConfig.order === 'asc' ? a.rawScore - b.rawScore : b.rawScore - a.rawScore;
        }
        if (sortConfig.field === 'name') {
          return sortConfig.order === 'asc'
            ? a.name.localeCompare(b.name)
            : b.name.localeCompare(a.name);
        }
        return 0;
      });
    }

    return grades;
  }, [rawData, activeGradingScale, sortConfig]);

  const exportRawData = useMemo(() => exportResponse?.data || [], [exportResponse?.data]);

  const mappedExportGrades: StudentGrade[] = useMemo(() => {
    if (!exportRawData || !Array.isArray(exportRawData)) return [];

    return exportRawData.map((item: {
      id?: string | number;
      score?: number;
      maxMarks?: number;
      student?: { name?: string; studentCode?: string; profileImage?: string; avatar?: string };
      name?: string;
      studentId?: string;
      subjectPaper?: { title?: string };
      subject?: string;
      category?: string;
      status?: string;
      remarks?: string;
    }) => {
      const score = item.score || 0;
      const maxMarks = item.maxMarks || 100;
      const percentage = (score / maxMarks) * 100;

      return {
        id: String(item.id || Math.random()),
        studentId: item.studentId || (item.student as any)?.id || '',
        name: item.student?.name || item.name || 'Unknown Student',
        studentCode: item.student?.studentCode || item.studentId || 'S-0000',
        subjectPaper: item.subjectPaper?.title || item.subject || '-',
        assessmentType: item.category || 'Assignment',
        score: `${score}/${maxMarks}`,
        rawScore: score,
        maxMarks: maxMarks,
        totalScore: `${percentage.toFixed(1)}%`,
        grade: calculateGrade(score, maxMarks, activeGradingScale) as GradeLetter,
        status: (item.status || 'Graded') as GradeStatus,
        profilePicture: item.student?.profileImage || item.student?.avatar || '',
        createdAt: (item as any)?.createdAt,
        updatedAt: (item as any)?.updatedAt
      };
    });
  }, [exportRawData, activeGradingScale]);

  const filters: FilterOption[] = useMemo(() => {
    const activeFilters: FilterOption[] = [];

    const currentSession = (sessionsData as any[])?.find((s: any) => s.id === selectedSessionId);
    activeFilters.push({
      label: currentSession ? `Session: ${currentSession.name}` : 'Session: All',
      value: 'session',
      icon: 'expand_more',
      options: [
        { label: 'All Sessions', value: 'all' },
        ...((sessionsData as any[])?.map((s: any) => ({ label: s.name as string, value: s.id as string })) || [])
      ]
    });

    const currentClass = (classesData as any[])?.find((c: any) => c.id === selectedClassId);
    activeFilters.push({
      label: currentClass ? `Class: ${currentClass.name}` : 'Class: All',
      value: 'class',
      icon: 'expand_more',
      options: [
        { label: 'All Classes', value: 'all' },
        ...((classesData as any[])?.map((c: any) => ({ label: c.name as string, value: c.id as string })) || [])
      ]
    });

    const categories = ['EXAM', 'MIDTERM', 'ASSIGNMENT', 'QUIZ'];
    activeFilters.push({
      label: selectedCategory !== 'all' ? `Type: ${selectedCategory.toLowerCase()}` : 'Type: All',
      value: 'category',
      icon: 'expand_more',
      options: [
        { label: 'All Types', value: 'all' },
        ...categories.map(cat => ({ label: cat.charAt(0) + cat.slice(1).toLowerCase(), value: cat }))
      ]
    });

    return activeFilters;
  }, [classesData, sessionsData, selectedClassId, selectedSessionId, selectedCategory]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleExportPDF = async () => {
    if (!mappedGrades || mappedGrades.length === 0) {
      toast.warning("No grade records found to export.");
      return;
    }
    setIsExporting(true);
    const toastId = toast.loading("Generating Continuous Assessment Pad PDF...", { autoClose: false });

    try {
      const currentSession = (sessionsData as any[])?.find((s: any) => s.id === selectedSessionId)?.name || 'All Sessions';
      const currentClass = (classesData as any[])?.find((c: any) => c.id === selectedClassId)?.name || 'All Classes';
      const categoryLabel = selectedCategory !== 'all' ? selectedCategory : 'All Categories';

      const profileForExport = schoolProfile || {
        name: selectedSchoolName && selectedSchoolName !== 'Personal Account' ? selectedSchoolName : (user?.schools?.[0]?.name || 'School'),
        schoolLogo: schoolProfile?.logo || schoolProfile?.schoolLogo || '/schoolhub.png',
        address: schoolProfile?.address || ''
      };

      const metaData = [
        { label: 'Academic Session', value: currentSession },
        { label: 'Class Cohort', value: currentClass },
        { label: 'Assessment Type', value: categoryLabel },
        { label: 'Total Evaluated', value: `${mappedGrades.length} records` },
        { label: 'Instructor', value: user?.name || user?.email || 'Teacher' },
        { label: 'Export Date', value: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) },
      ];

      const tableData = mappedGrades.map((g, idx) => [
        String(idx + 1),
        g.name,
        g.studentCode,
        g.subjectPaper || '-',
        g.assessmentType || '-',
        g.score,
        g.totalScore,
        g.grade,
        g.status,
        g.remarks || '-'
      ]);

      const schoolSafeName = (profileForExport.name || 'School').replace(/[^a-zA-Z0-9]/g, '_');
      await generatePDF({
        title: `${profileForExport.name || 'School'} - Continuous Assessment Pad`,
        filename: `${schoolSafeName}_Grade_Pad_${new Date().toISOString().split('T')[0]}.pdf`,
        schoolProfile: profileForExport,
        metaData,
        tableHeaders: [['#', 'Student Name', 'Student ID', 'Subject / Paper', 'Type', 'Score', '%', 'Grade', 'Status', 'Remarks']],
        tableData,
        orientation: 'landscape'
      });

      toast.update(toastId, { render: "PDF Exported Successfully!", type: "success", isLoading: false, autoClose: 3000 });
    } catch (error) {
      console.error('Failed to export PDF:', error);
      toast.update(toastId, { render: "Failed to export PDF", type: "error", isLoading: false, autoClose: 3000 });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCSV = () => {
    if (!mappedGrades || mappedGrades.length === 0) {
      toast.warning("No grade records found to export.");
      return;
    }

    const currentSession = (sessionsData as any[])?.find((s: any) => s.id === selectedSessionId)?.name || 'All Sessions';
    const currentClass = (classesData as any[])?.find((c: any) => c.id === selectedClassId)?.name || 'All Classes';
    const categoryLabel = selectedCategory !== 'all' ? selectedCategory : 'All Categories';

    const profileForExport = schoolProfile || {
      name: selectedSchoolName && selectedSchoolName !== 'Personal Account' ? selectedSchoolName : (user?.schools?.[0]?.name || 'School'),
      address: schoolProfile?.address || ''
    };

    const schoolName = profileForExport.name || 'School';
    const schoolAddress = profileForExport.address || '';
    const headers = ['S/N', 'Student Name', 'Student ID', 'Subject / Paper', 'Assessment Type', 'Score', 'Percentage', 'Grade', 'Status', 'Remarks'];

    const rows = mappedGrades.map((g, idx) => [
      idx + 1,
      `"${g.name.replace(/"/g, '""')}"`,
      `"${g.studentCode.replace(/"/g, '""')}"`,
      `"${(g.subjectPaper || '-').replace(/"/g, '""')}"`,
      `"${(g.assessmentType || '-').replace(/"/g, '""')}"`,
      `"${g.score}"`,
      `"${g.totalScore}"`,
      `"${g.grade}"`,
      `"${g.status}"`,
      `"${(g.remarks || '-').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      `"${schoolName}"`,
      `"${schoolAddress}"`,
      `"Module: Continuous Assessment & Grade Pad"`,
      `"Session: ${currentSession} | Class: ${currentClass} | Type: ${categoryLabel}"`,
      `"Export Date: ${new Date().toLocaleDateString('en-GB')}"`,
      '',
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const schoolSafeName = schoolName.replace(/[^a-zA-Z0-9]/g, '_');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `${schoolSafeName}_Grade_Pad_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV Exported Successfully!");
  };

  const fadeInUp = {
    initial: { y: 20, opacity: 0 },
    animate: { y: 0, opacity: 1 },
    transition: { duration: 0.5 }
  };

  return (
    <div className="relative flex h-auto w-full flex-col">
      <main className="w-full space-y-6 py-2">
        <div className="flex flex-col flex-1 w-full">

          {/* Header Section */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4"
          >
            <PageHeader
              onAddGrade={() => setIsEntryModalOpen(true)}
              onOCRClick={handleOpenOCR}
              onUploadClick={handleOpenUploadModal}
              onSettingsClick={() => setIsSettingsOpen(true)}
              onExportClick={() => setIsExportModalOpen(true)}
              hasOCRAccess={!!hasOCRAccess}
              hasCSVAccess={hasCSVAccess}
              selectedSchoolName={selectedSchoolName}
              isPersonal={isPersonal}
            />
          </motion.div>

          <GradeSettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            schoolName={schoolProfile?.name || selectedSchoolName}
            hasCustomSchoolSystem={Boolean(schoolProfile?.gradingSystem && schoolProfile.gradingSystem.length > 0)}
            effectiveGradingScale={activeGradingScale}
          />

          <EditGradeModal
            isOpen={!!editingGrade}
            onClose={() => setEditingGrade(null)}
            onSave={(id, score, remarks) => updateGradeMutation.mutate({ id, score, remarks })}
            grade={editingGrade}
            isSaving={updateGradeMutation.isPending}
            gradingSystem={activeGradingScale}
          />

          {/* Stats Section */}
          <GradeStatsCards grades={mappedGrades} gradingSystem={activeGradingScale} />

          {/* Table Container */}
          <motion.div
            {...fadeInUp}
            transition={{ delay: 0.2 }}
            className="flex flex-col flex-1"
          >
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-slate-800 dark:text-slate-200">Record Management</h2>
              <HeaderTooltip content="Manage student marks, evaluate grade distributions, review pending deliverables, publish grades, or export CSV grade sheets for this class cohort." />
            </div>

            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="overflow-hidden"
                >
                  <Filters
                    filters={filters}
                    onFilterSelect={(type, value) => {
                      setCurrentPage(1);
                      if (type === 'session') setSelectedSessionId(value);
                      if (type === 'class') setSelectedClassId(value);
                      if (type === 'category') setSelectedCategory(value);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {error ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-32 rounded-[2rem] border border-red-100 bg-red-50/50 dark:bg-red-900/10"
                >
                  <div className="p-4 rounded-full bg-red-100 dark:bg-red-900/10 mb-4">
                    <AlertCircle className="w-10 h-10 text-red-500" />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-slate-100">Sync Failure</h3>
                  <p className="text-slate-700 dark:text-slate-300 mt-2 text-sm font-bold">&quot;The connection to the academic grid was interrupted.&quot;</p>
                  <Button
                    variant="link"
                    onClick={() => queryClient.invalidateQueries({ queryKey: ['teacher-grades'] })}
                    className="mt-4 text-primary font-black"
                  >
                    Attempt Re-sync
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <GradesTable
                    grades={mappedGrades}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onFilter={() => setShowFilters(!showFilters)}
                    onSort={handleSortToggle}
                    onExport={() => setIsExportModalOpen(true)}
                    isExporting={isExporting}
                    onPublishAll={() => bulkPublishMutation.mutate()}
                    isPublishingAll={bulkPublishMutation.isPending}
                    onEditGrade={setEditingGrade}
                    onPublishGrade={(grade) => publishGradeMutation.mutate(grade.id)}
                    publishingGradeId={publishGradeMutation.isPending ? publishGradeMutation.variables : null}
                    onDeleteGrade={setGradeToDelete}
                    onViewDetailsGrade={handleViewDetails}
                    currentPage={currentPage}
                    totalPages={apiPagination.totalPages || 1}
                    totalItems={apiPagination.total || mappedGrades.length}
                    pageSize={pageSize}
                    onPageSizeChange={(newSize) => {
                      setPageSize(newSize);
                      setCurrentPage(1);
                    }}
                    onPageChange={handlePageChange}
                    isLoading={isLoading}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </main>

      {/* Multi-Format Grade Export Modal */}
      <TeacherGradeExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        grades={mappedExportGrades.length > 0 ? mappedExportGrades : mappedGrades}
        isLoading={isExportLoading}
        totalAvailable={apiPagination.total || mappedGrades.length}
        sessionName={(sessionsData as any[])?.find((s: any) => s.id === selectedSessionId)?.name}
        className={(classesData as any[])?.find((c: any) => c.id === selectedClassId)?.name}
        categoryLabel={selectedCategory !== 'all' ? selectedCategory : undefined}
        schoolProfile={schoolProfile}
        schoolId={modalSchoolId}
        teacherName={user?.name || user?.email || 'Teacher'}
        teacherId={user?.id}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!gradeToDelete} onOpenChange={(open) => { if (!open) { setGradeToDelete(null); setDeleteConfirmName(''); } }}>
        <DialogContent className="sm:max-w-md rounded-[2.5rem] p-0 overflow-hidden border-slate-200 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 z-50">
          <div className="p-8 border-b border-slate-100 dark:border-slate-800 bg-rose-50/50 dark:bg-rose-900/10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-rose-100 dark:bg-rose-900/30 text-rose-600 rounded-2xl">
                <AlertTriangle size={24} />
              </div>
              <DialogTitle className="text-xl font-black tracking-tighter uppercase text-slate-900 dark:text-white">
                Delete Record
              </DialogTitle>
            </div>
          </div>
          <div className="p-8 space-y-6">
            <DialogDescription className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm">
              This action cannot be undone. To proceed, please type <span className="font-black text-slate-900 dark:text-white">{gradeToDelete?.name}</span> to confirm deletion.
            </DialogDescription>
            <Input
              placeholder="Student name"
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              className="rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <DialogFooter className="p-8 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setGradeToDelete(null); setDeleteConfirmName(''); }} className="h-10 rounded-xl px-4 font-bold border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300">
              Cancel
            </Button>
            <Button
              disabled={!gradeToDelete || deleteConfirmName !== gradeToDelete.name || deleteGradeMutation.isPending}
              onClick={handleConfirmDelete}
              className="h-10 rounded-xl px-4 font-black uppercase tracking-wider text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-500/20 active:scale-95 transition-all"
            >
              {deleteGradeMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin inline-block" />
                  Deleting...
                </>
              ) : (
                'Delete Forever'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Grade entry, upload, instructions, OCR modals and Upgrade popup */}
      <GradeEntryModal
        isOpen={isEntryModalOpen}
        onClose={() => {
          setIsEntryModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
        }}
        schoolId={modalSchoolId}
      />

      <GradeUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
        }}
        schoolId={modalSchoolId}
      />

      <GradeUploadInstructionsModal
        isOpen={isUploadInstructionsModalOpen}
        onClose={() => setIsUploadInstructionsModalOpen(false)}
        onProceed={proceedToUpload}
      />

      <GradeOCRModal
        isOpen={isOCRModalOpen}
        onClose={() => {
          setIsOCRModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['teacher-grades'] });
        }}
        schoolId={modalSchoolId}
      />

      <Dialog open={isUpgradePopupOpen} onOpenChange={setIsUpgradePopupOpen}>
        <DialogContent className="sm:max-w-md rounded-[2.5rem] p-0 overflow-hidden border-0 shadow-2xl">
          <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-10 text-white overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-purple-500/10" />
            <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-amber-400/5 blur-3xl" />
            <div className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-purple-500/5 blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-14 w-14 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center">
                  <Lock size={24} className="text-amber-400" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-400">Premium Feature</p>
                  <h2 className="text-xl font-black tracking-tight text-white">AI Vision Scanner</h2>
                </div>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">
                Snap a photo of any physical mark sheet and let AI automatically extract all student names and scores for you.
              </p>
            </div>
          </div>

          <div className="p-8 bg-white dark:bg-slate-950 space-y-6">
            <div className="space-y-3">
              {[
                'Scan handwritten or printed mark sheets',
                'AI extracts names & scores automatically',
                'Review & edit before saving',
                'Works with any image format',
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-3">
                  <div className="h-5 w-5 rounded-full bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/20 flex items-center justify-center shrink-0">
                    <Sparkles size={10} className="text-amber-500" />
                  </div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{feat}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 pt-2">
              {subEnforcedTeachers ? (
                <Button
                  onClick={() => { setIsUpgradePopupOpen(false); window.location.href = '/dashboard/teacher/billing'; }}
                  className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-sm bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-600 hover:to-amber-500 text-white shadow-lg shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles size={16} /> Upgrade Your Plan <ArrowRight size={16} />
                </Button>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-medium bg-amber-500/10 dark:bg-amber-500/5 p-3 rounded-xl border border-amber-500/20 leading-relaxed">
                    Individual teacher subscriptions are deactivated. Access to the AI Vision Scanner is managed via your school's institutional plan. Please notify your school administration to upgrade their plan.
                  </p>
                  <Button
                    onClick={() => {
                      if (typeof navigator !== 'undefined') {
                        navigator.clipboard.writeText("Hi Administrator, we need the AI Vision Grade Scanner feature to scan physical mark sheets and automatically record grades. Could you please upgrade our school's Qefas Hub subscription plan to unlock it for teachers? Thank you!");
                        toast.success("Request message copied to clipboard!");
                      }
                    }}
                    className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-xs bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-600 hover:to-amber-500 text-white shadow-lg shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <Sparkles size={16} /> Copy Request for Admin <ArrowRight size={16} />
                  </Button>
                </div>
              )}
              <Button
                variant="ghost"
                onClick={() => setIsUpgradePopupOpen(false)}
                className="w-full h-10 rounded-xl font-bold text-slate-500 hover:text-slate-700 text-sm"
              >
                Maybe later
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <GradeDetailsModal
        isOpen={!!selectedGradeForDetails}
        onClose={() => setSelectedGradeForDetails(null)}
        grade={selectedGradeForDetails}
        gradingSystem={activeGradingScale}
        onEdit={(student) => {
          setSelectedGradeForDetails(null);
          setEditingGrade(student);
        }}
      />
    </div>
  );
};

export default GradesOverview;
