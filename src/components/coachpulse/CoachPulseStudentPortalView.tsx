import { useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildMeritList,
  downloadStudyMaterialFile,
} from '../../services/coachpulseService';
import type {
  CoachPulseGateway,
  CoachPulseWorkspaceState,
  FeeInvoice,
  StudyMaterial,
} from '../../types/coachpulse';

interface CoachPulseStudentPortalViewProps {
  workspace: CoachPulseWorkspaceState;
  onSelectStudent: (studentId: string) => void;
  onOnlineFeePayment: (
    invoiceId: string,
    amount: number,
    gateway: CoachPulseGateway,
    reference: string,
  ) => void;
}

export function CoachPulseStudentPortalView({
  workspace,
  onSelectStudent,
  onOnlineFeePayment,
}: CoachPulseStudentPortalViewProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const currency = tenant.currencySymbol;

  const student =
    workspace.students.find((s) => s.id === workspace.selectedStudentId) ??
    workspace.students[0];
  const batch = workspace.batches.find((b) => b.id === student?.batchId);
  const instructor = workspace.teachers.find((t) => t.id === batch?.instructorId);

  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);
  const [checkoutInvoice, setCheckoutInvoice] = useState<FeeInvoice | null>(null);
  const [checkoutGateway, setCheckoutGateway] = useState<'bKash' | 'Nagad' | 'AirTM'>('bKash');
  const [paymentConfirmedMsg, setPaymentConfirmedMsg] = useState<string | null>(null);

  if (!student) return null;

  const studentAttendance = workspace.attendance
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const presentDays = studentAttendance.filter(
    (a) => a.status === 'Present' || a.status === 'Late',
  ).length;
  const attendancePct =
    studentAttendance.length > 0
      ? Math.round((presentDays / studentAttendance.length) * 100)
      : 100;

  const batchTests = workspace.modelTests.filter((t) => t.batchId === student.batchId);
  const studentInvoices = workspace.invoices.filter((i) => i.studentId === student.id);
  const studentMaterials = workspace.studyMaterials.filter(
    (m) => m.batchId === student.batchId,
  );

  const handleConfirmOnlinePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutInvoice) return;
    const due = Math.max(0, checkoutInvoice.totalAmount - checkoutInvoice.paidAmount);
    if (due <= 0) return;
    const ref = `${checkoutGateway.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
    onOnlineFeePayment(checkoutInvoice.id, due, checkoutGateway, ref);
    setPaymentConfirmedMsg(
      `Payment of ${currency}${due} confirmed via ${checkoutGateway} (Ref: ${ref}).`,
    );
    setCheckoutInvoice(null);
  };

  return (
    <div className="space-y-8">
      {/* Portal Student Selector Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
            Student &amp; Guardian Portal · {tenant.name}
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {student.name}{' '}
            <span className="font-mono tabular-nums text-base font-semibold text-slate-500 dark:text-slate-400">
              ({student.studentCode})
            </span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Batch: <strong className="text-slate-900 dark:text-slate-200">{batch?.name}</strong> ·
            Guardian: {student.guardianName} ({student.guardianPhone})
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <label
            htmlFor="portal-student-select"
            className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
          >
            Preview Student Account:
          </label>
          <select
            id="portal-student-select"
            value={student.id}
            onChange={(e) => {
              onSelectStudent(e.target.value);
              setPaymentConfirmedMsg(null);
            }}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
          >
            {workspace.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentCode} — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {paymentConfirmedMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{paymentConfirmedMsg}</span>
        </div>
      )}

      {/* Batch Routine + Attendance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Batch Routine &amp; Schedule
            </h3>
          </div>
          {batch && (
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Batch Track</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {batch.courseTrack}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Class Days</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {batch.scheduleDays}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Timing</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {batch.timeSlot}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Room / Branch</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {batch.room} · {batch.branch}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 dark:text-slate-400">Lead Instructor</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {instructor?.name ?? 'Faculty'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Attendance History
              </h3>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {attendancePct}% Present ({presentDays}/{studentAttendance.length} classes)
            </span>
          </div>

          {studentAttendance.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              No attendance sessions logged yet for this student.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[220px] overflow-y-auto">
              {studentAttendance.map((rec) => (
                <div
                  key={rec.id}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                    {rec.date}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {workspace.batches.find((b) => b.id === rec.batchId)?.name}
                  </span>
                  <span
                    className={`font-semibold ${
                      rec.status === 'Present'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : rec.status === 'Late'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Model Test Merit Position & Marks + Study Materials */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Model Test Merit Position &amp; Marks
            </h3>
          </div>

          {batchTests.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No model tests recorded yet for this batch.
            </p>
          ) : (
            <div className="space-y-3">
              {batchTests.map((test) => {
                const meritList = buildMeritList(test, workspace.students);
                const myRow = meritList.find((r) => r.student.id === student.id);
                return (
                  <div
                    key={test.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {test.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {test.subject} · {test.date}
                      </p>
                    </div>
                    {myRow ? (
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-base font-bold text-emerald-600 dark:text-emerald-400">
                          Rank #{myRow.rank} / {meritList.length}
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {myRow.marks}/{test.totalMarks} ({myRow.percentage}%)
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Pending</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Study Materials &amp; PDF Notes
            </h3>
          </div>

          <div className="space-y-3">
            {studentMaterials.map((mat) => (
              <div
                key={mat.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm text-slate-900 dark:text-white">
                    {mat.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {mat.subject} · {mat.uploadedBy} · {mat.fileSize}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewMaterial(mat)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadStudyMaterialFile(mat.title, mat.contentBody)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Online Fee Payment Status */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Online Tuition &amp; Fee Payment Status
          </h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Receipt #</th>
              <th className="py-3 px-4">Billing Period / Course</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4 text-right">Paid</th>
              <th className="py-3 px-4 text-right">Due</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Online Pay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {studentInvoices.map((inv) => {
              const due = Math.max(0, inv.totalAmount - inv.paidAmount);
              return (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                    {inv.receiptNo}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                    {inv.billingLabel}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {currency}
                    {inv.totalAmount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {currency}
                    {inv.paidAmount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                    {currency}
                    {due}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    {inv.status === 'Paid' ? (
                      <span className="text-emerald-600 dark:text-emerald-400">Paid</span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">{inv.status}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {due > 0 ? (
                      <button
                        type="button"
                        onClick={() => setCheckoutInvoice(inv)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
                      >
                        Pay {currency}
                        {due} Online
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Settled</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Study Material Preview Modal */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {previewMaterial.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {previewMaterial.summary}
            </p>
            <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-[300px] overflow-y-auto">
              {previewMaterial.contentBody}
            </pre>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadStudyMaterialFile(previewMaterial.title, previewMaterial.contentBody)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Download className="w-3.5 h-3.5" />
                Download Notes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulated Online Payment Modal (bKash / Nagad / AirTM) */}
      {checkoutInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmOnlinePay}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Online Fee Payment (Demo Checkout)
              </h3>
              <button
                type="button"
                onClick={() => setCheckoutInvoice(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p>
                Invoice: <strong className="font-mono">{checkoutInvoice.receiptNo}</strong>
              </p>
              <p>
                Amount Due:{' '}
                <strong className="font-mono tabular-nums text-base text-slate-900 dark:text-white">
                  {currency}
                  {Math.max(0, checkoutInvoice.totalAmount - checkoutInvoice.paidAmount)}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Select Payment Gateway
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['bKash', 'Nagad', 'AirTM'] as const).map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setCheckoutGateway(gw)}
                    className={`py-2.5 text-xs font-semibold rounded-lg border ${
                      checkoutGateway === gw
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {gw}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sandbox simulation: confirming marks the invoice as Paid in the academy ledger
              immediately without charging a live card or wallet.
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutInvoice(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Complete {checkoutGateway} Payment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
