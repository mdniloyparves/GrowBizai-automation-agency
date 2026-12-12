import {
  createInitialGrowBizErpState,
  ERP_PLAN_PRICE_MAP,
} from '../data/growbizErpDefaults';
import type {
  ErpEmployeePayroll,
  ErpExpense,
  ErpInventoryItem,
  ErpPlanTier,
  ErpSalesInvoice,
  GrowBizErpState,
} from '../types/growbizErp';

const STORAGE_KEY = 'growbizai_erp_workspace_v1';

export function loadGrowBizErpState(): GrowBizErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGrowBizErpState();
    const parsed = JSON.parse(raw) as Partial<GrowBizErpState>;
    const fallback = createInitialGrowBizErpState();
    const rawTenants = parsed.tenants?.length ? parsed.tenants : fallback.tenants;
    const normalizedTenants = rawTenants.map((t) => {
      const rawTier = String(t.planTier);
      const planTier: ErpPlanTier =
        rawTier === 'Enterprise'
          ? 'Enterprise'
          : rawTier === 'Business'
            ? 'Business'
            : 'Starter';
      return {
        ...t,
        planTier,
        monthlyPrice: ERP_PLAN_PRICE_MAP[planTier],
        billingStatus: t.billingStatus ?? 'Paid',
        trialEndsAt: t.trialEndsAt ?? '2026-12-22',
      };
    });
    return {
      ...fallback,
      ...parsed,
      tenants: normalizedTenants,
      teamMembers: parsed.teamMembers?.length ? parsed.teamMembers : fallback.teamMembers,
      inventory: parsed.inventory ?? fallback.inventory,
      invoices: parsed.invoices ?? fallback.invoices,
      expenses: parsed.expenses ?? fallback.expenses,
      payroll: parsed.payroll ?? fallback.payroll,
      upgradeRequests: parsed.upgradeRequests ?? fallback.upgradeRequests,
    };
  } catch {
    return createInitialGrowBizErpState();
  }
}

export function saveGrowBizErpState(state: GrowBizErpState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetGrowBizErpState(): GrowBizErpState {
  const initial = createInitialGrowBizErpState();
  saveGrowBizErpState(initial);
  return initial;
}

/**
 * Strict tenant isolation helper — every module reads only records matching the active tenant_id.
 */
export function scopeByTenant<T extends { tenant_id: string }>(
  records: T[],
  tenantId: string,
): T[] {
  return records.filter((item) => item.tenant_id === tenantId);
}

export function getStockStatus(item: ErpInventoryItem): 'In Stock' | 'Low Stock' | 'Out of Stock' {
  if (item.stockQty <= 0) return 'Out of Stock';
  if (item.stockQty <= item.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export function computeNetPay(emp: ErpEmployeePayroll): number {
  return Math.max(0, emp.baseSalary + emp.bonus - emp.deductions);
}

export function isInvoicePaid(inv: ErpSalesInvoice): boolean {
  return inv.status === 'Paid';
}

export function formatMoney(symbol: string, amount: number): string {
  return `${symbol}${amount.toLocaleString(undefined, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface MonthlyRevenuePoint {
  monthKey: string;
  label: string;
  revenue: number;
  expenses: number;
}

const CHART_MONTHS: Array<{ key: string; label: string }> = [
  { key: '2026-07', label: 'Jul' },
  { key: '2026-08', label: 'Aug' },
  { key: '2026-09', label: 'Sep' },
  { key: '2026-10', label: 'Oct' },
  { key: '2026-11', label: 'Nov' },
  { key: '2026-12', label: 'Dec' },
];

const TENANT_HISTORICAL_BASELINES: Record<
  string,
  Record<string, { revenue: number; expenses: number }>
> = {
  'tenant-apex-mfg': {
    '2026-07': { revenue: 4250, expenses: 2100 },
    '2026-08': { revenue: 5180, expenses: 2450 },
    '2026-09': { revenue: 1850, expenses: 1920 },
    '2026-10': { revenue: 1400, expenses: 2280 },
    '2026-11': { revenue: 3900, expenses: 2610 },
  },
  'tenant-nordic-retail': {
    '2026-07': { revenue: 1640, expenses: 980 },
    '2026-08': { revenue: 1980, expenses: 1120 },
    '2026-09': { revenue: 2340, expenses: 1260 },
    '2026-10': { revenue: 2150, expenses: 1180 },
    '2026-11': { revenue: 420, expenses: 1340 },
  },
  'tenant-crescent-med': {
    '2026-07': { revenue: 1920, expenses: 780 },
    '2026-08': { revenue: 2210, expenses: 890 },
    '2026-09': { revenue: 2680, expenses: 1050 },
    '2026-10': { revenue: 2490, expenses: 970 },
    '2026-11': { revenue: 3120, expenses: 1140 },
  },
};

export function buildMonthlyRevenueSeries(
  tenantId: string,
  allInvoices: ErpSalesInvoice[],
  allExpenses: ErpExpense[],
): MonthlyRevenuePoint[] {
  const tenantInvoices = scopeByTenant(allInvoices, tenantId);
  const tenantExpenses = scopeByTenant(allExpenses, tenantId);
  const baselines = TENANT_HISTORICAL_BASELINES[tenantId] ?? {};

  return CHART_MONTHS.map(({ key, label }) => {
    const base = baselines[key] ?? { revenue: 0, expenses: 0 };
    const monthInvoices = tenantInvoices
      .filter((inv) => inv.issueDate.startsWith(key))
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
    const monthExpenses = tenantExpenses
      .filter((exp) => exp.date.startsWith(key))
      .reduce((sum, exp) => sum + exp.amount, 0);

    return {
      monthKey: key,
      label,
      revenue: Math.round((base.revenue + monthInvoices) * 100) / 100,
      expenses: Math.round((base.expenses + monthExpenses) * 100) / 100,
    };
  });
}

export function printErpSheet(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  document.body.classList.add('erp-printing');
  const cleanup = () => {
    document.body.classList.remove('erp-printing');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  window.setTimeout(cleanup, 1200);
}

function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportErpCsv(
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
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
