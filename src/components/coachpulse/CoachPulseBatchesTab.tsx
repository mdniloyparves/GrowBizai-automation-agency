import { useState } from 'react';
import { CalendarClock, MapPin, Plus, UserCheck, Users } from 'lucide-react';
import type { CoachBatch, CoachPulseWorkspaceState } from '../../types/coachpulse';

interface CoachPulseBatchesTabProps {
  workspace: CoachPulseWorkspaceState;
  onAddBatch: (batch: Omit<CoachBatch, 'id'>) => void;
}

export function CoachPulseBatchesTab({
  workspace,
  onAddBatch,
}: CoachPulseBatchesTabProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const activeBranch = tenant.activeBranch;
  const currency = tenant.currencySymbol;

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [courseTrack, setCourseTrack] = useState('');
  const [branch, setBranch] = useState(tenant.branches[0] ?? 'Main Campus');
  const [instructorId, setInstructorId] = useState(workspace.teachers[0]?.id ?? '');
  const [scheduleDays, setScheduleDays] = useState('Sun · Tue · Thu');
  const [timeSlot, setTimeSlot] = useState('03:00 PM – 05:00 PM');
  const [room, setRoom] = useState('Room 102');
  const [capacity, setCapacity] = useState(30);
  const [feeType, setFeeType] = useState<'Monthly Tuition' | 'Course Fee'>('Monthly Tuition');
  const [defaultFee, setDefaultFee] = useState(75);

  const visibleBatches =
    activeBranch === 'All Branches'
      ? workspace.batches
      : workspace.batches.filter((b) => b.branch === activeBranch);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !courseTrack.trim()) return;
    onAddBatch({
      name: name.trim(),
      courseTrack: courseTrack.trim(),
      branch,
      instructorId: instructorId || workspace.teachers[0]?.id || '',
      scheduleDays: scheduleDays.trim() || 'Sun · Tue · Thu',
      timeSlot: timeSlot.trim() || '03:00 PM – 05:00 PM',
      room: room.trim() || 'Room 101',
      capacity: Math.max(1, Number(capacity) || 25),
      feeType,
      defaultFee: Math.max(0, Number(defaultFee) || 0),
      nextSessionLabel: `Next · ${timeSlot.split('–')[0]?.trim() || 'Scheduled'}`,
    });
    setName('');
    setCourseTrack('');
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Batch &amp; Course Management
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Configure coaching batches, assign instructors, set seat capacities, and manage class
            timings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          {showCreateForm ? 'Close Form' : 'Create New Batch'}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Batch Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., SSC Math - Evening"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Course Track
            </label>
            <input
              type="text"
              required
              value={courseTrack}
              onChange={(e) => setCourseTrack(e.target.value)}
              placeholder="e.g., SSC Board Final Prep"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Assigned Instructor
            </label>
            <select
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {workspace.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.subject})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Branch
            </label>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {tenant.branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Days &amp; Timing
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={scheduleDays}
                onChange={(e) => setScheduleDays(e.target.value)}
                placeholder="Sun · Tue · Thu"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                placeholder="03:00 PM – 05:00 PM"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Room
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Capacity
              </label>
              <input
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Fee ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={defaultFee}
                onChange={(e) => setDefaultFee(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="md:col-span-3 flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-600 dark:text-slate-400">Fee Structure:</span>
              <button
                type="button"
                onClick={() => setFeeType('Monthly Tuition')}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  feeType === 'Monthly Tuition'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Monthly Tuition
              </button>
              <button
                type="button"
                onClick={() => setFeeType('Course Fee')}
                className={`px-3 py-1.5 rounded-md font-medium ${
                  feeType === 'Course Fee'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Full Course Fee
              </button>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Save Batch
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {visibleBatches.map((batch) => {
          const instructor = workspace.teachers.find((t) => t.id === batch.instructorId);
          const enrolledCount = workspace.students.filter(
            (s) => s.batchId === batch.id && s.status === 'Active',
          ).length;
          const occupancyPct = Math.min(100, Math.round((enrolledCount / batch.capacity) * 100));

          return (
            <div
              key={batch.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span>{batch.courseTrack}</span>
                  <span>{batch.feeType}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {batch.name}
                </h3>

                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{instructor?.name ?? 'Instructor Pending'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {batch.scheduleDays} · {batch.timeSlot}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {batch.room} · {batch.branch}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5" />
                    Enrollment
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {enrolledCount} / {batch.capacity} ({occupancyPct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Standard Fee</span>
                  <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                    {currency}
                    {batch.defaultFee}
                    {batch.feeType === 'Monthly Tuition' ? '/mo' : ''}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
