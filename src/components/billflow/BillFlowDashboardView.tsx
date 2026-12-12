import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  DollarSign,
  FilePlus2,
  Receipt,
  ScanLine,
  TrendingUp,
} from 'lucide-react';
import {
  CURRENCY_SYMBOLS,
  EXPENSE_CATEGORIES,
  calculateInvoiceTotal,
  toUsd,
} from '../../data/billflowDefaults';
import type { BillFlowExpense, BillFlowInvoice, ExpenseCategory } from '../../types/billflow';

interface BillFlowDashboardViewProps {
  invoices: BillFlowInvoice[];
  expenses: BillFlowExpense[];
  onGoToInvoices: () => void;
  onGoToScanner: () => void;
}

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Software: 'bg-indigo-600',
  Travel: 'bg-sky-500',
  'Office Supplies': 'bg-amber-500',
  Meals: 'bg-emerald-500',
  Utilities: 'bg-slate-600',
};

export function BillFlowDashboardView({
  invoices,
  expenses,
  onGoToInvoices,
  onGoToScanner,
}: BillFlowDashboardViewProps) {
  const paidRevenueUsd = invoices
    .filter((inv) => inv.status === 'Paid')
    .reduce((sum, inv) => sum + toUsd(calculateInvoiceTotal(inv), inv.currency), 0);

  const totalExpensesUsd = expenses.reduce(
    (sum, exp) => sum + toUsd(exp.totalAmount, exp.currency),
    0,
  );

  const netProfitUsd = paidRevenueUsd - totalExpensesUsd;

  const pendingInvoices = invoices.filter((inv) => inv.status !== 'Paid');
  const pendingTotalUsd = pendingInvoices.reduce(
    (sum, inv) => sum + toUsd(calculateInvoiceTotal(inv), inv.currency),
    0,
  );

  // Build 6-month Income vs. Expense series incorporating current live Nov/Dec invoice & expense totals
  const novIncome = invoices
    .filter((inv) => inv.issueDate.startsWith('2026-11') && inv.status === 'Paid')
    .reduce((s, inv) => s + toUsd(calculateInvoiceTotal(inv), inv.currency), 0);
  const decIncome = invoices
    .filter((inv) => inv.issueDate.startsWith('2026-12') && inv.status === 'Paid')
    .reduce((s, inv) => s + toUsd(calculateInvoiceTotal(inv), inv.currency), 0);

  const novExpenses = expenses
    .filter((exp) => exp.date.startsWith('2026-11'))
    .reduce((s, exp) => s + toUsd(exp.totalAmount, exp.currency), 0);
  const decExpenses = expenses
    .filter((exp) => exp.date.startsWith('2026-12'))
    .reduce((s, exp) => s + toUsd(exp.totalAmount, exp.currency), 0);

  const monthlySeries = [
    { month: 'Jul', income: 4200, expense: 1450 },
    { month: 'Aug', income: 4950, expense: 1620 },
    { month: 'Sep', income: 5300, expense: 1890 },
    { month: 'Oct', income: 6150, expense: 2040 },
    { month: 'Nov', income: Math.round(novIncome), expense: Math.round(novExpenses) },
    { month: 'Dec', income: Math.round(decIncome), expense: Math.round(decExpenses) },
  ];

  const maxChartVal = Math.max(
    1000,
    ...monthlySeries.flatMap((m) => [m.income, m.expense]),
  );

  const categoryTotals = EXPENSE_CATEGORIES.map((category) => {
    const amount = expenses
      .filter((e) => e.category === category)
      .reduce((s, e) => s + toUsd(e.totalAmount, e.currency), 0);
    const pct = totalExpensesUsd > 0 ? Math.round((amount / totalExpensesUsd) * 100) : 0;
    return { category, amount, pct };
  }).sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Financial Overview</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Consolidated multi-currency metrics normalized in USD
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onGoToScanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <ScanLine className="w-3.5 h-3.5 text-indigo-600" />
            Scan Receipt
          </button>
          <button
            type="button"
            onClick={onGoToInvoices}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Revenue (Paid)</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-2xl font-bold text-emerald-600">
            ${paidRevenueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {invoices.filter((i) => i.status === 'Paid').length} settled invoices
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Expenses</span>
            <ArrowDownRight className="w-4 h-4 text-slate-500" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-2xl font-bold text-slate-900">
            ${totalExpensesUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{expenses.length} recorded receipts</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Net Profit</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <p
            className={`mt-3 font-mono tabular-nums text-2xl font-bold ${
              netProfitUsd >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            ${netProfitUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Revenue minus logged expenses</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Invoices</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {pendingInvoices.length}{' '}
            <span className="text-sm font-medium text-amber-600">
              (${pendingTotalUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })})
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {invoices.filter((i) => i.status === 'Overdue').length} overdue follow-up needed
          </p>
        </div>
      </section>

      {/* Interactive Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Income vs. Expense Bar Chart */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Monthly Income vs. Expense
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">6-month cashflow comparison (USD)</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" />
                Expenses
              </span>
            </div>
          </div>

          <div className="h-56 flex items-end justify-between gap-3 pt-4 border-b border-slate-200 pb-2">
            {monthlySeries.map((point) => {
              const incHeight = Math.max(4, Math.round((point.income / maxChartVal) * 100));
              const expHeight = Math.max(4, Math.round((point.expense / maxChartVal) * 100));
              return (
                <div
                  key={point.month}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-44">
                    <div
                      title={`${point.month} Income: $${point.income.toLocaleString()}`}
                      className="w-4 sm:w-6 rounded-t bg-emerald-500 hover:bg-emerald-600 transition-colors"
                      style={{ height: `${incHeight}%` }}
                    />
                    <div
                      title={`${point.month} Expenses: $${point.expense.toLocaleString()}`}
                      className="w-4 sm:w-6 rounded-t bg-indigo-600 hover:bg-indigo-500 transition-colors"
                      style={{ height: `${expHeight}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs text-slate-600">{point.month}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expense Category Breakdown */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Expense Category Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across all 5 ledger categories
            </p>
          </div>

          <div className="space-y-4">
            {categoryTotals.map((item) => (
              <div key={item.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{item.category}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    ${item.amount.toFixed(2)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[item.category]}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Invoices & Expenses Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">Recent Invoices</h3>
            </div>
            <button
              type="button"
              onClick={onGoToInvoices}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Manage All →
            </button>
          </div>
          <div className="divide-y divide-slate-200">
            {invoices.slice(0, 4).map((inv) => (
              <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{inv.clientName}</p>
                  <p className="text-slate-500 font-mono">
                    {inv.invoiceNumber} · Due {inv.dueDate}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono tabular-nums font-semibold text-slate-900">
                    {CURRENCY_SYMBOLS[inv.currency]}
                    {calculateInvoiceTotal(inv).toFixed(2)}
                  </p>
                  <span
                    className={`font-semibold ${
                      inv.status === 'Paid'
                        ? 'text-emerald-600'
                        : inv.status === 'Overdue'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-indigo-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">Recent Expenses</h3>
            </div>
            <button
              type="button"
              onClick={onGoToScanner}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Open Scanner →
            </button>
          </div>
          <div className="divide-y divide-slate-200">
            {expenses.slice(0, 4).map((exp) => (
              <div key={exp.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{exp.vendor}</p>
                  <p className="text-slate-500">
                    {exp.category} · {exp.date}
                  </p>
                </div>
                <p className="font-mono tabular-nums font-semibold text-slate-900">
                  {CURRENCY_SYMBOLS[exp.currency]}
                  {exp.totalAmount.toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
