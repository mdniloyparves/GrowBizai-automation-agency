import {
  BILLFLOW_STORAGE_KEY,
  INITIAL_BILLFLOW_STATE,
} from '../data/billflowDefaults';
import type {
  BillFlowInsights,
  BillFlowWorkspaceState,
  CurrencyCode,
  ExpenseCategory,
  InvoiceLineItem,
} from '../types/billflow';

export function loadBillFlowState(): BillFlowWorkspaceState {
  if (typeof window === 'undefined') return INITIAL_BILLFLOW_STATE;
  try {
    const raw = window.localStorage.getItem(BILLFLOW_STORAGE_KEY);
    if (!raw) return INITIAL_BILLFLOW_STATE;
    const parsed = JSON.parse(raw) as Partial<BillFlowWorkspaceState>;
    return {
      activePlanId: parsed.activePlanId ?? INITIAL_BILLFLOW_STATE.activePlanId,
      billingCycle: parsed.billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY',
      invoices: Array.isArray(parsed.invoices)
        ? parsed.invoices
        : INITIAL_BILLFLOW_STATE.invoices,
      expenses: Array.isArray(parsed.expenses)
        ? parsed.expenses
        : INITIAL_BILLFLOW_STATE.expenses,
      scansUsedThisMonth: Number(
        parsed.scansUsedThisMonth ?? INITIAL_BILLFLOW_STATE.scansUsedThisMonth,
      ),
      insights: parsed.insights ?? null,
    };
  } catch {
    return INITIAL_BILLFLOW_STATE;
  }
}

export function saveBillFlowState(state: BillFlowWorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BILLFLOW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function scanReceiptViaServer(input: {
  imageBase64?: string;
  mimeType?: string;
  receiptText?: string;
}): Promise<{
  vendor: string;
  date: string;
  totalAmount: number;
  taxAmount: number;
  currency: CurrencyCode;
  category: ExpenseCategory;
}> {
  const response = await fetch('/api/billflow/scan-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const data = (await response.json().catch(() => ({}))) as {
    vendor?: string;
    date?: string;
    totalAmount?: number;
    taxAmount?: number;
    currency?: string;
    category?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Receipt scan failed (${response.status}).`);
  }

  const supportedCurrencies: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD'];
  const currency = supportedCurrencies.includes(data.currency as CurrencyCode)
    ? (data.currency as CurrencyCode)
    : 'USD';

  const supportedCategories: ExpenseCategory[] = [
    'Software',
    'Travel',
    'Office Supplies',
    'Meals',
    'Utilities',
  ];
  const category = supportedCategories.includes(data.category as ExpenseCategory)
    ? (data.category as ExpenseCategory)
    : 'Software';

  return {
    vendor: String(data.vendor ?? 'Unknown Vendor'),
    date: String(data.date ?? new Date().toISOString().slice(0, 10)),
    totalAmount: Number(data.totalAmount ?? 0) || 0,
    taxAmount: Number(data.taxAmount ?? 0) || 0,
    currency,
    category,
  };
}

export async function parseInvoiceItemsViaServer(
  prompt: string,
): Promise<InvoiceLineItem[]> {
  const response = await fetch('/api/billflow/parse-invoice-items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    items?: Array<{ description?: string; quantity?: number; unitPrice?: number }>;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Invoice parsing failed (${response.status}).`);
  }

  const now = Date.now();
  return (data.items ?? []).map((item, idx) => ({
    id: `li-ai-${now}-${idx}`,
    description: String(item.description ?? '').trim(),
    quantity: Math.max(1, Number(item.quantity ?? 1) || 1),
    unitPrice: Math.max(0, Number(item.unitPrice ?? 0) || 0),
  }));
}

export async function fetchFinancialInsightsViaServer(input: {
  totalRevenue: number;
  totalExpenses: number;
  pendingAmount: number;
  overdueCount: number;
  topCategory: string;
}): Promise<BillFlowInsights> {
  const response = await fetch('/api/billflow/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const data = (await response.json().catch(() => ({}))) as {
    summary?: string;
    cashflowForecast?: string;
    taxTip?: string;
    anomalyAlert?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Insights request failed (${response.status}).`);
  }

  return {
    summary: String(data.summary ?? ''),
    cashflowForecast: String(data.cashflowForecast ?? ''),
    taxTip: String(data.taxTip ?? ''),
    anomalyAlert: String(data.anomalyAlert ?? ''),
    generatedAt: new Date().toISOString(),
  };
}
