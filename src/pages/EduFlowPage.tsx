import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Rocket,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { EduFlowLandingView } from '../components/eduflow/EduFlowLandingView';
import { EduFlowSchoolAdminView } from '../components/eduflow/EduFlowSchoolAdminView';
import { EduFlowStudentParentView } from '../components/eduflow/EduFlowStudentParentView';
import { EduFlowSuperAdminView } from '../components/eduflow/EduFlowSuperAdminView';
import { EduFlowTeacherView } from '../components/eduflow/EduFlowTeacherView';
import { CURRENCY_META, EDUFLOW_PLANS } from '../data/eduflowDefaults';
import { loadEduFlowState, saveEduFlowState } from '../services/eduflowService';
import type {
  AttendanceMark,
  CurrencyCode,
  EduFlowAssignment,
  EduFlowBillingCycle,
  EduFlowPlanId,
  EduFlowRole,
  EduFlowStaff,
  EduFlowTab,
  EduFlowWorkspaceState,
  GatewayWebhookConfig,
  PaymentGatewayProvider,
  SchoolTenant,
  TenantSubscriptionStatus,
} from '../types/eduflow';

const NAV_ITEMS: Array<{ id: EduFlowTab; label: string; icon: typeof Rocket; role?: EduFlowRole }> = [
  { id: 'landing', label: 'Landing & Pricing', icon: Rocket },
  { id: 'super-admin', label: 'Super Admin (MRR)', icon: LayoutDashboard, role: 'Super Admin' },
  { id: 'school-admin', label: 'School Admin', icon: Building2, role: 'School Admin' },
  { id: 'teacher', label: 'Teacher Portal', icon: UserCheck, role: 'Teacher' },
  { id: 'student-parent', label: 'Student & Parent', icon: Users, role: 'Student / Parent' },
];

export function EduFlowPage() {
  const [workspace, setWorkspace] = useState<EduFlowWorkspaceState>(() =>
    loadEduFlowState(),
  );
  const [activeTab, setActiveTab] = useState<EduFlowTab>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 14-Day Free Trial Onboarding Modal state
  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const [trialPlanId, setTrialPlanId] = useState<EduFlowPlanId>('growth');
  const [trialSchoolName, setTrialSchoolName] = useState('');
  const [trialCountry, setTrialCountry] = useState('United Kingdom');
  const [trialCurrency, setTrialCurrency] = useState<CurrencyCode>('GBP');
  const [trialTimezone, setTrialTimezone] = useState('Europe/London');
  const [trialGateway, setTrialGateway] = useState<PaymentGatewayProvider>('AirTM');
  const [trialAdminEmail, setTrialAdminEmail] = useState('');

  const [gdprModalOpen, setGdprModalOpen] = useState(false);

  // Sync Tailwind .dark class on <html> while EduFlow is active; remove on unmount for GrowBizAI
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
    saveEduFlowState(workspace);
  }, [workspace]);

  const activeTenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ??
    workspace.tenants[0];

  const handleToggleTheme = () => {
    setWorkspace((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleRoleSwitch = (role: EduFlowRole) => {
    setWorkspace((prev) => ({ ...prev, activeRole: role }));
    if (role === 'Super Admin') setActiveTab('super-admin');
    if (role === 'School Admin') setActiveTab('school-admin');
    if (role === 'Teacher') setActiveTab('teacher');
    if (role === 'Student / Parent') setActiveTab('student-parent');
  };

  const handleStartTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trialSchoolName.trim() || !trialAdminEmail.trim()) return;

    const newTenant: SchoolTenant = {
      id: `tenant-${Date.now()}`,
      name: trialSchoolName.trim(),
      country: trialCountry.trim() || 'International',
      currency: trialCurrency,
      timezone: trialTimezone,
      academicYear: '2026–2027',
      customDomain: `${trialSchoolName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.eduflow.app`,
      planId: trialPlanId,
      billingCycle: workspace.billingCycle,
      gateway: trialGateway,
      subscriptionStatus: 'Trialing',
      nextRenewalDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      enrolledCount: 45,
      adminEmail: trialAdminEmail.trim(),
    };

    setWorkspace((prev) => ({
      ...prev,
      activeTenantId: newTenant.id,
      activeRole: 'School Admin',
      tenants: [newTenant, ...prev.tenants],
    }));

    setTrialModalOpen(false);
    setTrialSchoolName('');
    setTrialAdminEmail('');
    setActiveTab('school-admin');
  };

  const handleUpdateTenantStatus = (tenantId: string, status: TenantSubscriptionStatus) => {
    setWorkspace((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.id === tenantId ? { ...t, subscriptionStatus: status } : t,
      ),
    }));
  };

  const handleUpdateTenantPlan = (tenantId: string, planId: EduFlowPlanId) => {
    setWorkspace((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, planId } : t)),
    }));
  };

  const handleSaveGateway = (gateway: GatewayWebhookConfig) => {
    setWorkspace((prev) => ({
      ...prev,
      gateways: prev.gateways.map((g) => (g.provider === gateway.provider ? gateway : g)),
    }));
  };

  const handleSaveTenantSettings = (updated: SchoolTenant, nextAgencyBrand: string) => {
    setWorkspace((prev) => ({
      ...prev,
      agencyBrandName: nextAgencyBrand,
      tenants: prev.tenants.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const handleAddStaff = (member: EduFlowStaff) => {
    setWorkspace((prev) => ({
      ...prev,
      staff: [member, ...prev.staff],
    }));
  };

  const handleGenerateMonthlyTuition = (monthLabel: string, baseAmountUsd: number) => {
    const rate = CURRENCY_META[activeTenant.currency]?.rateFromUsd ?? 1;
    const localAmount = Math.round(baseAmountUsd * rate);
    const tenantStudents = workspace.students.filter((s) => s.tenantId === activeTenant.id);
    const targets = tenantStudents.length > 0 ? tenantStudents : workspace.students.slice(0, 5);

    const newInvoices = targets.slice(0, 5).map((stu, i) => ({
      id: `TUI-${Date.now().toString().slice(-4)}-${i + 1}`,
      tenantId: activeTenant.id,
      studentId: stu.id,
      studentName: stu.name,
      parentEmail: stu.parentEmail,
      monthLabel,
      amount: localAmount,
      currency: activeTenant.currency,
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      status: 'Pending' as const,
    }));

    setWorkspace((prev) => ({
      ...prev,
      tuitionInvoices: [...newInvoices, ...prev.tuitionInvoices],
    }));
  };

  const handleSendReceipt = (invoiceId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tuitionInvoices: prev.tuitionInvoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, receiptSentAt: new Date().toISOString() } : inv,
      ),
    }));
  };

  const handleSetAttendance = (studentId: string, mark: AttendanceMark) => {
    setWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, attendanceToday: mark } : s,
      ),
    }));
  };

  const handleMarkAllPresent = () => {
    setWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) => ({ ...s, attendanceToday: 'Present' })),
    }));
  };

  const handleUpdateCourseScore = (studentId: string, courseCode: string, score: number) => {
    setWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          courses: s.courses.map((c) => (c.courseCode === courseCode ? { ...c, score } : c)),
        };
      }),
    }));
  };

  const handleAddAssignment = (assignment: EduFlowAssignment) => {
    setWorkspace((prev) => ({
      ...prev,
      assignments: [assignment, ...prev.assignments],
    }));
  };

  const handlePayTuitionInvoice = (invoiceId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tuitionInvoices: prev.tuitionInvoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: 'Paid', receiptSentAt: new Date().toISOString() }
          : inv,
      ),
    }));
  };

  const isTenantSuspended =
    activeTenant.subscriptionStatus === 'Suspended' &&
    activeTab !== 'landing' &&
    activeTab !== 'super-admin';

  const renderSidebar = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {workspace.agencyBrandName}
          </span>
        </div>

        <nav className="space-y-1" aria-label="EduFlow modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.role) {
                    setWorkspace((prev) => ({ ...prev, activeRole: item.role! }));
                  }
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setGdprModalOpen(true)}
          className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 hover:brightness-95 transition-all whitespace-nowrap"
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>GDPR Privacy Notice</span>
        </button>

        <Link
          to="/products"
          className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to GrowBizAI</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3.5 print:hidden">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Tenant:</span>
                <select
                  value={activeTenant.id}
                  onChange={(e) =>
                    setWorkspace((prev) => ({ ...prev, activeTenantId: e.target.value }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-white text-xs"
                >
                  {workspace.tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.subscriptionStatus})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={workspace.activeRole}
                onChange={(e) => handleRoleSwitch(e.target.value as EduFlowRole)}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                aria-label="Switch Portal Role"
              >
                <option value="Super Admin">Role: Super Admin</option>
                <option value="School Admin">Role: School Admin</option>
                <option value="Teacher">Role: Teacher</option>
                <option value="Student / Parent">Role: Student / Parent</option>
              </select>

              <button
                type="button"
                onClick={handleToggleTheme}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                aria-label={workspace.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {workspace.theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8">
          <div className="max-w-6xl mx-auto">
            {isTenantSuspended ? (
              <div className="bg-white dark:bg-[#111827] border-2 border-rose-500 rounded-2xl p-8 text-center max-w-xl mx-auto space-y-4 my-12">
                <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Institution Access Auto-Suspended
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  The recurring {activeTenant.gateway} subscription for{' '}
                  <span className="font-semibold">{activeTenant.name}</span> failed billing
                  verification. All academic data remains preserved under GDPR retention rules.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateTenantStatus(activeTenant.id, 'Active')}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Retry Card Payment &amp; Reactivate
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('super-admin')}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    Open Super Admin Billing
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'landing' && (
                  <EduFlowLandingView
                    agencyBrandName={workspace.agencyBrandName}
                    billingCycle={workspace.billingCycle}
                    onChangeCycle={(cycle: EduFlowBillingCycle) =>
                      setWorkspace((prev) => ({ ...prev, billingCycle: cycle }))
                    }
                    onStartTrial={(planId = 'growth') => {
                      setTrialPlanId(planId);
                      setTrialModalOpen(true);
                    }}
                    onLaunchDemo={() => {
                      setWorkspace((prev) => ({
                        ...prev,
                        activeTenantId: 'tenant-oakridge',
                        activeRole: 'Super Admin',
                      }));
                      setActiveTab('super-admin');
                    }}
                  />
                )}

                {activeTab === 'super-admin' && (
                  <EduFlowSuperAdminView
                    tenants={workspace.tenants}
                    gateways={workspace.gateways}
                    onUpdateTenantStatus={handleUpdateTenantStatus}
                    onUpdateTenantPlan={handleUpdateTenantPlan}
                    onSwitchToTenant={(tenantId) => {
                      setWorkspace((prev) => ({
                        ...prev,
                        activeTenantId: tenantId,
                        activeRole: 'School Admin',
                      }));
                      setActiveTab('school-admin');
                    }}
                    onSaveGateway={handleSaveGateway}
                  />
                )}

                {activeTab === 'school-admin' && (
                  <EduFlowSchoolAdminView
                    tenant={activeTenant}
                    agencyBrandName={workspace.agencyBrandName}
                    students={workspace.students}
                    staff={workspace.staff}
                    tuitionInvoices={workspace.tuitionInvoices}
                    onSaveTenantSettings={handleSaveTenantSettings}
                    onAddStaff={handleAddStaff}
                    onGenerateMonthlyTuition={handleGenerateMonthlyTuition}
                    onSendReceipt={handleSendReceipt}
                  />
                )}

                {activeTab === 'teacher' && (
                  <EduFlowTeacherView
                    tenantId={activeTenant.id}
                    students={workspace.students}
                    assignments={workspace.assignments}
                    onSetAttendance={handleSetAttendance}
                    onMarkAllPresent={handleMarkAllPresent}
                    onUpdateCourseScore={handleUpdateCourseScore}
                    onAddAssignment={handleAddAssignment}
                  />
                )}

                {activeTab === 'student-parent' && (
                  <EduFlowStudentParentView
                    tenant={activeTenant}
                    students={workspace.students}
                    schedule={workspace.schedule}
                    tuitionInvoices={workspace.tuitionInvoices}
                    onPayTuitionInvoice={handlePayTuitionInvoice}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* 14-Day Free Trial Onboarding Modal */}
      {trialModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleStartTrialSubmit}
            className="w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  14-Day Free Trial Onboarding
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Provision Your School Portal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  School or College Name
                </span>
                <input
                  type="text"
                  required
                  value={trialSchoolName}
                  onChange={(e) => setTrialSchoolName(e.target.value)}
                  placeholder="e.g., Cambridge International College"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  School Admin Email
                </span>
                <input
                  type="email"
                  required
                  value={trialAdminEmail}
                  onChange={(e) => setTrialAdminEmail(e.target.value)}
                  placeholder="principal@school.edu"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">Country</span>
                <input
                  type="text"
                  value={trialCountry}
                  onChange={(e) => setTrialCountry(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Billing Currency
                </span>
                <select
                  value={trialCurrency}
                  onChange={(e) => setTrialCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'] as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">Plan Tier</span>
                <select
                  value={trialPlanId}
                  onChange={(e) => setTrialPlanId(e.target.value as EduFlowPlanId)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {EDUFLOW_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.monthlyPrice}/mo)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Payment Gateway
                </span>
                <select
                  value={trialGateway}
                  onChange={(e) => setTrialGateway(e.target.value as PaymentGatewayProvider)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  <option value="AirTM">AirTM (mdniloyparves76@gmail.com)</option>
                  <option value="bKash">bKash (+8801571236697)</option>
                  <option value="Nagad">Nagad (+8801571236697)</option>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Launch 14-Day Trial Workspace
              </button>
            </div>
          </form>
        </div>
      )}

      {/* GDPR Privacy Notice Modal */}
      {gdprModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  GDPR &amp; International Student Data Notice
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGdprModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                {workspace.agencyBrandName} isolates each school&apos;s academic, attendance, and
                tuition billing data per tenant under EU/UK GDPR Articles 6 &amp; 28 principles.
              </p>
              <p>
                School Administrators can export student rosters, attendance logs, and tuition
                ledgers cleanly as CSV or printable PDF report cards at any time for Right to Data
                Portability compliance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGdprModalOpen(false)}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white"
            >
              Acknowledge &amp; Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
