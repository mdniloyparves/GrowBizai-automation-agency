import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Minus,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  exportErpCsv,
  formatMoney,
  getStockStatus,
  scopeByTenant,
} from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpInventoryItem,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpInventoryTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onAddInventoryItem: (
    item: Omit<ErpInventoryItem, 'id' | 'tenant_id' | 'updatedAt'>,
  ) => void;
  onUpdateInventoryItem: (
    itemId: string,
    updates: Omit<ErpInventoryItem, 'id' | 'tenant_id' | 'updatedAt'>,
  ) => void;
  onAdjustStock: (itemId: string, delta: number) => void;
}

export function ErpInventoryTab({
  state,
  tenant,
  onAddInventoryItem,
  onUpdateInventoryItem,
  onAdjustStock,
}: ErpInventoryTabProps) {
  const sym = tenant.currencySymbol;
  const items = scopeByTenant(state.inventory, tenant.tenant_id);
  const lowStockItems = items.filter((item) => getStockStatus(item) !== 'In Stock');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LOW'>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General Stock');
  const [warehouseBin, setWarehouseBin] = useState('Aisle A · Bin 01');
  const [unitCost, setUnitCost] = useState(50);
  const [sellingPrice, setSellingPrice] = useState(95);
  const [stockQty, setStockQty] = useState(20);
  const [reorderLevel, setReorderLevel] = useState(8);

  const filtered = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'ALL' ? true : getStockStatus(item) !== 'In Stock';
    return matchesSearch && matchesStatus;
  });

  const openAddForm = () => {
    setEditingItemId(null);
    setSku('');
    setName('');
    setCategory('General Stock');
    setWarehouseBin('Aisle A · Bin 01');
    setUnitCost(50);
    setSellingPrice(95);
    setStockQty(20);
    setReorderLevel(8);
    setFormOpen(true);
  };

  const openEditForm = (item: ErpInventoryItem) => {
    setEditingItemId(item.id);
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setWarehouseBin(item.warehouseBin);
    setUnitCost(item.unitCost);
    setSellingPrice(item.sellingPrice);
    setStockQty(item.stockQty);
    setReorderLevel(item.reorderLevel);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingItemId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    const payload = {
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      category: category.trim() || 'General',
      warehouseBin: warehouseBin.trim() || 'Main Warehouse',
      unitCost: Math.max(0, Number(unitCost) || 0),
      sellingPrice: Math.max(0, Number(sellingPrice) || 0),
      stockQty: Math.max(0, Number(stockQty) || 0),
      reorderLevel: Math.max(0, Number(reorderLevel) || 0),
    };

    if (editingItemId) {
      onUpdateInventoryItem(editingItemId, payload);
    } else {
      onAddInventoryItem(payload);
    }
    closeForm();
  };

  const handleExport = () => {
    exportErpCsv(
      `${tenant.tenant_id}-inventory.csv`,
      [
        'SKU',
        'Product Name',
        'Category',
        'Bin',
        'Buy Price',
        'Sell Price',
        'Stock Qty',
        'Reorder Level',
        'Status',
      ],
      filtered.map((item) => [
        item.sku,
        item.name,
        item.category,
        item.warehouseBin,
        item.unitCost,
        item.sellingPrice,
        item.stockQty,
        item.reorderLevel,
        getStockStatus(item),
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Inventory &amp; Stock Control
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add or edit products with buy/sell pricing, stock levels, and low-stock alerts isolated
            to {tenant.name} ({tenant.tenant_id}).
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
            onClick={() => (formOpen && !editingItemId ? closeForm() : openAddForm())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {formOpen && !editingItemId ? 'Close Form' : 'Add Product'}
          </button>
        </div>
      </div>

      {/* Low Stock Red Alert Banner */}
      {lowStockItems.length > 0 && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-200">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-rose-600 text-white shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
            <span>
              <strong className="font-semibold">
                {lowStockItems.length} Low / Out-of-Stock Alert{lowStockItems.length > 1 ? 's' : ''}
              </strong>{' '}
              in {tenant.name}: {lowStockItems.map((i) => `${i.name} (${i.stockQty})`).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'LOW' ? 'ALL' : 'LOW')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap self-start sm:self-auto"
          >
            {statusFilter === 'LOW' ? 'Show All SKUs' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      {/* Add / Edit Product Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {editingItemId ? `Edit Product (${sku})` : 'Add New Product to Catalog'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close product form"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                SKU *
              </label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU-1042"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Precision Servo Drive Unit"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Warehouse Bin
              </label>
              <input
                type="text"
                value={warehouseBin}
                onChange={(e) => setWarehouseBin(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Buy Price ({sym})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitCost}
                onChange={(e) => setUnitCost(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Sell Price ({sym})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Stock Qty
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stockQty}
                  onChange={(e) => setStockQty(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Low Stock At
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {editingItemId ? 'Save Product Changes' : 'Save Product to Inventory'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SKU, product name, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Products ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('LOW')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${
              statusFilter === 'LOW'
                ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Low Stock Alerts ({lowStockItems.length})
          </button>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No inventory products match your current filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Product &amp; Bin</th>
                <th className="py-3.5 px-4 text-right">Buy Price</th>
                <th className="py-3.5 px-4 text-right">Sell Price</th>
                <th className="py-3.5 px-4">Stock Qty</th>
                <th className="py-3.5 px-4">Stock Alert</th>
                <th className="py-3.5 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map((item) => {
                const status = getStockStatus(item);
                const isAlert = status !== 'In Stock';
                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.category} · {item.warehouseBin}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatMoney(sym, item.unitCost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(sym, item.sellingPrice)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, -1)}
                          aria-label={`Decrease stock for ${item.name}`}
                          className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className={`font-mono tabular-nums font-bold w-8 text-center ${
                            isAlert
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.stockQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, 1)}
                          aria-label={`Increase stock for ${item.name}`}
                          className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isAlert ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800">
                          <AlertTriangle className="w-3 h-3" />
                          {status} (Min {item.reorderLevel})
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70">
                          In Stock
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
