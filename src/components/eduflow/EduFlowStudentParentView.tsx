import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import {
  calculateStudentGpa,
  formatEduMoney,
  scoreToLetter,
} from '../../services/eduflowService';
import type {
  ClassScheduleSlot,
  EduFlowStudent,
  SchoolTenant,
  TuitionInvoice,
} from '../../types/eduflow';

interface EduFlowStudentParentViewProps {
  tenant: SchoolTenant;
  students: EduFlowStudent[];
  schedule: ClassScheduleSlot[];
  tuitionInvoices: TuitionInvoice[];
  onPayTuitionInvoice: (invoiceId: string) => void;
}

export function EduFlowStudentParentView({
  tenant,
  students,
  schedule,
  tuitionInvoices,
  onPayTuitionInvoice,
}: EduFlowStudentParentViewProps) {
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? '');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [payModalInvoice, setPayModalInvoice] = useState<TuitionInvoice | null>(null);
  const [paymentDone, setPaymentDone] = useState(false);

  const student = students.find((s) => s.id === selectedStudentId) ?? students[0];
  const gpa = calculateStudentGpa(student.courses);
  const studentInvoices = tuitionInvoices.filter((inv) => inv.studentId === student.id);

  const handleConfirmCardPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalInvoice) return;
    onPayTuitionInvoice(payModalInvoice.id);
    setPaymentDone(true);
  };

  return (
    <div className="space-y-8">
      {/* Student / Parent Selector Banner */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Student &amp; Parent Portal · {tenant.name}
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {student.name} ({student.gradeLevel})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Parent / Guardian: {student.parentName} ({student.parentEmail})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={student.id}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.gradeLevel})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF Report Card</span>
          </button>
        </div>
      </div>

      {/* Grades & Schedule Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Academic Grades */}
        <section className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Term Grades &amp; Standing
            </h3>
            <span className="font-mono tabular-nums text-sm font-bold text-indigo-600 dark:text-indigo-400">
              Cumulative GPA: {gpa.toFixed(2)} / 4.00
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-5 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium">Instructor</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-5 font-medium text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {student.courses.map((c) => (
                  <tr key={c.courseCode}>
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {c.courseName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {c.courseCode} · {c.credits} credits
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{c.teacher}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {c.score}%
                    </td>
                    <td className="py-3.5 px-5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      {scoreToLetter(c.score)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Weekly Class Schedule */}
        <section className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Weekly Class Schedule
            </h3>
          </div>

          <div className="space-y-2.5">
            {schedule.map((slot) => (
              <div
                key={slot.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{slot.courseName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {slot.room} · {slot.instructor}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-medium text-indigo-600 dark:text-indigo-400">{slot.day}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{slot.time}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Online Tuition Payment Section */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Tuition Fee Invoices &amp; Online AirTM / bKash / Nagad Checkout
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automated email receipts are sent to {student.parentEmail} upon payment.
            </p>
          </div>
        </div>

        {studentInvoices.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            All tuition invoices for {student.name} are settled.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {studentInvoices.map((inv) => (
              <div
                key={inv.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {inv.monthLabel} · <span className="font-mono">{inv.id}</span>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Due {inv.dueDate}
                    {inv.receiptSentAt ? ' · Automated email receipt dispatched' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                    {formatEduMoney(inv.amount, inv.currency)}
                  </span>
                  {inv.status === 'Paid' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Paid</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPayModalInvoice(inv);
                        setPaymentDone(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay Tuition Online</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Printable PDF Report Card Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white text-slate-900 rounded-2xl p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-indigo-600">{tenant.name}</p>
                <h3 className="font-display text-2xl font-bold text-slate-900">
                  Official Academic Report Card
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Academic Year {tenant.academicYear} · Student: {student.name} ({student.gradeLevel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 print:hidden"
                aria-label="Close report card"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <table className="w-full text-left text-xs border border-slate-200">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Course</th>
                  <th className="py-2.5 px-4">Instructor</th>
                  <th className="py-2.5 px-4 text-right">Score</th>
                  <th className="py-2.5 px-4 text-right">Letter</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {student.courses.map((c) => (
                  <tr key={c.courseCode}>
                    <td className="py-2.5 px-4 font-semibold">{c.courseName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{c.teacher}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{c.score}%</td>
                    <td className="py-2.5 px-4 text-right font-semibold">{scoreToLetter(c.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between pt-2">
              <p className="text-sm font-bold text-slate-900 font-mono">
                Cumulative GPA: {gpa.toFixed(2)} / 4.00
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white print:hidden"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Online AirTM / bKash / Nagad Tuition Checkout Modal */}
      {payModalInvoice && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {tenant.gateway} Secure Tuition Checkout
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {paymentDone ? 'Tuition Paid & Receipt Sent' : payModalInvoice.monthLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayModalInvoice(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {paymentDone ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Payment of {formatEduMoney(payModalInvoice.amount, payModalInvoice.currency)}{' '}
                    confirmed. Receipt emailed to {student.parentEmail}.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalInvoice(null)}
                  className="w-full py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmCardPayment} className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Total Tuition Due</span>
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {formatEduMoney(payModalInvoice.amount, payModalInvoice.currency)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  Simulated {tenant.gateway} authorization (no live wallet charged in preview).
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPayModalInvoice(null)}
                    className="flex-1 py-2.5 rounded-lg font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Pay Now ({tenant.gateway})
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
