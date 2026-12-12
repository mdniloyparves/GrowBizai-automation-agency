import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  DollarSign,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/coachpulseDefaults';
import type {
  CoachPulseViewMode,
  CoachPulseWorkspaceState,
} from '../../types/coachpulse';

interface CoachPulseOverviewTabProps {
  workspace: CoachPulseWorkspaceState;
  onNavigate: (view: CoachPulseViewMode) => void;
}

export function CoachPulseOverviewTab({
  workspace,
  onNavigate,
}: CoachPulseOverviewTabProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const activeBranch = tenant.activeBranch;
  const currency = tenant.currencySymbol;

  const visibleBatches =
    activeBranch === 'All Branches'
      ? workspace.batches
      : workspace.batches.filter((b) => b.branch === activeBranch);

  const visibleBatchIds = new Set(visibleBatches.map((b) => b.id));
  const visibleStudents = workspace.students.filter(
    (s) => s.status === 'Active' && visibleBatchIds.has(s.batchId),
  );
  const visibleStudentIds = new Set(visibleStudents.map((s) => s.id));

  const todayRecords = workspace.attendance.filter(
    (r) => r.date === TODAY_ISO && visibleStudentIds.has(r.studentId),
  );
  const presentOrLateCount = todayRecords.filter(
    (r) => r.status === 'Present' || r.status === 'Late',
  ).length;
  const attendancePct =
    todayRecords.length > 0
      ? Math.round((presentOrLateCount / todayRecords.length) * 100)
      : 0;

  const visibleInvoices = workspace.invoices.filter((inv) =>
    visibleBatchIds.has(inv.batchId),
  );
  const collectedTotal = visibleInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const pendingDueTotal = visibleInvoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.paidAmount),
    0,
  );
  const dueInvoiceCount = visibleInvoices.filter((inv) => inv.status !== 'Paid').length;

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Active Students</span>
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {visibleStudents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {visibleBatches.length} active {visibleBatches.length === 1 ? 'batch' : 'batches'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Today&apos;s Attendance</span>
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {attendancePct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">{presentOrLateCount}</span> of{' '}
            <span className="font-mono tabular-nums">{todayRecords.length}</span> marked present
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Monthly Revenue Collected</span>
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {currency}
            {collectedTotal.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            bKash, Nagad, AirTM &amp; Cash desk
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Pending / Due Fees</span>
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-amber-600 dark:text-amber-400">
            {currency}
            {pendingDueTotal.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">{dueInvoiceCount}</span> open or partial
            invoices
          </p>
        </div>
      </div>

      {/* Upcoming Batch Schedules & Recent Dispatch Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Upcoming Batch Schedules
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('admin-batches')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Manage Batches
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleBatches.map((batch) => {
              const teacher = workspace.teachers.find((t) => t.id === batch.instructorId);
              const enrolled = workspace.students.filter(
                (s) => s.batchId === batch.id && s.status === 'Active',
              ).length;
              return (
                <div
                  key={batch.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {batch.name}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {batch.nextSessionLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {batch.scheduleDays} · {batch.timeSlot} · {batch.room} ·{' '}
                      {teacher?.name ?? 'Instructor Assigned'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                      {enrolled}/{batch.capacity} seats
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('admin-attendance')}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Mark Attendance
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Guardian Notifications & Quick Actions */}
        <div className="xl:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Recent Guardian Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin-attendance')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Trigger Alerts
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[280px] overflow-y-auto">
              {workspace.alertLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="px-6 py-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {log.type} · {log.channel}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {log.sentAt}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    To {log.recipientName} ({log.recipientContact})
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                    {log.messagePreview}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Desk Shortcuts
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('admin-students')}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-center justify-between"
              >
                <span>New Admission</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-fees')}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-center justify-between"
              >
                <span>Collect Fee</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-exams')}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-center justify-between"
              >
                <span>Publish Merit List</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-payouts')}
                className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-center justify-between"
              >
                <span>Teacher Payouts</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
