import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import {
  computeNetPay,
  exportErpCsv,
  formatMoney,
  printErpSheet,
  scopeByTenant,
} from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpEmployeePayroll,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpHrPayrollTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onAddEmployee: (
    emp: Omit<ErpEmployeePayroll, 'id' | 'tenant_id' | 'employeeCode' | 'payStatus'>,
  ) => void;
  onTogglePaid: (employeeId: string) => void;
  onPayAllScheduled: () => void;
}

const SALARY_MONTHS = ['December 2026', 'November 2026', 'October 2026'];

export function ErpHrPayrollTab({
  state,
  tenant,
  onAddEmployee,
  onTogglePaid,
  onPayAllScheduled,
}: ErpHrPayrollTabProps) {
  const sym = tenant.currencySymbol;
  const employees = scopeByTenant(state.payroll, tenant.tenant_id);
  const canManagePayroll = state.role === 'Super Admin' || state.role === 'Company Admin';

  const [showAddForm, setShowAddForm] = useState(false);
  const [salarySheetOpen, setSalarySheetOpen] = useState(false);
  const [salaryMonth, setSalaryMonth] = useState(SALARY_MONTHS[0]);

  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [jobTitle, setJobTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState(4000);
  const [bonus, setBonus] = useState(0);
  const [deductions, setDeductions] = useState(450);

  const totalBase = employees.reduce((sum, emp) => sum + emp.baseSalary, 0);
  const totalBonus = employees.reduce((sum, emp) => sum + emp.bonus, 0);
  const totalDeductions = employees.reduce((sum, emp) => sum + emp.deductions, 0);
  const totalNetPayroll = employees.reduce((sum, emp) => sum + computeNetPay(emp), 0);
  const scheduledEmployees = employees.filter((e) => e.payStatus === 'Scheduled');
  const scheduledPayroll = scheduledEmployees.reduce((sum, e) => sum + computeNetPay(e), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !jobTitle.trim() || !canManagePayroll) return;
    onAddEmployee({
      name: name.trim(),
      department: department.trim() || 'Operations',
      jobTitle: jobTitle.trim(),
      baseSalary: Math.max(0, Number(baseSalary) || 0),
      bonus: Math.max(0, Number(bonus) || 0),
      deductions: Math.max(0, Number(deductions) || 0),
    });
    setName('');
    setJobTitle('');
    setShowAddForm(false);
  };

  const handleExport = () => {
    exportErpCsv(
      `${tenant.tenant_id}-salary-sheet-${salaryMonth.toLowerCase().replace(/\s+/g, '-')}.csv`,
      [
        'Month',
        'Emp ID',
        'Employee Name',
        'Department',
        'Title',
        'Base Salary',
        'Bonus',
        'Deductions',
        'Net Pay',
        'Status',
      ],
      employees.map((e) => [
        salaryMonth,
        e.employeeCode,
        e.name,
        e.department,
        e.jobTitle,
        e.baseSalary,
        e.bonus,
        e.deductions,
        computeNetPay(e),
        e.payStatus,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            HR &amp; Payroll
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Employee directory and one-click monthly salary sheet isolated to {tenant.name}.
          </p>
        </div>

        {canManagePayroll && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSalarySheetOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Monthly Salary Sheet
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Close Form' : 'Add Employee'}
            </button>
          </div>
        )}
      </div>

      {!canManagePayroll && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Staff view active: you can view the company employee directory, while salary sheets and
            payroll runs require Company Admin permissions.
          </span>
        </div>
      )}

      {canManagePayroll && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Employees</p>
            <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {employees.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Net Payroll</p>
            <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {formatMoney(sym, totalNetPayroll)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled Disbursements</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
                {formatMoney(sym, scheduledPayroll)}
              </p>
            </div>
            {scheduledEmployees.length > 0 && (
              <button
                type="button"
                onClick={onPayAllScheduled}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
              >
                Pay All ({scheduledEmployees.length})
              </button>
            )}
          </div>
        </div>
      )}

      {showAddForm && canManagePayroll && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Employee Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Clara Lindqvist"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Department
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Job Title *
            </label>
            <input
              type="text"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Supply Chain Analyst"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Base Salary ({sym})
            </label>
            <input
              type="number"
              min={0}
              value={baseSalary}
              onChange={(e) => setBaseSalary(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Bonus ({sym})
            </label>
            <input
              type="number"
              min={0}
              value={bonus}
              onChange={(e) => setBonus(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tax &amp; Deductions ({sym})
            </label>
            <input
              type="number"
              min={0}
              value={deductions}
              onChange={(e) => setDeductions(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Add to Employee List
            </button>
          </div>
        </form>
      )}

      {/* Employee / Payroll Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {employees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No employees registered yet for {tenant.name}.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Emp ID</th>
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">Department &amp; Title</th>
                {canManagePayroll && (
                  <>
                    <th className="py-3.5 px-4 text-right">Base</th>
                    <th className="py-3.5 px-4 text-right">Bonus</th>
                    <th className="py-3.5 px-4 text-right">Deductions</th>
                    <th className="py-3.5 px-4 text-right">Net Pay</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {employees.map((emp) => {
                const netPay = computeNetPay(emp);
                return (
                  <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {emp.employeeCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {emp.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {emp.department}
                      </span>{' '}
                      · {emp.jobTitle}
                    </td>
                    {canManagePayroll && (
                      <>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatMoney(sym, emp.baseSalary)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          +{formatMoney(sym, emp.bonus)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          -{formatMoney(sym, emp.deductions)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatMoney(sym, netPay)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              emp.payStatus === 'Paid'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {emp.payStatus === 'Paid' ? `Paid (${emp.lastPaidDate})` : 'Scheduled'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onTogglePaid(emp.id)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                              emp.payStatus === 'Paid'
                                ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {emp.payStatus === 'Paid' ? 'Mark Scheduled' : 'Run Pay'}
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* One-Click Monthly Salary Sheet Modal */}
      {salarySheetOpen && canManagePayroll && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="erp-print-sheet w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="erp-no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Monthly Salary Sheet — {tenant.name}
                </h3>
                <select
                  value={salaryMonth}
                  onChange={(e) => setSalaryMonth(e.target.value)}
                  aria-label="Select salary sheet month"
                  className="px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {SALARY_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setSalarySheetOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white text-slate-900 p-5 space-y-4 text-xs">
              <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                <div>
                  <p className="font-display font-bold text-base">{tenant.name}</p>
                  <p className="text-slate-500">
                    Tenant ID: {tenant.tenant_id} · Tax ID: {tenant.taxId}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold">SALARY REGISTER</p>
                  <p className="text-slate-500">Pay Period: {salaryMonth}</p>
                  <p className="text-slate-500">Employees: {employees.length}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Emp ID</th>
                      <th className="py-2">Name &amp; Role</th>
                      <th className="py-2 text-right">Base</th>
                      <th className="py-2 text-right">Bonus</th>
                      <th className="py-2 text-right">Deductions</th>
                      <th className="py-2 text-right">Net Payable</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr key={emp.id} className="border-b border-slate-100">
                        <td className="py-2 font-mono">{emp.employeeCode}</td>
                        <td className="py-2">
                          <p className="font-semibold">{emp.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {emp.department} · {emp.jobTitle}
                          </p>
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {formatMoney(sym, emp.baseSalary)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-emerald-700">
                          +{formatMoney(sym, emp.bonus)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums text-rose-700">
                          -{formatMoney(sym, emp.deductions)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-bold">
                          {formatMoney(sym, computeNetPay(emp))}
                        </td>
                        <td className="py-2 text-right font-semibold">
                          {emp.payStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 font-bold bg-slate-50">
                      <td className="py-2.5" colSpan={2}>
                        Company Monthly Totals ({salaryMonth})
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(sym, totalBase)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700">
                        +{formatMoney(sym, totalBonus)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-rose-700">
                        -{formatMoney(sym, totalDeductions)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(sym, totalNetPayroll)}
                      </td>
                      <td className="py-2.5 text-right">
                        {scheduledEmployees.length === 0 ? 'All Paid' : `${scheduledEmployees.length} Due`}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="erp-no-print flex flex-wrap items-center justify-between gap-3">
              <div>
                {scheduledEmployees.length > 0 && (
                  <button
                    type="button"
                    onClick={onPayAllScheduled}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Pay All Scheduled ({formatMoney(sym, scheduledPayroll)})
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={() => printErpSheet()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
