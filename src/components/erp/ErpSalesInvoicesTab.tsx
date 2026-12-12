import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { ERP_TODAY } from '../../data/growbizErpDefaults';
import {
  exportErpCsv,
  formatMoney,
  printErpSheet,
  scopeByTenant,
} from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpInvoiceLineItem,
  ErpSalesInvoice,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpSalesInvoicesTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onCreateInvoice: (
    invoice: Omit<ErpSalesInvoice, 'id' | 'tenant_id' | 'invoiceNumber'>,
  ) => void;
  onUpdateInvoiceStatus: (
    invoiceId: string,
    status: ErpSalesInvoice['status'],
  ) => void;
}

export function ErpSalesInvoicesTab({
  state,
  tenant,
  onCreateInvoice,
  onUpdateInvoiceStatus,
}: ErpSalesInvoicesTabProps) {
  const sym = tenant.currencySymbol;
  const invoices = scopeByTenant(state.invoices, tenant.tenant_id);
  const inventory = scopeByTenant(state.inventory, tenant.tenant_id);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Due' | 'Overdue'>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<ErpSalesInvoice | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-22');
  const [taxRate, setTaxRate] = useState(8);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [initialStatus, setInitialStatus] = useState<'Paid' | 'Due'>('Due');

  const firstItem = inventory[0];
  const [lineItems, setLineItems] = useState<ErpInvoiceLineItem[]>([
    {
      sku: firstItem?.sku ?? 'CUSTOM-01',
      description: firstItem?.name ?? 'B2B Service Order',
      qty: 2,
      unitPrice: firstItem?.sellingPrice ?? 120,
    },
  ]);

  const subtotal = lineItems.reduce(
    (sum, line) => sum + Math.max(1, line.qty) * Math.max(0, line.unitPrice),
    0,
  );
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
  const taxableBase = Math.max(0, subtotal - safeDiscount);
  const safeTaxRate = Math.max(0, Number(taxRate) || 0);
  const taxAmount = Math.round(taxableBase * (safeTaxRate / 100) * 100) / 100;
  const grandTotal = Math.round((taxableBase + taxAmount) * 100) / 100;

  const totalSales = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalPaid = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const totalDue = invoices
    .filter((i) => i.status !== 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const filtered = invoices.filter((inv) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'Due') return inv.status === 'Due' || inv.status === 'Pending';
    return inv.status === statusFilter;
  });

  const handleOpenCreateForm = () => {
    const baseItem = inventory[0];
    setLineItems([
      {
        sku: baseItem?.sku ?? 'CUSTOM-01',
        description: baseItem?.name ?? 'B2B Service Order',
        qty: 1,
        unitPrice: baseItem?.sellingPrice ?? 120,
      },
    ]);
    setTaxRate(8);
    setDiscountAmount(0);
    setInitialStatus('Due');
    setShowCreateForm(true);
  };

  const handleLineSkuChange = (index: number, sku: string) => {
    const matched = inventory.find((i) => i.sku === sku);
    setLineItems((prev) =>
      prev.map((line, idx) =>
        idx === index
          ? {
              ...line,
              sku: matched?.sku ?? sku,
              description: matched?.name ?? line.description,
              unitPrice: matched?.sellingPrice ?? line.unitPrice,
            }
          : line,
      ),
    );
  };

  const handleAddLine = () => {
    const nextItem = inventory[lineItems.length % Math.max(1, inventory.length)];
    setLineItems((prev) => [
      ...prev,
      {
        sku: nextItem?.sku ?? 'CUSTOM-01',
        description: nextItem?.name ?? 'Additional Line Item',
        qty: 1,
        unitPrice: nextItem?.sellingPrice ?? 100,
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || lineItems.length === 0) return;
    onCreateInvoice({
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim() || 'accounts@client.com',
      issueDate: ERP_TODAY,
      dueDate,
      items: lineItems.map((l) => ({
        ...l,
        qty: Math.max(1, Number(l.qty) || 1),
        unitPrice: Math.max(0, Number(l.unitPrice) || 0),
      })),
      subtotal: Math.round(subtotal * 100) / 100,
      taxRate: safeTaxRate,
      taxAmount,
      discountAmount: Math.round(safeDiscount * 100) / 100,
      totalAmount: grandTotal,
      status: initialStatus,
    });
    setCustomerName('');
    setCustomerEmail('');
    setShowCreateForm(false);
  };

  const handleExport = () => {
    exportErpCsv(
      `${tenant.tenant_id}-sales-invoices.csv`,
      [
        'Invoice #',
        'Customer',
        'Email',
        'Issue Date',
        'Due Date',
        'Subtotal',
        'Discount',
        'Tax',
        'Total',
        'Status',
      ],
      filtered.map((inv) => {
        const invSub =
          inv.subtotal ??
          inv.items.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
        return [
          inv.invoiceNumber,
          inv.customerName,
          inv.customerEmail,
          inv.issueDate,
          inv.dueDate,
          invSub,
          inv.discountAmount ?? 0,
          inv.taxAmount ?? 0,
          inv.totalAmount,
          inv.status === 'Pending' ? 'Due' : inv.status,
        ];
      }),
    );
  };

  const formatDisplayStatus = (status: ErpSalesInvoice['status']) =>
    status === 'Pending' ? 'Due' : status;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Sales &amp; Invoices
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Create itemized invoices with tax &amp; discounts, track Paid/Due status, and export PDF
            statements for {tenant.name}.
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
            onClick={() => (showCreateForm ? setShowCreateForm(false) : handleOpenCreateForm())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {showCreateForm ? 'Close Form' : 'Create Invoice'}
          </button>
        </div>
      </div>

      {/* Paid / Due Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Billed Sales</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(sym, totalSales)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paid Collected</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(sym, totalPaid)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding Due &amp; Overdue</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatMoney(sym, totalDue)}
          </p>
        </div>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Create Customer Invoice ({tenant.name})
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Acme Industrial Partners"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Billing Email
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="ap@acme.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Invoice Line Items
              </span>
              <button
                type="button"
                onClick={handleAddLine}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Line Item
              </button>
            </div>

            {lineItems.map((line, index) => (
              <div
                key={`line-${index}`}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800"
              >
                <div className="md:col-span-5">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Product / SKU
                  </label>
                  <select
                    value={line.sku}
                    onChange={(e) => handleLineSkuChange(index, e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {inventory.map((i) => (
                      <option key={i.id} value={i.sku}>
                        {i.sku} — {i.name} ({formatMoney(sym, i.sellingPrice)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={line.qty}
                    onChange={(e) => {
                      const nextQty = Math.max(1, Number(e.target.value) || 1);
                      setLineItems((prev) =>
                        prev.map((item, idx) =>
                          idx === index ? { ...item, qty: nextQty } : item,
                        ),
                      );
                    }}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Unit Price ({sym})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.unitPrice}
                    onChange={(e) => {
                      const nextPrice = Math.max(0, Number(e.target.value) || 0);
                      setLineItems((prev) =>
                        prev.map((item, idx) =>
                          idx === index ? { ...item, unitPrice: nextPrice } : item,
                        ),
                      );
                    }}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="md:col-span-2 flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-white">
                    {formatMoney(sym, line.qty * line.unitPrice)}
                  </span>
                  {lineItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(index)}
                      aria-label="Remove line item"
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Tax, Discount, Status & Live Summary */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 items-end">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Discount ({sym})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tax (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Status
              </label>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as 'Paid' | 'Due')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="Due">Due (Unpaid)</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
            <div className="md:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-950 px-4 py-3 border border-slate-200 dark:border-slate-800">
              <div className="text-xs space-y-0.5 font-mono tabular-nums">
                <p className="text-slate-500 dark:text-slate-400">
                  Sub: {formatMoney(sym, subtotal)} · Disc: -{formatMoney(sym, safeDiscount)} · Tax:{' '}
                  +{formatMoney(sym, taxAmount)}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Grand Total: {formatMoney(sym, grandTotal)}
                </p>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
              >
                Issue Invoice
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Status Filter */}
      <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {(['ALL', 'Paid', 'Due', 'Overdue'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              statusFilter === status
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {status === 'ALL' ? `All (${invoices.length})` : status}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No invoices match the selected status for {tenant.name}.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Tax / Discount</th>
                <th className="py-3.5 px-4 text-right">Total</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map((inv) => {
                const displayStatus = formatDisplayStatus(inv.status);
                return (
                  <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      <p>{inv.invoiceNumber}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                        Due {inv.dueDate}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {inv.customerName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {inv.customerEmail}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      <span>Tax {inv.taxRate ?? 0}%</span>
                      {inv.discountAmount ? (
                        <span className="ml-2 text-emerald-600 dark:text-emerald-400">
                          -{formatMoney(sym, inv.discountAmount)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(sym, inv.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          inv.status === 'Paid'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : inv.status === 'Overdue'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {displayStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {inv.status !== 'Paid' ? (
                          <button
                            type="button"
                            onClick={() => onUpdateInvoiceStatus(inv.id, 'Paid')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Paid
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUpdateInvoiceStatus(inv.id, 'Due')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            Mark Due
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print/Download PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Printable / Save PDF Invoice Modal */}
      {previewInvoice && (() => {
        const invSub =
          previewInvoice.subtotal ??
          previewInvoice.items.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
        const invDiscount = previewInvoice.discountAmount ?? 0;
        const invTax = previewInvoice.taxAmount ?? 0;
        const invTaxRate = previewInvoice.taxRate ?? 0;
        const invStatusLabel = formatDisplayStatus(previewInvoice.status);
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="erp-print-sheet w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-2xl">
              <div className="erp-no-print flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Invoice {previewInvoice.invoiceNumber} — Print / PDF Ready
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white text-slate-900 p-6 space-y-5 text-xs">
                <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                  <div>
                    <p className="font-display font-bold text-lg text-slate-900">{tenant.name}</p>
                    <p className="text-slate-500">{tenant.industry} · {tenant.country}</p>
                    <p className="text-slate-500">Tax ID: {tenant.taxId}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums space-y-0.5">
                    <p className="font-bold text-sm">{previewInvoice.invoiceNumber}</p>
                    <p className="text-slate-500">Issued: {previewInvoice.issueDate}</p>
                    <p className="text-slate-500">Due: {previewInvoice.dueDate}</p>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded font-semibold ${
                        previewInvoice.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {invStatusLabel}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-slate-500 uppercase tracking-wide text-[10px] font-semibold">
                    Billed To
                  </p>
                  <p className="font-semibold text-sm mt-0.5">{previewInvoice.customerName}</p>
                  <p className="text-slate-600">{previewInvoice.customerEmail}</p>
                </div>

                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Unit Price</th>
                      <th className="py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewInvoice.items.map((line, idx) => (
                      <tr key={`${line.sku}-${idx}`} className="border-b border-slate-100">
                        <td className="py-2.5">
                          <p className="font-medium text-slate-900">{line.description}</p>
                          <p className="text-[11px] font-mono text-slate-500">{line.sku}</p>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{line.qty}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">
                          {formatMoney(sym, line.unitPrice)}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                          {formatMoney(sym, line.qty * line.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="border-t border-slate-200 pt-3 space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatMoney(sym, invSub)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatMoney(sym, invDiscount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({invTaxRate}%)</span>
                    <span>+{formatMoney(sym, invTax)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-slate-900 pt-2 border-t border-slate-200">
                    <span>Total Amount ({invStatusLabel})</span>
                    <span>{formatMoney(sym, previewInvoice.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="erp-no-print flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => printErpSheet()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Download PDF
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
