import { CheckCircle2, Download, Plus, Wallet } from 'lucide-react';
import { computeTeacherPayout, exportCoachPulseCsv } from '../../services/coachpulseService';
import type { CoachPulseWorkspaceState } from '../../types/coachpulse';

interface CoachPulsePayoutsTabProps {
  workspace: CoachPulseWorkspaceState;
  onLogTeacherClass: (teacherId: string, deltaClasses: number, deltaDays: number) => void;
  onToggleTeacherPaid: (teacherId: string) => void;
}

export function CoachPulsePayoutsTab({
  workspace,
  onLogTeacherClass,
  onToggleTeacherPaid,
}: CoachPulsePayoutsTabProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const currency = tenant.currencySymbol;

  const totalMonthlyPayout = workspace.teachers.reduce(
    (sum, t) => sum + computeTeacherPayout(t),
    0,
  );
  const pendingPayoutTotal = workspace.teachers
    .filter((t) => t.payoutStatus === 'Pending')
    .reduce((sum, t) => sum + computeTeacherPayout(t), 0);

  const handleExportCsv = () => {
    exportCoachPulseCsv(
      'coachpulse-teacher-payouts.csv',
      [
        'Teacher Name',
        'Subject',
        'Payout Model',
        'Base Salary',
        'Per-Class Rate',
        'Classes Taken',
        'Days Present',
        'Calculated Payout',
        'Status',
      ],
      workspace.teachers.map((t) => [
        t.name,
        t.subject,
        t.payoutModel,
        t.baseSalary,
        t.perClassRate,
        t.classesTakenThisMonth,
        t.daysPresentThisMonth,
        computeTeacherPayout(t),
        t.payoutStatus,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Teacher &amp; Staff Payouts
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track instructor attendance and classes taken each month to auto-calculate fixed
            salaries, per-class commissions, or hybrid payouts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start"
        >
          <Download className="w-3.5 h-3.5" />
          Export Payroll CSV
        </button>
      </div>

      {/* Payroll Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Active Faculty</span>
            <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {workspace.teachers.length} Instructors
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Calculated Payroll</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {currency}
            {totalMonthlyPayout.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Disbursement</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
            {currency}
            {pendingPayoutTotal.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Teacher Payroll Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Instructor</th>
              <th className="py-3.5 px-4">Payout Model</th>
              <th className="py-3.5 px-4 text-right">Base / Rate</th>
              <th className="py-3.5 px-4">Classes &amp; Attendance</th>
              <th className="py-3.5 px-4 text-right">Calculated Payout</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Disburse</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {workspace.teachers.map((teacher) => {
              const payout = computeTeacherPayout(teacher);
              return (
                <tr key={teacher.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {teacher.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{teacher.subject}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {teacher.payoutModel}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {teacher.payoutModel === 'Fixed Salary' && `${currency}${teacher.baseSalary}/mo`}
                    {teacher.payoutModel === 'Per-Class Commission' &&
                      `${currency}${teacher.perClassRate}/class`}
                    {teacher.payoutModel === 'Hybrid' &&
                      `${currency}${teacher.baseSalary} + ${currency}${teacher.perClassRate}/class`}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        <strong>{teacher.classesTakenThisMonth}</strong> classes ·{' '}
                        <strong>{teacher.daysPresentThisMonth}</strong> days
                      </span>
                      <button
                        type="button"
                        onClick={() => onLogTeacherClass(teacher.id, 1, 1)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        Log Class
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {currency}
                    {payout.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                    {teacher.payoutStatus === 'Paid' ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Paid ({teacher.lastPaidDate})
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">Pending</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onToggleTeacherPaid(teacher.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        teacher.payoutStatus === 'Paid'
                          ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {teacher.payoutStatus === 'Paid' ? 'Mark Pending' : 'Approve & Pay'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
