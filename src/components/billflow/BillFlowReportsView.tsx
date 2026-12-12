import { useState } from 'react';
import { AlertCircle, BarChart3, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import {
  CURRENCY_SYMBOLS,
  EXPENSE_CATEGORIES,
  calculateInvoiceSubtotal,
  calculateInvoiceTotal,
  toUsd,
} from '../../data/billflowDefaults';
import { fetchFinancialInsightsViaServer } from '../../services/billflowService';
import type {
  BillFlowExpense,
  BillFlowInsights,
  BillFlowInvoice,
  CurrencyCode,
} from '../../types/billflow';

interface BillFlowReportsViewProps {
  invoices: BillFlowInvoice[];
  expenses: BillFlowExpense[];
  savedInsights: BillFlowInsights | null;
  onSaveInsights: (insights: BillFlowInsights) => void;
}

export function BillFlowReportsView({
  invoices,
  expenses,
  savedInsights,
  onSaveInsights,
}: BillFlowReportsViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalRevenueUsd = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((s, i) => s + toUsd(calculateInvoiceTotal(i), i.currency), 0);

  const totalExpensesUsd = expenses.reduce(
    (s, e) => s + toUsd(e.totalAmount, e.currency),
    0,
  );

  const pendingAmountUsd = invoices
    .filter((i) => i.status !== 'Paid')
    .reduce((s, i) => s + toUsd(calculateInvoiceTotal(i), i.currency), 0);

  const overdueCount = invoices.filter((i) => i.status === 'Overdue').length;

  const taxCollectedUsd = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((s, i) => {
      const sub = calculateInvoiceSubtotal(i);
      const taxable = Math.max(0, sub - i.discountAmount);
      return s + toUsd(taxable * (i.taxRate / 100), i.currency);
    }, 0);

  const taxPaidUsd = expenses.reduce(
    (s, e) => s + toUsd(e.taxAmount, e.currency),
    0,
  );

  const topCategory =
    EXPENSE_CATEGORIES.map((cat) => ({
      cat,
      val: expenses
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + toUsd(e.totalAmount, e.currency), 0),
    })).sort((a, b) => b.val - a.val)[0]?.cat ?? 'Software';

  const currencySummary = (['USD', 'EUR', 'GBP', 'CAD'] as CurrencyCode[]).map((curr) => ({
    currency: curr,
    invoiced: invoices
      .filter((i) => i.currency === curr)
      .reduce((s, i) => s + calculateInvoiceTotal(i), 0),
    spent: expenses
      .filter((e) => e.currency === curr)
      .reduce((s, e) => s + e.totalAmount, 0),
  }));

  const handleGenerateInsights = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await fetchFinancialInsightsViaServer({
        totalRevenue: totalRevenueUsd,
        totalExpenses: totalExpensesUsd,
        pendingAmount: pendingAmountUsd,
        overdueCount,
        topCategory,
      });
      onSaveInsights(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate insights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Tax Summary &amp; AI Financial Reports
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Live multi-currency tax ledger and Gemini CFO cashflow forecasting
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerateInsights()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {loading ? 'Analyzing Ledger...' : 'Generate AI Financial Insights'}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* AI Financial Insights Panel */}
      <section className="rounded-xl border border-indigo-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Gemini AI Financial Insights
            </h2>
          </div>
          {savedInsights && (
            <span className="font-mono text-xs text-slate-500">
              Updated{' '}
              {new Date(savedInsights.generatedAt).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>

        {!savedInsights ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-slate-600">
              Click &ldquo;Generate AI Financial Insights&rdquo; to analyze your current paid
              invoices, overdue receivables, and expense categories with Gemini 2.5 Flash.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-xs font-semibold text-slate-900">Executive Summary</p>
              <p className="text-xs text-slate-600 leading-relaxed">{savedInsights.summary}</p>
            </div>
            <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
              <p className="text-xs font-semibold text-emerald-800">30-Day Cashflow Forecast</p>
              <p className="text-xs text-emerald-900/80 leading-relaxed">
                {savedInsights.cashflowForecast}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-1">
              <p className="text-xs font-semibold text-indigo-800">Tax Deduction Tip</p>
              <p className="text-xs text-indigo-900/80 leading-relaxed">{savedInsights.taxTip}</p>
            </div>
            <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Anomaly &amp; Collections Alert</span>
              </div>
              <p className="text-xs text-amber-900/80 leading-relaxed">
                {savedInsights.anomalyAlert}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Tax & Multi-Currency Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tax Summary (USD Normalized)
            </h2>
          </div>

          <div className="divide-y divide-slate-200 text-sm">
            <div className="py-3 flex justify-between">
              <span className="text-slate-600">Sales / Output Tax Collected (Paid)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                ${taxCollectedUsd.toFixed(2)}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-600">Deductible Input Tax Paid (Expenses)</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-600">
                -${taxPaidUsd.toFixed(2)}
              </span>
            </div>
            <div className="py-3 flex justify-between font-semibold">
              <span className="text-slate-900">Net Estimated Tax Liability</span>
              <span className="font-mono tabular-nums text-slate-900">
                ${Math.max(0, taxCollectedUsd - taxPaidUsd).toFixed(2)}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Multi-Currency Volume
          </h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 font-medium">Currency</th>
                <th className="py-2 font-medium text-right">Invoiced</th>
                <th className="py-2 font-medium text-right">Expenses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {currencySummary.map((row) => (
                <tr key={row.currency}>
                  <td className="py-3 font-mono font-semibold text-slate-900">{row.currency}</td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-800">
                    {CURRENCY_SYMBOLS[row.currency]}
                    {row.invoiced.toFixed(2)}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-600">
                    {CURRENCY_SYMBOLS[row.currency]}
                    {row.spent.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
