import { createInitialCoachPulseState } from '../data/coachpulseDefaults';
import type {
  CoachPulseWorkspaceState,
  CoachStudent,
  CoachTeacher,
  ModelTest,
} from '../types/coachpulse';

const STORAGE_KEY = 'growbizai_coachpulse_workspace_v1';

export function loadCoachPulseState(): CoachPulseWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialCoachPulseState();
    const parsed = JSON.parse(raw) as Partial<CoachPulseWorkspaceState>;
    const fallback = createInitialCoachPulseState();
    return {
      ...fallback,
      ...parsed,
      tenants: parsed.tenants?.length ? parsed.tenants : fallback.tenants,
      teachers: parsed.teachers?.length ? parsed.teachers : fallback.teachers,
      batches: parsed.batches?.length ? parsed.batches : fallback.batches,
      students: parsed.students?.length ? parsed.students : fallback.students,
      attendance: parsed.attendance ?? fallback.attendance,
      modelTests: parsed.modelTests?.length ? parsed.modelTests : fallback.modelTests,
      invoices: parsed.invoices?.length ? parsed.invoices : fallback.invoices,
      studyMaterials: parsed.studyMaterials?.length
        ? parsed.studyMaterials
        : fallback.studyMaterials,
      alertLogs: parsed.alertLogs ?? fallback.alertLogs,
      gateways: parsed.gateways?.length ? parsed.gateways : fallback.gateways,
    };
  } catch {
    return createInitialCoachPulseState();
  }
}

export function saveCoachPulseState(state: CoachPulseWorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota failures
  }
}

export function resetCoachPulseState(): CoachPulseWorkspaceState {
  const initial = createInitialCoachPulseState();
  saveCoachPulseState(initial);
  return initial;
}

export function computeTeacherPayout(teacher: CoachTeacher): number {
  if (teacher.payoutModel === 'Fixed Salary') {
    return teacher.baseSalary;
  }
  if (teacher.payoutModel === 'Per-Class Commission') {
    return teacher.perClassRate * teacher.classesTakenThisMonth;
  }
  return teacher.baseSalary + teacher.perClassRate * teacher.classesTakenThisMonth;
}

export interface MeritListRow {
  rank: number;
  student: CoachStudent;
  marks: number;
  percentage: number;
  passed: boolean;
}

export function buildMeritList(
  test: ModelTest,
  students: CoachStudent[],
): MeritListRow[] {
  const batchStudents = students.filter((s) => s.batchId === test.batchId);
  const scored = batchStudents.map((student) => {
    const marks = test.marksByStudentId[student.id] ?? 0;
    const percentage =
      test.totalMarks > 0 ? Math.round((marks / test.totalMarks) * 1000) / 10 : 0;
    return {
      student,
      marks,
      percentage,
      passed: marks >= test.passMarks,
    };
  });

  scored.sort((a, b) => b.marks - a.marks || a.student.name.localeCompare(b.student.name));

  let currentRank = 0;
  let lastMarks: number | null = null;

  return scored.map((entry, idx) => {
    if (lastMarks === null || entry.marks < lastMarks) {
      currentRank = idx + 1;
      lastMarks = entry.marks;
    }
    return {
      rank: currentRank,
      ...entry,
    };
  });
}

export function generateNextStudentCode(students: CoachStudent[]): string {
  const maxNum = students.reduce((max, s) => {
    const match = /(\d+)$/.exec(s.studentCode);
    const num = match ? Number.parseInt(match[1], 10) : 0;
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return `CP-2026-${String(maxNum + 1).padStart(3, '0')}`;
}

function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportCoachPulseCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): void {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadStudyMaterialFile(title: string, body: string): void {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug || 'study-material'}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
