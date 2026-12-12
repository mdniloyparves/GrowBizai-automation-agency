import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  DollarSign,
  FileSpreadsheet,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  buildMonthlyRevenueSeries,
  computeNetPay,
  formatMoney,
  getStockStatus,
  scopeByTenant,
} from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpNavPage,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpDashboardTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onNavigate: (page: ErpNavPage) => void;
}

export function ErpDashboardTab({
  state,
  tenant,
  onNavigate,
}: ErpDashboardTabProps) {
  const sym = tenant.currencySymbol;
  const inventory = scopeByTenant(state.inventory, tenant.tenant_id);
  const invoices = scopeByTenant(state.invoices, tenant.tenant_id);
  const expenses = scopeByTenant(state.expenses, tenant.tenant_id);
  const payroll = scopeByTenant(state.payroll, tenant.tenant_id);

  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const totalSales = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const paidSales = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const dueReceivables = invoices
    .filter((i) => i.status !== 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const operatingExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const monthlyPayroll = payroll.reduce((sum, emp) => sum + computeNetPay(emp), 0);
  const totalOutflow = operatingExpenses + monthlyPayroll;
  const netProfit = totalSales - totalOutflow;

  const lowStockItems = inventory.filter((item) => getStockStatus(item) !== 'In Stock');
  const monthlySeries = buildMonthlyRevenueSeries(
    tenant.tenant_id,
    state.invoices,
    state.expenses,
  );
  const maxChartVal = Math.max(
    100,
    ...monthlySeries.map((pt) => Math.max(pt.revenue, pt.expenses)),
  );
  const hoveredPoint =
    monthlySeries.find((pt) => pt.monthKey === hoveredMonthKey) ??
    monthlySeries[monthlySeries.length - 1];

  return (
    <div className="space-y-6">
      {/* Workspace Scope Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Isolated Workspace · {tenant.tenant_id}
          </p>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {tenant.name} — Executive Operations Overview
          </h1>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {tenant.currency} · {tenant.planTier} Tier · Role: {state.role}
        </div>
      </div>

      {/* 4-Column KPI Strip: Total Sales, Net Profit, Low Stock Count, Operating Outflow */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Sales</span>
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(sym, totalSales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatMoney(sym, paidSales)} paid · {formatMoney(sym, dueReceivables)} due
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Net Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            className={`mt-3 font-mono tabular-nums text-2xl font-bold ${
              netProfit >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {netProfit < 0 ? '-' : ''}
            {formatMoney(sym, Math.abs(netProfit))}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Sales minus {formatMoney(sym, totalOutflow)} ops &amp; payroll
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-rose-300 dark:hover:border-rose-700 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Low Stock Count</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                lowStockItems.length > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <span
              className={`font-mono tabular-nums text-2xl font-bold ${
                lowStockItems.length > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {lowStockItems.length}
            </span>
            {lowStockItems.length > 0 ? (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800">
                Action Needed
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Healthy
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Out of {inventory.length} tracked SKUs
          </p>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Expenses + Payroll</span>
            <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(sym, totalOutflow)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatMoney(sym, operatingExpenses)} ops · {formatMoney(sym, monthlyPayroll)} payroll
          </p>
        </div>
      </div>

      {/* Monthly Revenue Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Monthly Revenue Chart (Jul – Dec 2026)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Live revenue vs operating expenses isolated for {tenant.name} ({tenant.tenant_id}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
              Expenses
            </span>
            {hoveredPoint && (
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {hoveredPoint.label}: Rev {formatMoney(sym, hoveredPoint.revenue)} · Exp{' '}
                {formatMoney(sym, hoveredPoint.expenses)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-6 gap-3 sm:gap-6 items-end h-52 pt-4">
          {monthlySeries.map((pt) => {
            const revHeightPct = Math.max(
              pt.revenue > 0 ? 8 : 2,
              Math.round((pt.revenue / maxChartVal) * 100),
            );
            const expHeightPct = Math.max(
              pt.expenses > 0 ? 8 : 2,
              Math.round((pt.expenses / maxChartVal) * 100),
            );
            const isActive = hoveredPoint?.monthKey === pt.monthKey;

            return (
              <div
                key={pt.monthKey}
                onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                onFocus={() => setHoveredMonthKey(pt.monthKey)}
                tabIndex={0}
                className={`h-full flex flex-col justify-end items-center gap-2 rounded-lg p-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-50 dark:bg-slate-800/60'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1.5">
                  <div className="w-5 sm:w-7 flex flex-col items-center justify-end h-full">
                    <div
                      style={{ height: `${revHeightPct}%` }}
                      title={`${pt.label} Revenue: ${formatMoney(sym, pt.revenue)}`}
                      className="w-full rounded-t-md bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                    />
                  </div>
                  <div className="w-5 sm:w-7 flex flex-col items-center justify-end h-full">
                    <div
                      style={{ height: `${expHeightPct}%` }}
                      title={`${pt.label} Expenses: ${formatMoney(sym, pt.expenses)}`}
                      className="w-full rounded-t-md bg-slate-300 dark:bg-slate-600 transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="text-center">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {pt.label}
                  </p>
                  <p className="font-mono tabular-nums text-[10px] text-emerald-600 dark:text-emerald-400 hidden sm:block">
                    {formatMoney(sym, pt.revenue)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Invoices + Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent Sales Invoices
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              View All Invoices
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No sales invoices recorded yet for {tenant.name}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {invoices.slice(0, 5).map((inv) => {
                    const label = inv.status === 'Pending' ? 'Due' : inv.status;
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          {inv.customerName}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {inv.dueDate}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {formatMoney(sym, inv.totalAmount)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold">
                          <span
                            className={
                              inv.status === 'Paid'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : inv.status === 'Overdue'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Low &amp; Out-of-Stock Alerts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Manage Stock
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All SKUs for {tenant.name} are above reorder thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {lowStockItems.map((item) => {
                const status = getStockStatus(item);
                return (
                  <div
                    key={item.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 dark:text-white truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        {item.sku} · {item.warehouseBin}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-bold text-rose-600 dark:text-rose-400">
                        {item.stockQty} left
                      </p>
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                        {status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
