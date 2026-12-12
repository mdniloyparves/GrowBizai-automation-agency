import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Building2,
  CalendarClock,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Receipt,
  RotateCcw,
  Sun,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CoachPulseAttendanceTab } from '../components/coachpulse/CoachPulseAttendanceTab';
import { CoachPulseBatchesTab } from '../components/coachpulse/CoachPulseBatchesTab';
import { CoachPulseExamsTab } from '../components/coachpulse/CoachPulseExamsTab';
import { CoachPulseFeesTab } from '../components/coachpulse/CoachPulseFeesTab';
import { CoachPulseLandingView } from '../components/coachpulse/CoachPulseLandingView';
import { CoachPulseOverviewTab } from '../components/coachpulse/CoachPulseOverviewTab';
import { CoachPulsePayoutsTab } from '../components/coachpulse/CoachPulsePayoutsTab';
import { CoachPulseStudentPortalView } from '../components/coachpulse/CoachPulseStudentPortalView';
import { CoachPulseStudentsTab } from '../components/coachpulse/CoachPulseStudentsTab';
import { COACHPULSE_PLANS, TODAY_ISO } from '../data/coachpulseDefaults';
import {
  generateNextStudentCode,
  loadCoachPulseState,
  resetCoachPulseState,
  saveCoachPulseState,
} from '../services/coachpulseService';
import type {
  AttendanceStatus,
  CoachBatch,
  CoachPulseAlertChannel,
  CoachPulseGateway,
  CoachPulsePlanId,
  CoachPulseViewMode,
  CoachPulseWorkspaceState,
  CoachStudent,
  CoachingTenant,
  FeeInvoice,
  ModelTest,
} from '../types/coachpulse';

const ADMIN_SIDEBAR_ITEMS: Array<{
  id: CoachPulseViewMode;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'admin-overview', label: 'Analytics Overview', icon: LayoutDashboard },
  { id: 'admin-batches', label: 'Batches & Courses', icon: CalendarClock },
  { id: 'admin-students', label: 'Admissions & ID Cards', icon: Users },
  { id: 'admin-attendance', label: 'Attendance & Alerts', icon: UserCheck },
  { id: 'admin-exams', label: 'Model Tests & Merit', icon: Award },
  { id: 'admin-fees', label: 'Fees & Receipts', icon: Receipt },
  { id: 'admin-payouts', label: 'Teacher Payouts', icon: Wallet },
];

export function CoachPulsePage() {
  const [workspace, setWorkspace] = useState<CoachPulseWorkspaceState>(() =>
    loadCoachPulseState(),
  );
  const [viewMode, setViewMode] = useState<CoachPulseViewMode>('landing');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Start Free Trial Onboarding Modal state
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialPlanId, setTrialPlanId] = useState<CoachPulsePlanId>('pro');
  const [trialInstituteName, setTrialInstituteName] = useState('');
  const [trialBranchName, setTrialBranchName] = useState('Main Branch');
  const [trialAdminEmail, setTrialAdminEmail] = useState('');
  const [trialPhone, setTrialPhone] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (workspace.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [workspace.theme]);

  useEffect(() => {
    saveCoachPulseState(workspace);
  }, [workspace]);

  const activeTenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];

  const isAdminView = viewMode.startsWith('admin-');

  const handleOpenTrial = (planId: CoachPulsePlanId) => {
    setTrialPlanId(planId);
    setTrialOpen(true);
  };

  const handleSubmitTrial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trialInstituteName.trim() || !trialAdminEmail.trim()) return;

    const newTenant: CoachingTenant = {
      id: `tenant-${Date.now()}`,
      name: trialInstituteName.trim(),
      tagline: 'Coaching Center & Test Prep Workspace',
      branches: [trialBranchName.trim() || 'Main Branch'],
      activeBranch: 'All Branches',
      currencySymbol: '$',
      currencyCode: 'USD',
      planId: trialPlanId,
      billingCycle: workspace.billingCycle,
      trialEndsAt: '2026-12-21',
      adminEmail: trialAdminEmail.trim(),
      phone: trialPhone.trim() || '+880 1700-000000',
      address: `${trialBranchName.trim() || 'Main Branch'} Campus`,
    };

    setWorkspace((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
      activeTenantId: newTenant.id,
      role: 'Admin',
    }));
    setTrialInstituteName('');
    setTrialAdminEmail('');
    setTrialPhone('');
    setTrialOpen(false);
    setViewMode('admin-overview');
  };

  const handleAddBatch = (batchInput: Omit<CoachBatch, 'id'>) => {
    const newBatch: CoachBatch = {
      id: `batch-${Date.now()}`,
      ...batchInput,
    };
    setWorkspace((prev) => ({
      ...prev,
      batches: [newBatch, ...prev.batches],
    }));
  };

  const handleAdmitStudent = (
    studentInput: Omit<CoachStudent, 'id' | 'studentCode' | 'admissionDate' | 'status'>,
  ) => {
    const studentId = `stu-${Date.now()}`;
    const studentCode = generateNextStudentCode(workspace.students);
    const batch = workspace.batches.find((b) => b.id === studentInput.batchId);
    const newStudent: CoachStudent = {
      id: studentId,
      studentCode,
      ...studentInput,
      admissionDate: TODAY_ISO,
      status: 'Active',
    };
    const openingInvoice: FeeInvoice = {
      id: `inv-${Date.now()}`,
      receiptNo: `CP-RCP-${String(Math.floor(100000 + Math.random() * 900000))}`,
      studentId,
      batchId: studentInput.batchId,
      billingLabel: 'Admission & December Tuition',
      feeType: batch?.feeType ?? 'Monthly Tuition',
      totalAmount: studentInput.monthlyFee,
      paidAmount: 0,
      dueDate: '2026-12-15',
      status: 'Due',
      payments: [],
    };
    setWorkspace((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students],
      invoices: [openingInvoice, ...prev.invoices],
    }));
  };

  const handleMarkAttendance = (
    date: string,
    batchId: string,
    studentId: string,
    status: AttendanceStatus,
  ) => {
    setWorkspace((prev) => {
      const idx = prev.attendance.findIndex(
        (r) => r.date === date && r.batchId === batchId && r.studentId === studentId,
      );
      if (idx >= 0) {
        const next = [...prev.attendance];
        next[idx] = { ...next[idx], status };
        return { ...prev, attendance: next };
      }
      return {
        ...prev,
        attendance: [
          ...prev.attendance,
          { id: `att-${Date.now()}-${studentId}`, date, batchId, studentId, status },
        ],
      };
    });
  };

  const handleMarkBatchAllPresent = (date: string, batchId: string) => {
    setWorkspace((prev) => {
      const batchStudents = prev.students.filter(
        (s) => s.batchId === batchId && s.status === 'Active',
      );
      const filtered = prev.attendance.filter(
        (r) => !(r.date === date && r.batchId === batchId),
      );
      const created = batchStudents.map((s) => ({
        id: `att-${date}-${s.id}`,
        date,
        batchId,
        studentId: s.id,
        status: 'Present' as const,
      }));
      return { ...prev, attendance: [...filtered, ...created] };
    });
  };

  const handleSendAbsentAlert = (
    date: string,
    batchId: string,
    studentIds: string[],
    channel: CoachPulseAlertChannel,
  ) => {
    const batchName = workspace.batches.find((b) => b.id === batchId)?.name ?? 'Batch';
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setWorkspace((prev) => {
      const targetSet = new Set(studentIds);
      const nextAttendance = prev.attendance.map((r) =>
        r.date === date && r.batchId === batchId && targetSet.has(r.studentId)
          ? { ...r, alertSent: true, alertChannel: channel, alertSentAt: `${date} ${timeLabel}` }
          : r,
      );
      const newLogs = studentIds
        .map((sid) => prev.students.find((s) => s.id === sid))
        .filter((s): s is CoachStudent => Boolean(s))
        .map((s) => ({
          id: `log-${Date.now()}-${s.id}`,
          type: 'Absent Alert' as const,
          channel,
          recipientName: s.guardianName,
          recipientContact: channel === 'Email' ? s.guardianEmail : s.guardianPhone,
          studentName: s.name,
          messagePreview: `${activeTenant.name}: ${s.name} was marked Absent in ${batchName} on ${date}.`,
          sentAt: `${date} ${timeLabel}`,
        }));
      return {
        ...prev,
        attendance: nextAttendance,
        alertLogs: [...newLogs, ...prev.alertLogs],
      };
    });
  };

  const handleCreateModelTest = (
    testInput: Omit<ModelTest, 'id' | 'resultsPublished' | 'marksByStudentId'>,
  ) => {
    const batchStudents = workspace.students.filter((s) => s.batchId === testInput.batchId);
    const initialMarks: Record<string, number> = {};
    batchStudents.forEach((s) => {
      initialMarks[s.id] = 0;
    });
    const newTest: ModelTest = {
      id: `mt-${Date.now()}`,
      ...testInput,
      resultsPublished: false,
      marksByStudentId: initialMarks,
    };
    setWorkspace((prev) => ({
      ...prev,
      modelTests: [newTest, ...prev.modelTests],
    }));
  };

  const handleUpdateMark = (testId: string, studentId: string, marks: number) => {
    setWorkspace((prev) => ({
      ...prev,
      modelTests: prev.modelTests.map((t) =>
        t.id === testId
          ? { ...t, marksByStudentId: { ...t.marksByStudentId, [studentId]: marks } }
          : t,
      ),
    }));
  };

  const handleSendResultNotifications = (testId: string, channel: CoachPulseAlertChannel) => {
    const test = workspace.modelTests.find((t) => t.id === testId);
    if (!test) return;
    const batchStudents = workspace.students.filter((s) => s.batchId === test.batchId);
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setWorkspace((prev) => ({
      ...prev,
      modelTests: prev.modelTests.map((t) =>
        t.id === testId ? { ...t, resultsPublished: true } : t,
      ),
      alertLogs: [
        ...batchStudents.map((s) => ({
          id: `log-res-${Date.now()}-${s.id}`,
          type: 'Exam Result' as const,
          channel,
          recipientName: s.guardianName,
          recipientContact: channel === 'Email' ? s.guardianEmail : s.guardianPhone,
          studentName: s.name,
          messagePreview: `${test.title}: ${s.name} scored ${test.marksByStudentId[s.id] ?? 0}/${test.totalMarks}.`,
          sentAt: `${TODAY_ISO} ${timeLabel}`,
        })),
        ...prev.alertLogs,
      ],
    }));
  };

  const handleRecordPayment = (
    invoiceId: string,
    amount: number,
    gateway: CoachPulseGateway,
    reference: string,
  ) => {
    const paidAt = `${TODAY_ISO} ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    setWorkspace((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextPaid = Math.min(inv.totalAmount, inv.paidAmount + amount);
        const nextStatus =
          nextPaid >= inv.totalAmount ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Due';
        return {
          ...inv,
          paidAmount: nextPaid,
          status: nextStatus,
          payments: [
            ...inv.payments,
            {
              id: `pay-${Date.now()}`,
              paidAt,
              amount,
              gateway,
              reference,
            },
          ],
        };
      }),
    }));
  };

  const handleGenerateBatchInvoices = (batchId: string, billingLabel: string) => {
    const batch = workspace.batches.find((b) => b.id === batchId);
    if (!batch) return;
    const batchStudents = workspace.students.filter(
      (s) => s.batchId === batchId && s.status === 'Active',
    );
    const created: FeeInvoice[] = batchStudents.map((stu, idx) => ({
      id: `inv-${Date.now()}-${idx}`,
      receiptNo: `CP-RCP-${String(Math.floor(100000 + Math.random() * 900000))}`,
      studentId: stu.id,
      batchId,
      billingLabel,
      feeType: batch.feeType,
      totalAmount: stu.monthlyFee,
      paidAmount: 0,
      dueDate: '2027-01-05',
      status: 'Due',
      payments: [],
    }));
    setWorkspace((prev) => ({
      ...prev,
      invoices: [...created, ...prev.invoices],
    }));
  };

  const handleToggleGateway = (provider: 'bKash' | 'Nagad' | 'AirTM') => {
    setWorkspace((prev) => ({
      ...prev,
      gateways: prev.gateways.map((g) =>
        g.provider === provider ? { ...g, enabled: !g.enabled } : g,
      ),
    }));
  };

  const handleLogTeacherClass = (teacherId: string, deltaClasses: number, deltaDays: number) => {
    setWorkspace((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacherId
          ? {
              ...t,
              classesTakenThisMonth: Math.max(0, t.classesTakenThisMonth + deltaClasses),
              daysPresentThisMonth: Math.max(0, t.daysPresentThisMonth + deltaDays),
            }
          : t,
      ),
    }));
  };

  const handleToggleTeacherPaid = (teacherId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacherId
          ? {
              ...t,
              payoutStatus: t.payoutStatus === 'Paid' ? 'Pending' : 'Paid',
              lastPaidDate: t.payoutStatus === 'Paid' ? undefined : TODAY_ISO,
            }
          : t,
      ),
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setViewMode('landing')}
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            CoachPulse
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setViewMode('landing')}
              className={`hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 ${
                viewMode === 'landing' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
              }`}
            >
              Landing &amp; Pricing
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin-overview')}
              className={`hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 ${
                isAdminView ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
              }`}
            >
              Admin Dashboard
            </button>
            <button
              type="button"
              onClick={() => setViewMode('student-portal')}
              className={`hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 ${
                viewMode === 'student-portal'
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : ''
              }`}
            >
              Student &amp; Guardian Portal
            </button>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              GrowBizAI
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenTrial('pro')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0"
            >
              Start Free Trial
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
              aria-label="Toggle navigation menu"
            >
              {mobileDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileDrawerOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-6 py-3 flex flex-wrap gap-3 bg-white dark:bg-slate-950">
            <button
              type="button"
              onClick={() => {
                setViewMode('landing');
                setMobileDrawerOpen(false);
              }}
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Landing &amp; Pricing
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('admin-overview');
                setMobileDrawerOpen(false);
              }}
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Admin Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('student-portal');
                setMobileDrawerOpen(false);
              }}
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Student &amp; Guardian Portal
            </button>
            <Link
              to="/products"
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              Back to GrowBizAI
            </Link>
          </div>
        )}
      </header>

      {/* Workspace Utility Toolbar below header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {activeTenant.name}
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <select
              value={workspace.activeTenantId}
              onChange={(e) =>
                setWorkspace((prev) => ({ ...prev, activeTenantId: e.target.value }))
              }
              aria-label="Select Coaching Institute Tenant"
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
            >
              {workspace.tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({COACHPULSE_PLANS.find((p) => p.id === t.planId)?.name})
                </option>
              ))}
            </select>

            {isAdminView && (
              <select
                value={activeTenant.activeBranch}
                onChange={(e) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    tenants: prev.tenants.map((t) =>
                      t.id === activeTenant.id ? { ...t, activeBranch: e.target.value } : t,
                    ),
                  }))
                }
                aria-label="Filter Branch"
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="All Branches">All Branches</option>
                {activeTenant.branches.map((br) => (
                  <option key={br} value={br}>
                    {br}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setWorkspace((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {workspace.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  Dark Mode
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setWorkspace(resetCoachPulseState())}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
              title="Reset demo workspace data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {viewMode === 'landing' && (
          <CoachPulseLandingView
            billingCycle={workspace.billingCycle}
            onChangeBillingCycle={(cycle) =>
              setWorkspace((prev) => ({ ...prev, billingCycle: cycle }))
            }
            onStartTrial={handleOpenTrial}
            onLaunchAdminDemo={() => setViewMode('admin-overview')}
            onLaunchStudentPortal={() => setViewMode('student-portal')}
          />
        )}

        {viewMode === 'student-portal' && (
          <CoachPulseStudentPortalView
            workspace={workspace}
            onSelectStudent={(studentId) =>
              setWorkspace((prev) => ({ ...prev, selectedStudentId: studentId }))
            }
            onOnlineFeePayment={handleRecordPayment}
          />
        )}

        {isAdminView && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Sidebar Navigation */}
            <aside className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
              <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Coaching Center Admin
                </p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                  Plan: {COACHPULSE_PLANS.find((p) => p.id === activeTenant.planId)?.name} (
                  {activeTenant.billingCycle})
                </p>
              </div>
              {ADMIN_SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = viewMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setViewMode(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors text-left ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </aside>

            {/* Module Viewport */}
            <section className="lg:col-span-9 min-w-0">
              {viewMode === 'admin-overview' && (
                <CoachPulseOverviewTab workspace={workspace} onNavigate={setViewMode} />
              )}
              {viewMode === 'admin-batches' && (
                <CoachPulseBatchesTab workspace={workspace} onAddBatch={handleAddBatch} />
              )}
              {viewMode === 'admin-students' && (
                <CoachPulseStudentsTab
                  workspace={workspace}
                  onAdmitStudent={handleAdmitStudent}
                />
              )}
              {viewMode === 'admin-attendance' && (
                <CoachPulseAttendanceTab
                  workspace={workspace}
                  onMarkAttendance={handleMarkAttendance}
                  onMarkBatchAllPresent={handleMarkBatchAllPresent}
                  onSendAbsentAlert={handleSendAbsentAlert}
                />
              )}
              {viewMode === 'admin-exams' && (
                <CoachPulseExamsTab
                  workspace={workspace}
                  onCreateTest={handleCreateModelTest}
                  onUpdateMark={handleUpdateMark}
                  onSendResultNotifications={handleSendResultNotifications}
                />
              )}
              {viewMode === 'admin-fees' && (
                <CoachPulseFeesTab
                  workspace={workspace}
                  onRecordPayment={handleRecordPayment}
                  onGenerateBatchInvoices={handleGenerateBatchInvoices}
                  onToggleGateway={handleToggleGateway}
                />
              )}
              {viewMode === 'admin-payouts' && (
                <CoachPulsePayoutsTab
                  workspace={workspace}
                  onLogTeacherClass={handleLogTeacherClass}
                  onToggleTeacherPaid={handleToggleTeacherPaid}
                />
              )}
            </section>
          </div>
        )}
      </main>

      {/* Start Free Trial Onboarding Modal */}
      {trialOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitTrial}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Start Your 14-Day CoachPulse Free Trial
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Launch a dedicated coaching workspace for your institute in seconds.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Subscription Tier
              </label>
              <div className="grid grid-cols-3 gap-2">
                {COACHPULSE_PLANS.map((plan) => {
                  const price =
                    workspace.billingCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setTrialPlanId(plan.id)}
                      className={`p-2.5 text-left rounded-lg border transition-colors ${
                        trialPlanId === plan.id
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {plan.name}
                      </p>
                      <p className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400">
                        ${price}/mo
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Coaching Center / Academy Name
                </label>
                <input
                  type="text"
                  required
                  value={trialInstituteName}
                  onChange={(e) => setTrialInstituteName(e.target.value)}
                  placeholder="e.g., Horizon Science Academy"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Primary Branch Name
                </label>
                <input
                  type="text"
                  value={trialBranchName}
                  onChange={(e) => setTrialBranchName(e.target.value)}
                  placeholder="Main Campus"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Director / Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={trialAdminEmail}
                  onChange={(e) => setTrialAdminEmail(e.target.value)}
                  placeholder="director@academy.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  value={trialPhone}
                  onChange={(e) => setTrialPhone(e.target.value)}
                  placeholder="+880 1711-000000"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTrialOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Launch Coaching Workspace
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
