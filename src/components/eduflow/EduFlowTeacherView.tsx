import { useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  FilePlus2,
  GraduationCap,
} from 'lucide-react';
import {
  calculateStudentGpa,
  exportCsvRows,
  scoreToLetter,
} from '../../services/eduflowService';
import type {
  AttendanceMark,
  EduFlowAssignment,
  EduFlowStudent,
} from '../../types/eduflow';

interface EduFlowTeacherViewProps {
  tenantId: string;
  students: EduFlowStudent[];
  assignments: EduFlowAssignment[];
  onSetAttendance: (studentId: string, mark: AttendanceMark) => void;
  onMarkAllPresent: () => void;
  onUpdateCourseScore: (studentId: string, courseCode: string, score: number) => void;
  onAddAssignment: (assignment: EduFlowAssignment) => void;
}

export function EduFlowTeacherView({
  tenantId,
  students,
  assignments,
  onSetAttendance,
  onMarkAllPresent,
  onUpdateCourseScore,
  onAddAssignment,
}: EduFlowTeacherViewProps) {
  const [subTab, setSubTab] = useState<'attendance' | 'gradebook' | 'assignments'>(
    'attendance',
  );
  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState('IB Mathematics HL');
  const [dueDate, setDueDate] = useState('2026-12-22');

  const handlePublishAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddAssignment({
      id: `asg-${Date.now()}`,
      tenantId,
      title: title.trim(),
      courseName,
      dueDate,
      submissionsCount: 0,
    });
    setTitle('');
  };

  const handleExportAttendanceCsv = () => {
    exportCsvRows(
      'daily-attendance-register.csv',
      ['Student ID', 'Name', 'Grade Level', 'Attendance Status', 'GPA'],
      students.map((s) => [
        s.id,
        s.name,
        s.gradeLevel,
        s.attendanceToday,
        calculateStudentGpa(s.courses).toFixed(2),
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Teacher Sub-Navigation */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Teacher Portal
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Daily Attendance, Assignments &amp; Automated GPA Gradebook
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'attendance'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Daily Attendance ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gradebook')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'gradebook'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Gradebook &amp; GPA
          </button>
          <button
            type="button"
            onClick={() => setSubTab('assignments')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'assignments'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Assignments ({assignments.length})
          </button>
        </div>
      </div>

      {/* 1. One-Click Daily Attendance */}
      {subTab === 'attendance' && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              One-click attendance register for all {students.length} enrolled students
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMarkAllPresent}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark All Present</span>
              </button>
              <button
                type="button"
                onClick={handleExportAttendanceCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-5 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Grade Level</th>
                  <th className="py-3 px-4 font-medium">Parent Contact</th>
                  <th className="py-3 px-5 font-medium text-right">Attendance Mark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {students.map((stu) => (
                  <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">
                      {stu.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {stu.gradeLevel}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {stu.parentEmail}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {(['Present', 'Late', 'Absent'] as AttendanceMark[]).map((mark) => {
                          const active = stu.attendanceToday === mark;
                          return (
                            <button
                              key={mark}
                              type="button"
                              onClick={() => onSetAttendance(stu.id, mark)}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                                active
                                  ? mark === 'Present'
                                    ? 'bg-emerald-600 text-white'
                                    : mark === 'Late'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-rose-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {mark}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Automated Gradebook & GPA Calculation */}
      {subTab === 'gradebook' && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Edit numeric scores (0–100) to automatically recalculate student 4.0 GPA</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-5 font-medium">Student</th>
                  <th className="py-3 px-3 font-medium">Math HL</th>
                  <th className="py-3 px-3 font-medium">Literature</th>
                  <th className="py-3 px-3 font-medium">Biology</th>
                  <th className="py-3 px-3 font-medium">Economics</th>
                  <th className="py-3 px-5 font-medium text-right">Auto GPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {students.map((stu) => {
                  const gpa = calculateStudentGpa(stu.courses);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-slate-900 dark:text-white">{stu.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {stu.gradeLevel}
                        </p>
                      </td>
                      {stu.courses.map((course) => (
                        <td key={course.courseCode} className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={course.score}
                              onChange={(e) =>
                                onUpdateCourseScore(
                                  stu.id,
                                  course.courseCode,
                                  Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                                )
                              }
                              className="w-16 px-2 py-1 rounded bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-xs text-slate-900 dark:text-white"
                            />
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {scoreToLetter(course.score)}
                            </span>
                          </div>
                        </td>
                      ))}
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-sm font-bold text-indigo-600 dark:text-indigo-400">
                        {gpa.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. Assignment Publisher */}
      {subTab === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAssignment}
            className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <FilePlus2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Publish New Assignment
              </h3>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Assignment Title
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Macroeconomic Policy Memo"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Course
              </span>
              <select
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                <option value="IB Mathematics HL">IB Mathematics HL</option>
                <option value="World Literature">World Literature</option>
                <option value="Molecular Biology">Molecular Biology</option>
                <option value="Global Economics">Global Economics</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Due Date
              </span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Upload Assignment
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {assignments.map((asg) => (
              <div
                key={asg.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{asg.courseName}</span>
                  </div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {asg.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Due {asg.dueDate}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {asg.submissionsCount}/{students.length} submitted
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
