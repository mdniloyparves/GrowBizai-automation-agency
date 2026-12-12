import { useState } from 'react';
import { Check, CheckCheck, Mail, MessageSquare, Send } from 'lucide-react';
import { TODAY_ISO } from '../../data/coachpulseDefaults';
import type {
  AttendanceStatus,
  CoachPulseAlertChannel,
  CoachPulseWorkspaceState,
} from '../../types/coachpulse';

interface CoachPulseAttendanceTabProps {
  workspace: CoachPulseWorkspaceState;
  onMarkAttendance: (
    date: string,
    batchId: string,
    studentId: string,
    status: AttendanceStatus,
  ) => void;
  onMarkBatchAllPresent: (date: string, batchId: string) => void;
  onSendAbsentAlert: (
    date: string,
    batchId: string,
    studentIds: string[],
    channel: CoachPulseAlertChannel,
  ) => void;
}

export function CoachPulseAttendanceTab({
  workspace,
  onMarkAttendance,
  onMarkBatchAllPresent,
  onSendAbsentAlert,
}: CoachPulseAttendanceTabProps) {
  const [selectedBatchId, setSelectedBatchId] = useState(workspace.batches[0]?.id ?? '');
  const [selectedDate, setSelectedDate] = useState(TODAY_ISO);
  const [alertChannel, setAlertChannel] = useState<CoachPulseAlertChannel>('WhatsApp');
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  const batchStudents = workspace.students.filter(
    (s) => s.batchId === selectedBatchId && s.status === 'Active',
  );

  const getRecord = (studentId: string) =>
    workspace.attendance.find(
      (r) =>
        r.date === selectedDate && r.batchId === selectedBatchId && r.studentId === studentId,
    );

  const absentStudents = batchStudents.filter(
    (stu) => getRecord(stu.id)?.status === 'Absent',
  );

  const presentCount = batchStudents.filter((stu) => {
    const st = getRecord(stu.id)?.status;
    return st === 'Present' || st === 'Late';
  }).length;

  const handleBulkAbsentAlert = () => {
    if (absentStudents.length === 0) return;
    onSendAbsentAlert(
      selectedDate,
      selectedBatchId,
      absentStudents.map((s) => s.id),
      alertChannel,
    );
    setDispatchFeedback(
      `Dispatched ${absentStudents.length} ${alertChannel} absent alert(s) to guardians.`,
    );
  };

  const handleSingleAbsentAlert = (studentId: string, studentName: string) => {
    onSendAbsentAlert(selectedDate, selectedBatchId, [studentId], alertChannel);
    setDispatchFeedback(`Sent ${alertChannel} absent alert for ${studentName}'s guardian.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Smart Attendance &amp; Absentee Alerts
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Mark batch attendance fast and notify absent students&apos; guardians via SMS, WhatsApp,
            or Email in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onMarkBatchAllPresent(selectedDate, selectedBatchId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Mark All Present
          </button>
          <button
            type="button"
            disabled={absentStudents.length === 0}
            onClick={handleBulkAbsentAlert}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            Send Absent Alert ({absentStudents.length}) via {alertChannel}
          </button>
        </div>
      </div>

      {/* Controls Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Batch
            </label>
            <select
              value={selectedBatchId}
              onChange={(e) => {
                setSelectedBatchId(e.target.value);
                setDispatchFeedback(null);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {workspace.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Class Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setDispatchFeedback(null);
              }}
              className="px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Alert Channel
            </label>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(['WhatsApp', 'SMS', 'Email'] as CoachPulseAlertChannel[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setAlertChannel(ch)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap ${
                    alertChannel === ch
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-slate-600 dark:text-slate-400">
            Present/Late:{' '}
            <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {presentCount}/{batchStudents.length}
            </strong>
          </span>
          <span className="text-slate-600 dark:text-slate-400">
            Absent:{' '}
            <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
              {absentStudents.length}
            </strong>
          </span>
        </div>
      </div>

      {dispatchFeedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{dispatchFeedback}</span>
        </div>
      )}

      {/* Attendance Marking Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Student ID</th>
              <th className="py-3.5 px-4">Student</th>
              <th className="py-3.5 px-4">Guardian Contact</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Guardian Alert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {batchStudents.map((stu) => {
              const rec = getRecord(stu.id);
              const currentStatus = rec?.status;
              return (
                <tr key={stu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {stu.studentCode}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {stu.name}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                    {stu.guardianName} · {stu.guardianPhone}
                  </td>
                  <td className="py-3 px-4">
                    <div className="inline-flex items-center gap-1.5">
                      {(['Present', 'Absent', 'Late'] as AttendanceStatus[]).map((statusOption) => {
                        const active = currentStatus === statusOption;
                        let activeCls =
                          'bg-emerald-600 text-white border-emerald-600';
                        if (statusOption === 'Absent') {
                          activeCls = 'bg-rose-600 text-white border-rose-600';
                        } else if (statusOption === 'Late') {
                          activeCls = 'bg-amber-600 text-white border-amber-600';
                        }
                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() =>
                              onMarkAttendance(selectedDate, selectedBatchId, stu.id, statusOption)
                            }
                            className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                              active
                                ? activeCls
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {statusOption}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {currentStatus === 'Absent' ? (
                      rec?.alertSent ? (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Sent ({rec.alertChannel})
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSingleAbsentAlert(stu.id, stu.name)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                        >
                          {alertChannel === 'Email' ? (
                            <Mail className="w-3.5 h-3.5" />
                          ) : (
                            <MessageSquare className="w-3.5 h-3.5" />
                          )}
                          Notify Guardian
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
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
