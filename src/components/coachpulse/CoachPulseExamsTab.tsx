import { useState } from 'react';
import { Award, Check, Download, Plus, Send } from 'lucide-react';
import { buildMeritList, exportCoachPulseCsv } from '../../services/coachpulseService';
import type {
  CoachPulseAlertChannel,
  CoachPulseWorkspaceState,
  ModelTest,
} from '../../types/coachpulse';

interface CoachPulseExamsTabProps {
  workspace: CoachPulseWorkspaceState;
  onCreateTest: (test: Omit<ModelTest, 'id' | 'resultsPublished' | 'marksByStudentId'>) => void;
  onUpdateMark: (testId: string, studentId: string, marks: number) => void;
  onSendResultNotifications: (testId: string, channel: CoachPulseAlertChannel) => void;
}

export function CoachPulseExamsTab({
  workspace,
  onCreateTest,
  onUpdateMark,
  onSendResultNotifications,
}: CoachPulseExamsTabProps) {
  const [selectedTestId, setSelectedTestId] = useState(workspace.modelTests[0]?.id ?? '');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [batchId, setBatchId] = useState(workspace.batches[0]?.id ?? '');
  const [date, setDate] = useState('2026-12-07');
  const [totalMarks, setTotalMarks] = useState(100);
  const [passMarks, setPassMarks] = useState(40);
  const [notifyChannel, setNotifyChannel] = useState<CoachPulseAlertChannel>('SMS');
  const [notifyMessage, setNotifyMessage] = useState<string | null>(null);

  const activeTest =
    workspace.modelTests.find((t) => t.id === selectedTestId) ?? workspace.modelTests[0];

  const meritRows = activeTest ? buildMeritList(activeTest, workspace.students) : [];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) return;
    onCreateTest({
      title: title.trim(),
      subject: subject.trim(),
      batchId: batchId || workspace.batches[0]?.id || '',
      date,
      totalMarks: Math.max(1, Number(totalMarks) || 100),
      passMarks: Math.max(0, Number(passMarks) || 40),
    });
    setTitle('');
    setSubject('');
    setShowCreateForm(false);
  };

  const handleExportMeritCsv = () => {
    if (!activeTest) return;
    exportCoachPulseCsv(
      `merit-list-${activeTest.id}.csv`,
      ['Rank', 'Student ID', 'Student Name', 'Marks', 'Total Marks', 'Percentage', 'Status'],
      meritRows.map((row) => [
        row.rank,
        row.student.studentCode,
        row.student.name,
        row.marks,
        activeTest.totalMarks,
        `${row.percentage}%`,
        row.passed ? 'Passed' : 'Needs Review',
      ]),
    );
  };

  const handlePublishResults = () => {
    if (!activeTest) return;
    onSendResultNotifications(activeTest.id, notifyChannel);
    setNotifyMessage(
      `Published merit ranking & dispatched ${notifyChannel} result notifications to ${meritRows.length} parents.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Model Test &amp; Merit Tracker
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Create weekly or monthly model tests, enter marks inline, generate ranked merit lists,
            and send results to guardians.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          {showCreateForm ? 'Close Form' : 'New Model Test'}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Model Test Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Weekly Model Test 09 — Electrostatics"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Physics 2nd Paper"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Batch
            </label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {workspace.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 md:col-span-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Exam Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Total Marks
              </label>
              <input
                type="number"
                min={1}
                value={totalMarks}
                onChange={(e) => setTotalMarks(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Pass Marks
              </label>
              <input
                type="number"
                min={0}
                value={passMarks}
                onChange={(e) => setPassMarks(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="md:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Create Model Test
            </button>
          </div>
        </form>
      )}

      {/* Test Selector & Actions */}
      {activeTest && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeTest.id}
              onChange={(e) => {
                setSelectedTestId(e.target.value);
                setNotifyMessage(null);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white max-w-md"
            >
              {workspace.modelTests.map((t) => {
                const batchName = workspace.batches.find((b) => b.id === t.batchId)?.name;
                return (
                  <option key={t.id} value={t.id}>
                    {t.title} ({batchName})
                  </option>
                );
              })}
            </select>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {activeTest.subject} · {activeTest.date} · Total{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {activeTest.totalMarks}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={notifyChannel}
              onChange={(e) => setNotifyChannel(e.target.value as CoachPulseAlertChannel)}
              className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              aria-label="Notification channel"
            >
              <option value="SMS">SMS</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
            </select>
            <button
              type="button"
              onClick={handlePublishResults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Send Results to Parents
            </button>
            <button
              type="button"
              onClick={handleExportMeritCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Merit CSV
            </button>
          </div>
        </div>
      )}

      {notifyMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notifyMessage}</span>
        </div>
      )}

      {/* Merit List & Inline Marks Entry Table */}
      {activeTest && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Merit Rank</th>
                <th className="py-3.5 px-4">Student ID</th>
                <th className="py-3.5 px-4">Student Name</th>
                <th className="py-3.5 px-4">Enter Marks (/{activeTest.totalMarks})</th>
                <th className="py-3.5 px-4 text-right">Score %</th>
                <th className="py-3.5 px-4 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {meritRows.map((row) => (
                <tr key={row.student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {row.rank === 1 && (
                        <Award className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      #{row.rank}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {row.student.studentCode}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {row.student.name}
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min={0}
                      max={activeTest.totalMarks}
                      value={row.marks}
                      onChange={(e) =>
                        onUpdateMark(
                          activeTest.id,
                          row.student.id,
                          Math.min(activeTest.totalMarks, Math.max(0, Number(e.target.value) || 0)),
                        )
                      }
                      className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      aria-label={`Marks for ${row.student.name}`}
                    />
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {row.percentage}%
                  </td>
                  <td className="py-3 px-4 text-right text-xs font-semibold whitespace-nowrap">
                    {row.passed ? (
                      <span className="text-emerald-600 dark:text-emerald-400">Passed</span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400">Needs Review</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
