import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  Loader2,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CURRENCY_SYMBOLS,
  calculateInvoiceSubtotal,
  calculateInvoiceTotal,
} from '../../data/billflowDefaults';
import { parseInvoiceItemsViaServer } from '../../services/billflowService';
import type {
  BillFlowInvoice,
  BillFlowPlan,
  CurrencyCode,
  InvoiceLineItem,
  InvoiceStatus,
} from '../../types/billflow';

interface BillFlowInvoicesViewProps {
  invoices: BillFlowInvoice[];
  activePlan: BillFlowPlan;
  onCreateInvoice: (invoice: BillFlowInvoice) => void;
  onToggleStatus: (invoiceId: string) => void;
  onDeleteInvoice: (invoiceId: string) => void;
  onUpgradePrompt: () => void;
}

export function BillFlowInvoicesView({
  invoices,
  activePlan,
  onCreateInvoice,
  onToggleStatus,
  onDeleteInvoice,
  onUpgradePrompt,
}: BillFlowInvoicesViewProps) {
  const [showCreator, setShowCreator] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [previewInvoice, setPreviewInvoice] = useState<BillFlowInvoice | null>(null);

  // Invoice Creator State
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [dueDate, setDueDate] = useState('2026-12-21');
  const [taxRate, setTaxRate] = useState(8);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notes, setNotes] = useState('Net 14 payment terms.');
  const [items, setItems] = useState<InvoiceLineItem[]>([
    { id: 'new-1', description: 'AI Workflow Consulting', quantity: 1, unitPrice: 1200 },
  ]);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const invoiceLimitReached =
    activePlan.invoicesLimit >= 0 && invoices.length >= activePlan.invoicesLimit;

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.clientName.toLowerCase().includes(q) ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [invoices, searchQuery, statusFilter]);

  const draftSubtotal = items.reduce(
    (s, it) => s + Math.max(0, it.quantity) * Math.max(0, it.unitPrice),
    0,
  );
  const draftTaxable = Math.max(0, draftSubtotal - Math.max(0, discountAmount));
  const draftTotal = draftTaxable + draftTaxable * (Math.max(0, taxRate) / 100);

  const handleAiAutoFill = async () => {
    setAiError(null);
    if (!aiPrompt.trim()) {
      setAiError('Type billing notes first, e.g., "Web design for 10 hours at $50/hr and $100 hosting".');
      return;
    }
    setAiParsing(true);
    try {
      const parsed = await parseInvoiceItemsViaServer(aiPrompt.trim());
      if (parsed.length === 0) {
        setAiError('Could not extract line items from that description. Try including quantities and prices.');
        return;
      }
      setItems(parsed);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to auto-fill line items.');
    } finally {
      setAiParsing(false);
    }
  };

  const handleSaveInvoice = (e: FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;

    const cleanItems = items.filter((it) => it.description.trim().length > 0);
    if (cleanItems.length === 0) return;

    const nextNum = 101 + invoices.length;
    const newInvoice: BillFlowInvoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-2026-${nextNum}`,
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim() || 'billing@client.example.com',
      currency,
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate,
      status: 'Pending',
      taxRate: Math.max(0, taxRate),
      discountAmount: Math.max(0, discountAmount),
      items: cleanItems,
      notes: notes.trim(),
    };

    onCreateInvoice(newInvoice);
    setClientName('');
    setClientEmail('');
    setAiPrompt('');
    setItems([{ id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }]);
    setShowCreator(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Smart Invoice Generator &amp; Manager
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {activePlan.invoicesLimit < 0
              ? 'Unlimited invoices on active plan'
              : `${invoices.length} / ${activePlan.invoicesLimit} invoices used on ${activePlan.name} plan`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (invoiceLimitReached && !showCreator) {
              onUpgradePrompt();
            } else {
              setShowCreator((prev) => !prev);
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          {showCreator
            ? 'Close Creator'
            : invoiceLimitReached
              ? 'Upgrade for More Invoices'
              : 'Create New Invoice'}
        </button>
      </div>

      {/* Invoice Creator Form */}
      {showCreator && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          {/* Natural Language AI Line-Item Auto-Fill */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
              <Sparkles className="w-4 h-4" />
              <span>AI Assistant — Auto-fill items from natural language</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder='e.g. "Web design for 10 hours at $50/hr and $100 hosting"'
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-indigo-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                disabled={aiParsing}
                onClick={() => void handleAiAutoFill()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
              >
                {aiParsing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {aiParsing ? 'Parsing...' : 'Auto-fill items from natural language'}
              </button>
            </div>
            {aiError && <p className="text-xs text-rose-600">{aiError}</p>}
          </div>

          <form onSubmit={handleSaveInvoice} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Acme Ventures Ltd."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client Email
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="ap@acme.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="CAD">CAD (CA$)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Line Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      { id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>
              </div>

              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      placeholder="Service or deliverable description"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, description: e.target.value } : row,
                          ),
                        )
                      }
                      className="col-span-12 sm:col-span-6 px-3 py-2 text-xs rounded-lg border border-slate-200 text-slate-900"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, quantity: Number(e.target.value) || 1 } : row,
                          ),
                        )
                      }
                      className="col-span-4 sm:col-span-2 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, unitPrice: Number(e.target.value) || 0 }
                              : row,
                          ),
                        )
                      }
                      className="col-span-6 sm:col-span-3 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) =>
                          prev.length > 1 ? prev.filter((_, rIdx) => rIdx !== idx) : prev,
                        )
                      }
                      aria-label="Remove line item"
                      className="col-span-2 sm:col-span-1 p-2 text-slate-400 hover:text-rose-500 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Discount ({CURRENCY_SYMBOLS[currency]})
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <div className="text-sm text-slate-700">
                Computed Total:{' '}
                <strong className="font-mono tabular-nums text-lg text-emerald-600">
                  {CURRENCY_SYMBOLS[currency]}
                  {draftTotal.toFixed(2)} {currency}
                </strong>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreator(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
                >
                  Save Invoice
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Invoices Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice # or client..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
            {(['ALL', 'Paid', 'Pending', 'Overdue'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'ALL' ? 'All' : status}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-medium">Invoice #</th>
                <th className="py-3 px-4 font-medium">Client</th>
                <th className="py-3 px-4 font-medium">Due Date</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status (Click to Toggle)</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredInvoices.map((inv) => {
                const total = calculateInvoiceTotal(inv);
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{inv.clientName}</p>
                      <p className="text-xs text-slate-500">{inv.clientEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                      {inv.dueDate}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {CURRENCY_SYMBOLS[inv.currency]}
                      {total.toFixed(2)} {inv.currency}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(inv.id)}
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                          inv.status === 'Paid'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            : inv.status === 'Overdue'
                              ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                              : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                        }`}
                      >
                        {inv.status === 'Paid' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {inv.status}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-md whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          aria-label={`Delete ${inv.invoiceNumber}`}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Printable Invoice Preview Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-preview-title"
        >
          <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between print:hidden">
              <h2
                id="invoice-preview-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                Printable Invoice Preview · {previewInvoice.invoiceNumber}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  aria-label="Close preview"
                  className="p-1.5 text-slate-500 hover:text-slate-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 overflow-y-auto text-slate-900">
              <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200">
                <div>
                  <p className="font-display text-xl font-bold text-slate-900">BillFlow AI</p>
                  <p className="text-xs text-slate-500 mt-0.5">Powered by GrowBizAI</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-slate-900">
                    {previewInvoice.invoiceNumber}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Issued: {previewInvoice.issueDate} · Due: {previewInvoice.dueDate}
                  </p>
                </div>
              </div>

              <div className="flex items-start justify-between gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Billed To</p>
                  <p className="font-semibold text-slate-900 mt-1">{previewInvoice.clientName}</p>
                  <p className="text-xs text-slate-600">{previewInvoice.clientEmail}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-500">Status</p>
                  <p
                    className={`font-semibold mt-1 ${
                      previewInvoice.status === 'Paid'
                        ? 'text-emerald-600'
                        : previewInvoice.status === 'Overdue'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                    }`}
                  >
                    {previewInvoice.status}
                  </p>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Description</th>
                    <th className="py-2 font-medium text-right">Qty</th>
                    <th className="py-2 font-medium text-right">Unit Price</th>
                    <th className="py-2 font-medium text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewInvoice.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-3 font-medium text-slate-900">{it.description}</td>
                      <td className="py-3 text-right font-mono tabular-nums">{it.quantity}</td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {CURRENCY_SYMBOLS[previewInvoice.currency]}
                        {it.unitPrice.toFixed(2)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums font-semibold">
                        {CURRENCY_SYMBOLS[previewInvoice.currency]}
                        {(it.quantity * it.unitPrice).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-4 border-t border-slate-200 flex justify-end">
                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {CURRENCY_SYMBOLS[previewInvoice.currency]}
                      {calculateInvoiceSubtotal(previewInvoice).toFixed(2)}
                    </span>
                  </div>
                  {previewInvoice.discountAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Discount</span>
                      <span className="font-mono tabular-nums">
                        -{CURRENCY_SYMBOLS[previewInvoice.currency]}
                        {previewInvoice.discountAmount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({previewInvoice.taxRate}%)</span>
                    <span className="font-mono tabular-nums">
                      {CURRENCY_SYMBOLS[previewInvoice.currency]}
                      {(
                        Math.max(
                          0,
                          calculateInvoiceSubtotal(previewInvoice) - previewInvoice.discountAmount,
                        ) *
                        (previewInvoice.taxRate / 100)
                      ).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums text-emerald-600">
                      {CURRENCY_SYMBOLS[previewInvoice.currency]}
                      {calculateInvoiceTotal(previewInvoice).toFixed(2)} {previewInvoice.currency}
                    </span>
                  </div>
                </div>
              </div>

              {previewInvoice.notes && (
                <p className="text-xs text-slate-500 pt-3 border-t border-slate-200">
                  Notes: {previewInvoice.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
