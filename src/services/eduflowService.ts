import {
  CURRENCY_META,
  EDUFLOW_STORAGE_KEY,
  INITIAL_EDUFLOW_STATE,
} from '../data/eduflowDefaults';
import type {
  CourseGrade,
  CurrencyCode,
  EduFlowWorkspaceState,
} from '../types/eduflow';

export function loadEduFlowState(): EduFlowWorkspaceState {
  try {
    const raw = localStorage.getItem(EDUFLOW_STORAGE_KEY);
    if (!raw) return INITIAL_EDUFLOW_STATE;
    const parsed = JSON.parse(raw) as Partial<EduFlowWorkspaceState>;

    return {
      ...INITIAL_EDUFLOW_STATE,
      ...parsed,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      tenants:
        Array.isArray(parsed.tenants) && parsed.tenants.length > 0
          ? parsed.tenants
          : INITIAL_EDUFLOW_STATE.tenants,
      students:
        Array.isArray(parsed.students) && parsed.students.length > 0
          ? parsed.students
          : INITIAL_EDUFLOW_STATE.students,
      staff:
        Array.isArray(parsed.staff) && parsed.staff.length > 0
          ? parsed.staff
          : INITIAL_EDUFLOW_STATE.staff,
      assignments:
        Array.isArray(parsed.assignments) && parsed.assignments.length > 0
          ? parsed.assignments
          : INITIAL_EDUFLOW_STATE.assignments,
      tuitionInvoices:
        Array.isArray(parsed.tuitionInvoices) && parsed.tuitionInvoices.length > 0
          ? parsed.tuitionInvoices
          : INITIAL_EDUFLOW_STATE.tuitionInvoices,
      gateways:
        Array.isArray(parsed.gateways) && parsed.gateways.length > 0
          ? parsed.gateways
          : INITIAL_EDUFLOW_STATE.gateways,
    };
  } catch {
    return INITIAL_EDUFLOW_STATE;
  }
}

export function saveEduFlowState(state: EduFlowWorkspaceState): void {
  try {
    localStorage.setItem(EDUFLOW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function scoreToGradePoints(score: number): number {
  if (score >= 93) return 4.0;
  if (score >= 90) return 3.7;
  if (score >= 87) return 3.3;
  if (score >= 83) return 3.0;
  if (score >= 80) return 2.7;
  if (score >= 77) return 2.3;
  if (score >= 73) return 2.0;
  if (score >= 70) return 1.7;
  return 1.0;
}

export function scoreToLetter(score: number): string {
  if (score >= 93) return 'A';
  if (score >= 90) return 'A-';
  if (score >= 87) return 'B+';
  if (score >= 83) return 'B';
  if (score >= 80) return 'B-';
  if (score >= 77) return 'C+';
  if (score >= 73) return 'C';
  return 'C-';
}

export function calculateStudentGpa(courses: CourseGrade[]): number {
  if (courses.length === 0) return 0;
  let totalPoints = 0;
  let totalCredits = 0;
  for (const c of courses) {
    totalPoints += scoreToGradePoints(c.score) * c.credits;
    totalCredits += c.credits;
  }
  return totalCredits > 0 ? Number((totalPoints / totalCredits).toFixed(2)) : 0;
}

export function formatEduMoney(amountUsdOrLocal: number, currency: CurrencyCode, convertFromUsd = false): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  const val = convertFromUsd ? amountUsdOrLocal * meta.rateFromUsd : amountUsdOrLocal;
  return `${meta.symbol}${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportCsvRows(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    const safeFormula = /^[=+\-@]/.test(str) ? `'${str}` : str;
    if (/[",\n]/.test(safeFormula)) {
      return `"${safeFormula.replace(/"/g, '""')}"`;
    }
    return safeFormula;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([lines], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
