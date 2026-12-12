import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Receipt,
  ScanLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CURRENCY_SYMBOLS,
  EXPENSE_CATEGORIES,
  SAMPLE_RECEIPT_PRESETS,
} from '../../data/billflowDefaults';
import { scanReceiptViaServer } from '../../services/billflowService';
import type {
  BillFlowExpense,
  BillFlowPlan,
  CurrencyCode,
  ExpenseCategory,
} from '../../types/billflow';

interface BillFlowScannerViewProps {
  expenses: BillFlowExpense[];
  activePlan: BillFlowPlan;
  scansUsedThisMonth: number;
  onRecordScanUsed: () => void;
  onSaveExpense: (expense: BillFlowExpense) => void;
  onDeleteExpense: (id: string) => void;
  onUpgradePrompt: () => void;
}

export function BillFlowScannerView({
  expenses,
  activePlan,
  scansUsedThisMonth,
  onRecordScanUsed,
  onSaveExpense,
  onDeleteExpense,
  onUpgradePrompt,
}: BillFlowScannerViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [receiptText, setReceiptText] = useState(SAMPLE_RECEIPT_PRESETS[0].text);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Editable Review Form
  const [vendor, setVendor] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [totalAmount, setTotalAmount] = useState('');
  const [taxAmount, setTaxAmount] = useState('0');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [category, setCategory] = useState<ExpenseCategory>('Software');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');

  const scanLimitReached =
    activePlan.scansLimit >= 0 && scansUsedThisMonth >= activePlan.scansLimit;

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((e) =>
        categoryFilter === 'ALL' ? true : e.category === categoryFilter,
      ),
    [expenses, categoryFilter],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setScanError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setScanError('Please upload a PNG, JPEG, or WEBP receipt image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setScanError('Image file must be under 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx >= 0) {
        setImagePreviewUrl(result);
        setImageBase64(result.slice(commaIdx + 1));
        setImageMimeType(file.type.toLowerCase());
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunScan = async () => {
    setScanError(null);
    setSavedNotice(null);

    if (scanLimitReached) {
      onUpgradePrompt();
      return;
    }

    if (!imageBase64 && !receiptText.trim()) {
      setScanError('Upload a receipt image or paste/select receipt text first.');
      return;
    }

    setScanning(true);
    try {
      const extracted = await scanReceiptViaServer({
        imageBase64: imageBase64 ?? undefined,
        mimeType: imageMimeType ?? undefined,
        receiptText: receiptText.trim() || undefined,
      });

      setVendor(extracted.vendor);
      setDate(extracted.date);
      setTotalAmount(String(extracted.totalAmount));
      setTaxAmount(String(extracted.taxAmount));
      setCurrency(extracted.currency);
      setCategory(extracted.category);
      onRecordScanUsed();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to extract receipt data.');
    } finally {
      setScanning(false);
    }
  };

  const handleSaveExpense = (e: FormEvent) => {
    e.preventDefault();
    setScanError(null);
    const parsedTotal = Number(totalAmount);
    const parsedTax = Number(taxAmount) || 0;

    if (!vendor.trim() || Number.isNaN(parsedTotal) || parsedTotal <= 0) {
      setScanError('Enter a valid Vendor Name and Total Amount before saving.');
      return;
    }

    const newExpense: BillFlowExpense = {
      id: `exp-${Date.now()}`,
      vendor: vendor.trim(),
      date,
      totalAmount: parsedTotal,
      taxAmount: Math.max(0, parsedTax),
      currency,
      category,
      source: 'AI Scan',
    };

    onSaveExpense(newExpense);
    setSavedNotice(`Saved ${newExpense.vendor} (${CURRENCY_SYMBOLS[currency]}${parsedTotal.toFixed(2)}) to Expenses.`);
    setVendor('');
    setTotalAmount('');
    setTaxAmount('0');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            AI Receipt &amp; Expense Scanner
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Powered by Gemini 2.5 Flash Vision &amp; Structured OCR ·{' '}
            <span className="font-mono tabular-nums font-medium text-indigo-600">
              {activePlan.scansLimit < 0
                ? `${scansUsedThisMonth} scans used (Unlimited)`
                : `${scansUsedThisMonth} / ${activePlan.scansLimit} AI scans used`}
            </span>
          </p>
        </div>
      </div>

      {/* Scanner Input + Review Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Upload / Paste / Sample Presets */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              1. Upload Image or Paste Receipt
            </h2>
            <span className="text-xs text-slate-500">PNG / JPEG / WEBP or Text</span>
          </div>

          {/* Sample Receipt Presets */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600">
              Quick Sample Receipt Presets:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_RECEIPT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setReceiptText(preset.text);
                    setImagePreviewUrl(null);
                    setImageBase64(null);
                    setImageMimeType(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {imagePreviewUrl ? (
            <div className="relative rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              <img
                src={imagePreviewUrl}
                alt="Uploaded receipt preview"
                className="max-h-48 w-full object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setImagePreviewUrl(null);
                  setImageBase64(null);
                  setImageMimeType(null);
                }}
                aria-label="Remove uploaded image"
                className="absolute top-2 right-2 p-1.5 rounded-md bg-white/90 text-slate-700 border border-slate-200 hover:text-rose-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-5 px-4 border border-dashed border-slate-300 hover:border-indigo-500 rounded-lg bg-slate-50/70 hover:bg-indigo-50/30 flex flex-col items-center justify-center gap-1.5 text-xs text-slate-600 transition-colors"
            >
              <ImagePlus className="w-5 h-5 text-indigo-600" />
              <span className="font-semibold text-slate-800">Upload Receipt Image</span>
              <span>PNG, JPEG, or WEBP up to 4 MB</span>
            </button>
          )}

          <div>
            <label
              htmlFor="bf-receipt-text"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Or Paste Raw Receipt / Invoice Text
            </label>
            <textarea
              id="bf-receipt-text"
              rows={5}
              value={receiptText}
              onChange={(e) => setReceiptText(e.target.value)}
              placeholder="Paste receipt text here..."
              className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleRunScan()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors"
          >
            {scanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ScanLine className="w-4 h-4" />
            )}
            {scanning ? 'Extracting with Gemini...' : 'Extract Expense Data with Gemini'}
          </button>

          {scanError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {scanError}
            </p>
          )}
        </section>

        {/* Right: Review, Edit & Save */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                2. Review &amp; Save Extracted Expense
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Verify or edit fields returned by Gemini before posting to your ledger
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          <form onSubmit={handleSaveExpense} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vendor Name *
              </label>
              <input
                type="text"
                required
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g., Amazon Web Services, Inc."
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Expense Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 text-slate-900"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Total Amount *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="196.56"
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                  placeholder="14.56"
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 text-slate-900"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="CAD">CAD</option>
                </select>
              </div>
            </div>

            {savedNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{savedNotice}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
              >
                Save to Expense Ledger
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Expense Ledger Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-indigo-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recorded Expenses ({filteredExpenses.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
            {(['ALL', ...EXPENSE_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-medium">Vendor</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Tax</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-slate-900">{exp.vendor}</p>
                    <p className="text-xs text-slate-500">{exp.source}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                    {exp.date}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                    {exp.category}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                    {CURRENCY_SYMBOLS[exp.currency]}
                    {exp.taxAmount.toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {CURRENCY_SYMBOLS[exp.currency]}
                    {exp.totalAmount.toFixed(2)} {exp.currency}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp.id)}
                      aria-label={`Delete ${exp.vendor}`}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
