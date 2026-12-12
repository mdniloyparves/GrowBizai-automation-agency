import { useState } from 'react';
import { CreditCard, IdCard, Plus, Printer, Search, X } from 'lucide-react';
import { generateNextStudentCode } from '../../services/coachpulseService';
import type { CoachPulseWorkspaceState, CoachStudent } from '../../types/coachpulse';

interface CoachPulseStudentsTabProps {
  workspace: CoachPulseWorkspaceState;
  onAdmitStudent: (student: Omit<CoachStudent, 'id' | 'studentCode' | 'admissionDate' | 'status'>) => void;
}

export function CoachPulseStudentsTab({
  workspace,
  onAdmitStudent,
}: CoachPulseStudentsTabProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const currency = tenant.currencySymbol;

  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [showAdmissionForm, setShowAdmissionForm] = useState(false);

  const [name, setName] = useState('');
  const [batchId, setBatchId] = useState(workspace.batches[0]?.id ?? '');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [monthlyFee, setMonthlyFee] = useState<number>(
    workspace.batches[0]?.defaultFee ?? 65,
  );

  const [idCardStudent, setIdCardStudent] = useState<CoachStudent | null>(null);

  const nextPreviewCode = generateNextStudentCode(workspace.students);

  const handleBatchSelectChange = (newBatchId: string) => {
    setBatchId(newBatchId);
    const chosen = workspace.batches.find((b) => b.id === newBatchId);
    if (chosen) {
      setMonthlyFee(chosen.defaultFee);
    }
  };

  const handleAdmitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !guardianName.trim() || !guardianPhone.trim()) return;
    onAdmitStudent({
      name: name.trim(),
      batchId: batchId || workspace.batches[0]?.id || '',
      guardianName: guardianName.trim(),
      guardianPhone: guardianPhone.trim(),
      guardianEmail: guardianEmail.trim() || 'guardian@example.com',
      monthlyFee: Math.max(0, Number(monthlyFee) || 0),
    });
    setName('');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianEmail('');
    setShowAdmissionForm(false);
  };

  const filteredStudents = workspace.students.filter((stu) => {
    const matchesBatch = batchFilter === 'ALL' || stu.batchId === batchFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      stu.name.toLowerCase().includes(q) ||
      stu.studentCode.toLowerCase().includes(q) ||
      stu.guardianName.toLowerCase().includes(q) ||
      stu.guardianPhone.toLowerCase().includes(q);
    return matchesBatch && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Student Admission &amp; Profiles
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Quick student admission with auto-generated IDs, batch enrollment, guardian contacts,
            and printable student ID cards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdmissionForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          {showAdmissionForm ? 'Cancel Admission' : 'Quick Student Admission'}
        </button>
      </div>

      {showAdmissionForm && (
        <form
          onSubmit={handleAdmitSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              New Student Admission Form
            </h3>
            <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Auto Student ID: {nextPreviewCode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Student Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Tasnimul Hasan"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Enroll Batch
              </label>
              <select
                value={batchId}
                onChange={(e) => handleBatchSelectChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {workspace.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({currency}
                    {b.defaultFee})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Agreed Tuition / Course Fee ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Guardian Name
              </label>
              <input
                type="text"
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="e.g., Shafiqul Hasan"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Guardian Phone (SMS / WhatsApp)
              </label>
              <input
                type="tel"
                required
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="+880 1711-000000"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Guardian Email
              </label>
              <input
                type="email"
                value={guardianEmail}
                onChange={(e) => setGuardianEmail(e.target.value)}
                placeholder="parent@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Admit Student &amp; Generate Opening Invoice
            </button>
          </div>
        </form>
      )}

      {/* Search & Batch Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name, ID, or guardian phone..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setBatchFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              batchFilter === 'ALL'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Batches
          </button>
          {workspace.batches.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBatchFilter(b.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                batchFilter === b.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Student ID</th>
              <th className="py-3.5 px-4">Student Name</th>
              <th className="py-3.5 px-4">Batch</th>
              <th className="py-3.5 px-4">Guardian &amp; Contact</th>
              <th className="py-3.5 px-4 text-right">Fee</th>
              <th className="py-3.5 px-4 text-right">ID Card</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {filteredStudents.map((stu) => {
              const batch = workspace.batches.find((b) => b.id === stu.batchId);
              return (
                <tr
                  key={stu.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {stu.studentCode}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {stu.name}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {batch?.name ?? 'Unassigned'}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {stu.guardianName}
                    </span>{' '}
                    · {stu.guardianPhone}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {currency}
                    {stu.monthlyFee}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setIdCardStudent(stu)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <IdCard className="w-3.5 h-3.5" />
                      ID Card
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Printable Student ID Card Modal */}
      {idCardStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Printable Student ID Card
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIdCardStudent(null)}
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
                aria-label="Close ID card modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ID Card Visual Surface */}
            <div className="rounded-xl border-2 border-slate-900 dark:border-emerald-500/60 overflow-hidden bg-white text-slate-900">
              <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                <div>
                  <p className="font-display font-bold text-sm">{tenant.name}</p>
                  <p className="text-[11px] text-slate-300">{tenant.tagline}</p>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-emerald-400">
                  2026–2027
                </span>
              </div>

              <div className="p-5 flex items-start gap-4">
                <div className="w-16 h-20 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-center font-display text-xl font-bold text-slate-700 shrink-0">
                  {idCardStudent.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="space-y-1 text-xs min-w-0">
                  <p className="font-display text-base font-bold text-slate-900 truncate">
                    {idCardStudent.name}
                  </p>
                  <p className="font-mono tabular-nums font-semibold text-emerald-700">
                    ID: {idCardStudent.studentCode}
                  </p>
                  <p className="text-slate-600">
                    Batch:{' '}
                    <span className="font-semibold text-slate-900">
                      {workspace.batches.find((b) => b.id === idCardStudent.batchId)?.name}
                    </span>
                  </p>
                  <p className="text-slate-600">
                    Guardian: {idCardStudent.guardianName} ({idCardStudent.guardianPhone})
                  </p>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span>Admitted: {idCardStudent.admissionDate}</span>
                <span>Authorized Campus Pass</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIdCardStudent(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Printer className="w-3.5 h-3.5" />
                Print ID Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
