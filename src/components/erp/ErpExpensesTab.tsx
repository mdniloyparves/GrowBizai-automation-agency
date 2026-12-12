import { useState } from 'react';
import { Calendar, CheckCircle2, Download, Plus } from 'lucide-react';
import { ERP_TODAY } from '../../data/growbizErpDefaults';
import {
  exportErpCsv,
  formatMoney,
  scopeByTenant,
} from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpExpense,
  ErpExpenseCategory,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpExpensesTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onAddExpense: (
    expense: Omit<ErpExpense, 'id' | 'tenant_id' | 'reference' | 'status'>,
  ) => void;
  onApproveExpense: (expenseId: string) => void;
}

const EXPENSE_CATEGORIES: ErpExpenseCategory[] = [
  'Inventory Restock',
  'Logistics & Freight',
  'Software & Cloud',
  'Facilities & Utilities',
  'Marketing',
];

export function ErpExpensesTab({
  state,
  tenant,
  onAddExpense,
  onApproveExpense,
}: ErpExpensesTabProps) {
  const sym = tenant.currencySymbol;
  const expenses = scopeByTenant(state.expenses, tenant.tenant_id);
  const canApprove = state.role === 'Super Admin' || state.role === 'Company Admin';

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ErpExpenseCategory>('ALL');
  const [dateScope, setDateScope] = useState<'ALL' | 'TODAY'>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState<ErpExpenseCategory>('Inventory Restock');
  const [date, setDate] = useState(ERP_TODAY);
  const [amount, setAmount] = useState(125);
  const [notes, setNotes] = useState('');

  const filtered = expenses.filter((e) => {
    const matchesCat = categoryFilter === 'ALL' ? true : e.category === categoryFilter;
    const matchesDate = dateScope === 'ALL' ? true : e.date === ERP_TODAY;
    return matchesCat && matchesDate;
  });

  const todayTotal = expenses
    .filter((e) => e.date === ERP_TODAY)
    .reduce((sum, e) => sum + e.amount, 0);
  const monthTotal = expenses
    .filter((e) => e.date.startsWith('2026-12'))
    .reduce((sum, e) => sum + e.amount, 0);
  const totalPending = expenses
    .filter((e) => e.status === 'Pending')
    .reduce((sum, e) => sum + e.amount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor.trim()) return;
    onAddExpense({
      vendor: vendor.trim(),
      category,
      date,
      amount: Math.max(1, Number(amount) || 0),
      notes: notes.trim() || undefined,
      submittedBy: state.role === 'Staff' ? 'Staff Member' : tenant.ownerEmail,
    });
    setVendor('');
    setNotes('');
    setShowAddForm(false);
  };

  const handleExport = () => {
    exportErpCsv(
      `${tenant.tenant_id}-daily-expenses.csv`,
      ['Reference', 'Vendor', 'Category', 'Date', 'Amount', 'Notes', 'Status', 'Submitted By'],
      filtered.map((exp) => [
        exp.reference,
        exp.vendor,
        exp.category,
        exp.date,
        exp.amount,
        exp.notes ?? '',
        exp.status,
        exp.submittedBy,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Daily Expense Tracker
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Log daily supplier bills, courier charges, and operating costs isolated strictly to{' '}
            {tenant.name}.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close Form' : 'Add Daily Expense'}
          </button>
        </div>
      </div>

      {/* Daily / Monthly Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Today&apos;s Spend ({ERP_TODAY})</span>
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(sym, todayTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">December Total Expenses</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(sym, monthTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Admin Approval</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatMoney(sym, totalPending)}
          </p>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 md:grid-cols-6 gap-4"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Vendor / Expense Item *
            </label>
            <input
              type="text"
              required
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="FedEx Freight / Office Supplies"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ErpExpenseCategory)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Amount ({sym})
            </label>
            <input
              type="number"
              min={1}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Daily Note
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt / purpose"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div className="md:col-span-6 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Save Daily Expense
            </button>
          </div>
        </form>
      )}

      {/* Date Scope + Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              categoryFilter === 'ALL'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Categories
          </button>
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                categoryFilter === c
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDateScope('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              dateScope === 'ALL'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Days ({expenses.length})
          </button>
          <button
            type="button"
            onClick={() => setDateScope('TODAY')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              dateScope === 'TODAY'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Today Only
          </button>
        </div>
      </div>

      {/* Expense Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No daily expenses found for this filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Ref #</th>
                <th className="py-3.5 px-4">Vendor &amp; Notes</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {exp.reference}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-white">{exp.vendor}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {exp.notes ? `${exp.notes} · ` : ''}By {exp.submittedBy}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {exp.category}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {exp.date}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {formatMoney(sym, exp.amount)}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                    <span
                      className={
                        exp.status === 'Approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {exp.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {exp.status === 'Pending' ? (
                      canApprove ? (
                        <button
                          type="button"
                          onClick={() => onApproveExpense(exp.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Admin Required</span>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
