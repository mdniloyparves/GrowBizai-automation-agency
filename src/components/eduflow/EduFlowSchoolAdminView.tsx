import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Mail,
  Plus,
  Receipt,
  Save,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  calculateStudentGpa,
  exportCsvRows,
  formatEduMoney,
} from '../../services/eduflowService';
import type {
  CurrencyCode,
  EduFlowStaff,
  EduFlowStudent,
  SchoolTenant,
  TuitionInvoice,
} from '../../types/eduflow';

interface EduFlowSchoolAdminViewProps {
  tenant: SchoolTenant;
  agencyBrandName: string;
  students: EduFlowStudent[];
  staff: EduFlowStaff[];
  tuitionInvoices: TuitionInvoice[];
  onSaveTenantSettings: (updated: SchoolTenant, nextAgencyBrand: string) => void;
  onAddStaff: (member: EduFlowStaff) => void;
  onGenerateMonthlyTuition: (monthLabel: string, baseAmountUsd: number) => void;
  onSendReceipt: (invoiceId: string) => void;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'];
const TIMEZONES = [
  'America/New_York',
  'Europe/London',
  'Europe/Helsinki',
  'America/Toronto',
  'Asia/Singapore',
  'Australia/Sydney',
];

export function EduFlowSchoolAdminView({
  tenant,
  agencyBrandName,
  students,
  staff,
  tuitionInvoices,
  onSaveTenantSettings,
  onAddStaff,
  onGenerateMonthlyTuition,
  onSendReceipt,
}: EduFlowSchoolAdminViewProps) {
  const [schoolName, setSchoolName] = useState(tenant.name);
  const [currency, setCurrency] = useState<CurrencyCode>(tenant.currency);
  const [timezone, setTimezone] = useState(tenant.timezone);
  const [academicYear, setAcademicYear] = useState(tenant.academicYear);
  const [customDomain, setCustomDomain] = useState(tenant.customDomain);
  const [brandDraft, setBrandDraft] = useState(agencyBrandName);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');

  const [tuitionMonth, setTuitionMonth] = useState('January 2027 Tuition');
  const [tuitionAmountUsd, setTuitionAmountUsd] = useState(1450);
  const [batchNotice, setBatchNotice] = useState('');

  const tenantStudents = students.filter((s) => s.tenantId === tenant.id);
  const rosterForMetrics = tenantStudents.length > 0 ? tenantStudents : students;
  const presentToday = rosterForMetrics.filter((s) => s.attendanceToday === 'Present').length;
  const attendancePct =
    rosterForMetrics.length > 0
      ? Math.round((presentToday / rosterForMetrics.length) * 100)
      : 0;

  const tenantInvoices = tuitionInvoices.filter((inv) => inv.tenantId === tenant.id);
  const visibleInvoices = tenantInvoices.length > 0 ? tenantInvoices : tuitionInvoices;
  const collectedTotal = visibleInvoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.amount, 0);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTenantSettings(
      {
        ...tenant,
        name: schoolName.trim() || tenant.name,
        currency,
        timezone,
        academicYear: academicYear.trim() || tenant.academicYear,
        customDomain: customDomain.trim() || tenant.customDomain,
      },
      brandDraft.trim() || 'EduFlow',
    );
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim()) return;
    onAddStaff({
      id: `stf-${Date.now()}`,
      tenantId: tenant.id,
      name: newStaffName.trim(),
      role: newStaffRole.trim() || 'Faculty Instructor',
      department: 'Academic Faculty',
      email: newStaffEmail.trim(),
      status: 'Active',
    });
    setNewStaffName('');
    setNewStaffRole('');
    setNewStaffEmail('');
  };

  const handleExportStudentsCsv = () => {
    exportCsvRows(
      `${tenant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-students.csv`,
      ['Student ID', 'Name', 'Grade Level', 'Email', 'Parent Email', 'Attendance Today', 'GPA'],
      rosterForMetrics.map((s) => [
        s.id,
        s.name,
        s.gradeLevel,
        s.email,
        s.parentEmail,
        s.attendanceToday,
        calculateStudentGpa(s.courses).toFixed(2),
      ]),
    );
  };

  const handleExportInvoicesCsv = () => {
    exportCsvRows(
      `${tenant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-tuition-invoices.csv`,
      ['Invoice ID', 'Student', 'Parent Email', 'Billing Period', 'Amount', 'Currency', 'Status'],
      visibleInvoices.map((inv) => [
        inv.id,
        inv.studentName,
        inv.parentEmail,
        inv.monthLabel,
        inv.amount.toFixed(2),
        inv.currency,
        inv.status,
      ]),
    );
  };

  return (
    <div className="space-y-8">
      {/* Analytics KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Enrolled Students</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {tenant.enrolledCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {rosterForMetrics.length} active demo profiles loaded
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Attendance Rate</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {attendancePct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {presentToday} of {rosterForMetrics.length} marked present
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tuition Collected</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {formatEduMoney(collectedTotal, tenant.currency)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Currency: {tenant.currency}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Faculty &amp; Staff</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {staff.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Academic Year {tenant.academicYear}
          </p>
        </div>
      </div>

      {/* Institution Setup & GDPR Data Export */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                Institution Configuration
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Localization, Currency &amp; White-Label Brand
              </h2>
            </div>
            <button
              type="button"
              onClick={handleExportStudentsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Roster (CSV)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Institution Name
              </span>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Platform Agency Brand
              </span>
              <input
                type="text"
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Tuition &amp; Billing Currency
              </span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Institution Timezone
              </span>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Academic Year
              </span>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Custom White-Label Domain
              </span>
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {savedNotice ? 'Institution settings saved.' : ''}
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Settings</span>
            </button>
          </div>
        </form>

        {/* Staff Directory & Add Staff */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Staff &amp; Faculty Directory
              </h2>
            </div>
          </div>

          <form onSubmit={handleCreateStaff} className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Faculty full name"
              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value)}
                placeholder="Role (e.g., Physics Lead)"
                className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="email"
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="Work email"
                className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Staff Member</span>
            </button>
          </form>

          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {staff.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">{m.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {m.role} · {m.email}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Automated Recurring Tuition Billing */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Automated Tuition Billing
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Recurring Monthly Student Tuition Invoices ({tenant.currency})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={tuitionMonth}
              onChange={(e) => setTuitionMonth(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min={50}
              value={tuitionAmountUsd}
              onChange={(e) => setTuitionAmountUsd(Number(e.target.value) || 0)}
              className="w-24 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                onGenerateMonthlyTuition(tuitionMonth, tuitionAmountUsd);
                setBatchNotice(`Generated recurring invoices for ${tuitionMonth}`);
                window.setTimeout(() => setBatchNotice(''), 2500);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Generate Monthly Batch</span>
            </button>
            <button
              type="button"
              onClick={handleExportInvoicesCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {batchNotice && (
          <div className="px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{batchNotice}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-5 font-medium">Invoice</th>
                <th className="py-3 px-4 font-medium">Student &amp; Parent</th>
                <th className="py-3 px-4 font-medium">Billing Period</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleInvoices.slice(0, 8).map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5 font-mono text-slate-900 dark:text-white">
                    {inv.id}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{inv.studentName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{inv.parentEmail}</p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{inv.monthLabel}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {formatEduMoney(inv.amount, inv.currency)}
                  </td>
                  <td className="py-3.5 px-4 font-semibold">
                    <span
                      className={
                        inv.status === 'Paid'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : inv.status === 'Overdue'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => onSendReceipt(inv.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium whitespace-nowrap"
                    >
                      {inv.receiptSentAt ? (
                        <>
                          <Receipt className="w-3 h-3 text-emerald-500" />
                          <span>Receipt Sent</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-3 h-3" />
                          <span>Send Receipt</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
