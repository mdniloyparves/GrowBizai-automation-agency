import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Menu,
  Receipt,
  Rocket,
  ScanLine,
  X,
} from 'lucide-react';
import { BillFlowBillingView } from '../components/billflow/BillFlowBillingView';
import { BillFlowDashboardView } from '../components/billflow/BillFlowDashboardView';
import { BillFlowInvoicesView } from '../components/billflow/BillFlowInvoicesView';
import { BillFlowLandingView } from '../components/billflow/BillFlowLandingView';
import { BillFlowReportsView } from '../components/billflow/BillFlowReportsView';
import { BillFlowScannerView } from '../components/billflow/BillFlowScannerView';
import { BILLFLOW_PLANS } from '../data/billflowDefaults';
import { loadBillFlowState, saveBillFlowState } from '../services/billflowService';
import type {
  BillFlowBillingCycle,
  BillFlowExpense,
  BillFlowInsights,
  BillFlowInvoice,
  BillFlowPlan,
  BillFlowTab,
  BillFlowWorkspaceState,
  InvoiceStatus,
} from '../types/billflow';

const NAV_ITEMS: Array<{ id: BillFlowTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'landing', label: 'Overview & Pricing', icon: Rocket },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'scanner', label: 'AI Expense Scanner', icon: ScanLine },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'billing', label: 'Subscription / Billing', icon: CreditCard },
];

export function BillFlowPage() {
  const [workspace, setWorkspace] = useState<BillFlowWorkspaceState>(() => loadBillFlowState());
  const [activeTab, setActiveTab] = useState<BillFlowTab>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [upgradeModalPlan, setUpgradeModalPlan] = useState<BillFlowPlan | null>(null);
  const [upgradeSuccess, setUpgradeSuccess] = useState(false);

  useEffect(() => {
    saveBillFlowState(workspace);
  }, [workspace]);

  const activePlan =
    BILLFLOW_PLANS.find((p) => p.id === workspace.activePlanId) ?? BILLFLOW_PLANS[0];

  const handleChangeCycle = (billingCycle: BillFlowBillingCycle) => {
    setWorkspace((prev) => ({ ...prev, billingCycle }));
  };

  const handleConfirmUpgrade = () => {
    if (!upgradeModalPlan) return;
    setWorkspace((prev) => ({
      ...prev,
      activePlanId: upgradeModalPlan.id,
    }));
    setUpgradeSuccess(true);
  };

  const handleCreateInvoice = (invoice: BillFlowInvoice) => {
    setWorkspace((prev) => ({
      ...prev,
      invoices: [invoice, ...prev.invoices],
    }));
  };

  const handleToggleInvoiceStatus = (invoiceId: string) => {
    const order: InvoiceStatus[] = ['Pending', 'Paid', 'Overdue'];
    setWorkspace((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextStatus = order[(order.indexOf(inv.status) + 1) % order.length];
        return { ...inv, status: nextStatus };
      }),
    }));
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((inv) => inv.id !== invoiceId),
    }));
  };

  const handleSaveExpense = (expense: BillFlowExpense) => {
    setWorkspace((prev) => ({
      ...prev,
      expenses: [expense, ...prev.expenses],
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((exp) => exp.id !== id),
    }));
  };

  const handleRecordScanUsed = () => {
    setWorkspace((prev) => ({
      ...prev,
      scansUsedThisMonth: prev.scansUsedThisMonth + 1,
    }));
  };

  const handleSaveInsights = (insights: BillFlowInsights) => {
    setWorkspace((prev) => ({ ...prev, insights }));
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* Deep Slate / Navy Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-slate-900 text-slate-200 p-5 border-r border-slate-800">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-white leading-none">
                BillFlow AI
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">by GrowBizAI</p>
            </div>
          </div>

          <nav className="space-y-1" aria-label="BillFlow AI navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="rounded-lg bg-slate-800/70 border border-slate-700/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{activePlan.name} Plan</span>
              <span className="font-mono tabular-nums text-emerald-400">
                {workspace.scansUsedThisMonth}/
                {activePlan.scansLimit < 0 ? '∞' : activePlan.scansLimit} scans
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="w-full py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-md transition-colors"
            >
              Manage Plan
            </button>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to GrowBizAI
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 bg-white/95 backdrop-blur-md flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle BillFlow navigation"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-semibold text-slate-900 whitespace-nowrap">BillFlow AI</span>
              <span className="text-slate-400">/</span>
              <span className="text-slate-600 truncate">{activeNavMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'scanner' ? 'invoices' : 'scanner')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <ScanLine className="w-3.5 h-3.5" />
              {activeTab === 'scanner' ? 'Invoices' : 'AI Receipt Scanner'}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-slate-900 text-slate-200 p-4 space-y-1 border-b border-slate-800 print:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to GrowBizAI
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'landing' && (
            <BillFlowLandingView
              activePlanId={workspace.activePlanId}
              billingCycle={workspace.billingCycle}
              onChangeBillingCycle={handleChangeCycle}
              onLaunchDemo={() => setActiveTab('dashboard')}
              onOpenUpgradeModal={(plan) => {
                setUpgradeSuccess(false);
                setUpgradeModalPlan(plan);
              }}
            />
          )}

          {activeTab === 'dashboard' && (
            <BillFlowDashboardView
              invoices={workspace.invoices}
              expenses={workspace.expenses}
              onGoToInvoices={() => setActiveTab('invoices')}
              onGoToScanner={() => setActiveTab('scanner')}
            />
          )}

          {activeTab === 'invoices' && (
            <BillFlowInvoicesView
              invoices={workspace.invoices}
              activePlan={activePlan}
              onCreateInvoice={handleCreateInvoice}
              onToggleStatus={handleToggleInvoiceStatus}
              onDeleteInvoice={handleDeleteInvoice}
              onUpgradePrompt={() => setActiveTab('billing')}
            />
          )}

          {activeTab === 'scanner' && (
            <BillFlowScannerView
              expenses={workspace.expenses}
              activePlan={activePlan}
              scansUsedThisMonth={workspace.scansUsedThisMonth}
              onRecordScanUsed={handleRecordScanUsed}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
              onUpgradePrompt={() => setActiveTab('billing')}
            />
          )}

          {activeTab === 'reports' && (
            <BillFlowReportsView
              invoices={workspace.invoices}
              expenses={workspace.expenses}
              savedInsights={workspace.insights}
              onSaveInsights={handleSaveInsights}
            />
          )}

          {activeTab === 'billing' && (
            <BillFlowBillingView
              activePlanId={workspace.activePlanId}
              billingCycle={workspace.billingCycle}
              invoicesCount={workspace.invoices.length}
              scansUsed={workspace.scansUsedThisMonth}
              onChangeBillingCycle={handleChangeCycle}
              onOpenUpgradeModal={(plan) => {
                setUpgradeSuccess(false);
                setUpgradeModalPlan(plan);
              }}
            />
          )}
        </main>
      </div>

      {/* Upgrade Plan Modal Simulation */}
      {upgradeModalPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="billflow-upgrade-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="billflow-upgrade-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {upgradeSuccess ? 'Plan Updated' : `Upgrade to BillFlow ${upgradeModalPlan.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setUpgradeModalPlan(null)}
                aria-label="Close upgrade modal"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {upgradeSuccess ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {upgradeModalPlan.name} Plan Activated
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        Your workspace quotas for invoices and AI receipt scans have been updated
                        immediately.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeModalPlan(null);
                        setActiveTab('dashboard');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                    >
                      Open Dashboard
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        BillFlow {upgradeModalPlan.name} ({workspace.billingCycle === 'YEARLY' ? 'Annual' : 'Monthly'})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{upgradeModalPlan.tagline}</p>
                    </div>
                    <p className="font-mono tabular-nums text-lg font-bold text-indigo-600 shrink-0">
                      $
                      {workspace.billingCycle === 'YEARLY'
                        ? upgradeModalPlan.yearlyPrice
                        : upgradeModalPlan.monthlyPrice}
                      /mo
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setUpgradeModalPlan(null)}
                      className="px-4 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmUpgrade}
                      className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
                    >
                      Confirm Plan Switch
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
