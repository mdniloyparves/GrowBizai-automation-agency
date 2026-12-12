import { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Plus,
  Printer,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { exportCoachPulseCsv } from '../../services/coachpulseService';
import type {
  CoachPulseGateway,
  CoachPulseWorkspaceState,
  FeeInvoice,
} from '../../types/coachpulse';

interface CoachPulseFeesTabProps {
  workspace: CoachPulseWorkspaceState;
  onRecordPayment: (
    invoiceId: string,
    amount: number,
    gateway: CoachPulseGateway,
    reference: string,
  ) => void;
  onGenerateBatchInvoices: (batchId: string, billingLabel: string) => void;
  onToggleGateway: (provider: 'bKash' | 'Nagad' | 'AirTM') => void;
}

export function CoachPulseFeesTab({
  workspace,
  onRecordPayment,
  onGenerateBatchInvoices,
  onToggleGateway,
}: CoachPulseFeesTabProps) {
  const tenant =
    workspace.tenants.find((t) => t.id === workspace.activeTenantId) ?? workspace.tenants[0];
  const currency = tenant.currencySymbol;

  const [filterMode, setFilterMode] = useState<'ALL' | 'DUE' | 'PAID'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Batch Invoice Generator State
  const [batchToBill, setBatchToBill] = useState(workspace.batches[0]?.id ?? '');
  const [billingLabel, setBillingLabel] = useState('January 2027 Tuition');
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  // Partial / Full Payment Modal State
  const [payingInvoice, setPayingInvoice] = useState<FeeInvoice | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payGateway, setPayGateway] = useState<CoachPulseGateway>('bKash');
  const [payRef, setPayRef] = useState('');

  // Printable Receipt Modal State (Thermal 80mm / A4)
  const [receiptInvoice, setReceiptInvoice] = useState<FeeInvoice | null>(null);
  const [receiptFormat, setReceiptFormat] = useState<'thermal' | 'a4'>('thermal');

  const openPaymentModal = (inv: FeeInvoice) => {
    const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
    setPayingInvoice(inv);
    setPayAmount(remaining);
    setPayGateway('bKash');
    setPayRef(`TXN-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || payAmount <= 0) return;
    onRecordPayment(
      payingInvoice.id,
      payAmount,
      payGateway,
      payRef.trim() || `REF-${Date.now()}`,
    );
    setPayingInvoice(null);
  };

  const handleBatchGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchToBill || !billingLabel.trim()) return;
    onGenerateBatchInvoices(batchToBill, billingLabel.trim());
    const batchName = workspace.batches.find((b) => b.id === batchToBill)?.name ?? 'batch';
    setBatchMessage(`Generated fee invoices for ${batchName} (${billingLabel.trim()}).`);
  };

  const filteredInvoices = workspace.invoices.filter((inv) => {
    const matchesStatus =
      filterMode === 'ALL'
        ? true
        : filterMode === 'DUE'
          ? inv.status === 'Due' || inv.status === 'Partial'
          : inv.status === 'Paid';
    const student = workspace.students.find((s) => s.id === inv.studentId);
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inv.receiptNo.toLowerCase().includes(q) ||
      (student?.name.toLowerCase().includes(q) ?? false) ||
      (student?.studentCode.toLowerCase().includes(q) ?? false);
    return matchesStatus && matchesSearch;
  });

  const handleExportDueCsv = () => {
    exportCoachPulseCsv(
      'coachpulse-fee-ledger.csv',
      ['Receipt No', 'Student ID', 'Student Name', 'Batch', 'Label', 'Total', 'Paid', 'Due', 'Status'],
      filteredInvoices.map((inv) => {
        const student = workspace.students.find((s) => s.id === inv.studentId);
        const batch = workspace.batches.find((b) => b.id === inv.batchId);
        return [
          inv.receiptNo,
          student?.studentCode ?? '',
          student?.name ?? '',
          batch?.name ?? '',
          inv.billingLabel,
          inv.totalAmount,
          inv.paidAmount,
          Math.max(0, inv.totalAmount - inv.paidAmount),
          inv.status,
        ];
      }),
    );
  };

  const totalCollected = workspace.invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalOutstanding = workspace.invoices.reduce(
    (sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Fee &amp; Due Collection Ledger
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Generate monthly tuition or course fee invoices, collect partial payments, filter due
            accounts, and print Thermal 80mm or A4 receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportDueCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start"
        >
          <Download className="w-3.5 h-3.5" />
          Export Ledger CSV
        </button>
      </div>

      {/* Summary & Batch Fee Generator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleBatchGenerate}
          className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Batch to Invoice
            </label>
            <select
              value={batchToBill}
              onChange={(e) => setBatchToBill(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {workspace.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({currency}
                  {b.defaultFee})
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Billing Period / Course Label
            </label>
            <input
              type="text"
              value={billingLabel}
              onChange={(e) => setBillingLabel(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Generate Batch Fees
          </button>
        </form>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Collected Revenue</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {currency}
              {totalCollected.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Pending Dues</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {currency}
              {totalOutstanding.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {batchMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{batchMessage}</span>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          {[
            { id: 'ALL' as const, label: `All Invoices (${workspace.invoices.length})` },
            {
              id: 'DUE' as const,
              label: `Due & Partial (${
                workspace.invoices.filter((i) => i.status !== 'Paid').length
              })`,
            },
            {
              id: 'PAID' as const,
              label: `Paid (${workspace.invoices.filter((i) => i.status === 'Paid').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student or receipt number..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Receipt #</th>
              <th className="py-3.5 px-4">Student &amp; Batch</th>
              <th className="py-3.5 px-4">Billing Item</th>
              <th className="py-3.5 px-4 text-right">Total</th>
              <th className="py-3.5 px-4 text-right">Paid</th>
              <th className="py-3.5 px-4 text-right">Due</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {filteredInvoices.map((inv) => {
              const student = workspace.students.find((s) => s.id === inv.studentId);
              const batch = workspace.batches.find((b) => b.id === inv.batchId);
              const due = Math.max(0, inv.totalAmount - inv.paidAmount);
              return (
                <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {inv.receiptNo}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {student?.name ?? 'Student'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {student?.studentCode} · {batch?.name}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {inv.billingLabel}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">{inv.feeType}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                    {currency}
                    {inv.totalAmount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                    {currency}
                    {inv.paidAmount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold whitespace-nowrap">
                    {currency}
                    {due}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                    {inv.status === 'Paid' && (
                      <span className="text-emerald-600 dark:text-emerald-400">Paid</span>
                    )}
                    {inv.status === 'Partial' && (
                      <span className="text-amber-600 dark:text-amber-400">Partial</span>
                    )}
                    {inv.status === 'Due' && (
                      <span className="text-rose-600 dark:text-rose-400">Due</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {due > 0 && (
                        <button
                          type="button"
                          onClick={() => openPaymentModal(inv)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Collect Payment
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReceiptInvoice(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Payment Gateway Connectors (bKash, Nagad, AirTM) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Online Fee Gateway Connectors (Sandbox Simulation)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {workspace.gateways.map((gw) => (
            <div
              key={gw.provider}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="font-semibold text-sm text-slate-900 dark:text-white">
                  {gw.provider} Checkout
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {gw.merchantLabel}
                </p>
                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1">
                  {gw.enabled ? `Active (${gw.mode})` : 'Disabled'} · Webhook {gw.webhookStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleGateway(gw.provider)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                  gw.enabled
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {gw.enabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Partial / Full Payment Modal */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handlePaymentSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Record Tuition Payment (Partial or Full)
              </h3>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p>
                Student:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {workspace.students.find((s) => s.id === payingInvoice.studentId)?.name}
                </strong>
              </p>
              <p>
                Remaining Balance:{' '}
                <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {currency}
                  {Math.max(0, payingInvoice.totalAmount - payingInvoice.paidAmount)}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Amount ({currency}) — Enter less than balance for Partial Payment
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, payingInvoice.totalAmount - payingInvoice.paidAmount)}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Gateway / Method
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['bKash', 'Nagad', 'AirTM', 'Cash'] as CoachPulseGateway[]).map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setPayGateway(gw)}
                    className={`py-2 text-xs font-semibold rounded-lg border ${
                      payGateway === gw
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {gw}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Transaction / Desk Reference
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Thermal 80mm / A4 Receipt Modal */}
      {receiptInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Printable Payment Receipt
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setReceiptFormat('thermal')}
                    className={`px-2.5 py-1 rounded font-semibold ${
                      receiptFormat === 'thermal'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Thermal 80mm
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptFormat('a4')}
                    className={`px-2.5 py-1 rounded font-semibold ${
                      receiptFormat === 'a4'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    A4 Format
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptInvoice(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(() => {
              const stu = workspace.students.find((s) => s.id === receiptInvoice.studentId);
              const bat = workspace.batches.find((b) => b.id === receiptInvoice.batchId);
              const due = Math.max(0, receiptInvoice.totalAmount - receiptInvoice.paidAmount);
              return (
                <div
                  className={`mx-auto rounded-lg border border-slate-300 bg-white text-slate-900 p-5 ${
                    receiptFormat === 'thermal' ? 'max-w-[300px] font-mono text-xs' : 'w-full text-sm'
                  }`}
                >
                  <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
                    <p className="font-bold text-base">{tenant.name}</p>
                    <p className="text-[11px] text-slate-600">{tenant.address}</p>
                    <p className="text-[11px] text-slate-600">{tenant.phone}</p>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Receipt #:</span>
                      <span className="font-bold">{receiptInvoice.receiptNo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Student:</span>
                      <span className="font-semibold">{stu?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Student ID:</span>
                      <span>{stu?.studentCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Batch:</span>
                      <span>{bat?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Fee Item:</span>
                      <span>{receiptInvoice.billingLabel}</span>
                    </div>
                  </div>

                  <div className="border-t border-b border-dashed border-slate-300 my-3 py-2.5 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>Total Fee:</span>
                      <span className="tabular-nums">
                        {currency}
                        {receiptInvoice.totalAmount}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Paid Amount:</span>
                      <span className="tabular-nums">
                        {currency}
                        {receiptInvoice.paidAmount}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Remaining Due:</span>
                      <span className="tabular-nums">
                        {currency}
                        {due}
                      </span>
                    </div>
                  </div>

                  {receiptInvoice.payments.length > 0 && (
                    <div className="space-y-1 text-[11px] text-slate-600 mb-3">
                      <p className="font-semibold text-slate-800">Payment History:</p>
                      {receiptInvoice.payments.map((p) => (
                        <div key={p.id} className="flex justify-between">
                          <span>
                            {p.gateway} ({p.reference})
                          </span>
                          <span className="tabular-nums">
                            {currency}
                            {p.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
                    Thank you · Verified by {tenant.name} Accounts
                  </p>
                </div>
              );
            })()}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Printer className="w-3.5 h-3.5" />
                Print {receiptFormat === 'thermal' ? '80mm Thermal' : 'A4'} Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
