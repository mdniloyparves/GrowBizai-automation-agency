import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Building2,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ErpDashboardTab } from '../components/erp/ErpDashboardTab';
import { ErpExpensesTab } from '../components/erp/ErpExpensesTab';
import { ErpHrPayrollTab } from '../components/erp/ErpHrPayrollTab';
import { ErpInventoryTab } from '../components/erp/ErpInventoryTab';
import { ErpSalesInvoicesTab } from '../components/erp/ErpSalesInvoicesTab';
import { ErpSettingsTab } from '../components/erp/ErpSettingsTab';
import { ErpSuperAdminTab } from '../components/erp/ErpSuperAdminTab';
import { ErpUpgradeModal } from '../components/erp/ErpUpgradeModal';
import {
  ERP_PLAN_PRICE_MAP,
  ERP_SUBSCRIPTION_PLANS,
  ERP_TODAY,
} from '../data/growbizErpDefaults';
import {
  loadGrowBizErpState,
  resetGrowBizErpState,
  saveGrowBizErpState,
} from '../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpEmployeePayroll,
  ErpExpense,
  ErpInventoryItem,
  ErpNavPage,
  ErpPaymentMethod,
  ErpPlanTier,
  ErpRole,
  ErpSalesInvoice,
  ErpTeamMember,
  ErpUpgradeRequest,
  GrowBizErpState,
} from '../types/growbizErp';

const SIDEBAR_ITEMS: Array<{
  id: ErpNavPage;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'sales', label: 'Sales & Invoices', icon: FileSpreadsheet },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'hr-payroll', label: 'HR & Payroll', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const CURRENCY_MAP: Record<'USD' | 'EUR' | 'GBP', '$' | '€' | '£'> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function GrowBizErpPage() {
  const [state, setState] = useState<GrowBizErpState>(() => loadGrowBizErpState());
  const [activePage, setActivePage] = useState<ErpNavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  // Register Company Modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regIndustry, setRegIndustry] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCurrency, setRegCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD');
  const [regPlan, setRegPlan] = useState<ErpPlanTier>('Starter');

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [state.theme]);

  useEffect(() => {
    saveGrowBizErpState(state);
  }, [state]);

  const activeTenant =
    state.tenants.find((t) => t.tenant_id === state.activeTenantId) ?? state.tenants[0];

  const handleRoleChange = (nextRole: ErpRole) => {
    setState((prev) => ({ ...prev, role: nextRole }));
    if (nextRole !== 'Super Admin' && activePage === 'super-admin') {
      setActivePage('dashboard');
    }
  };

  const handleRegisterCompany = (
    company: Omit<
      ErpCompanyTenant,
      | 'tenant_id'
      | 'currencySymbol'
      | 'fiscalYearStart'
      | 'billingStatus'
      | 'trialEndsAt'
      | 'status'
      | 'createdAt'
    >,
  ) => {
    const slug = company.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 18);
    const tenantId = `tenant-${slug || 'org'}-${String(Date.now()).slice(-4)}`;
    const newTenant: ErpCompanyTenant = {
      tenant_id: tenantId,
      ...company,
      currencySymbol: CURRENCY_MAP[company.currency],
      fiscalYearStart: 'January',
      billingStatus: 'Trialing',
      trialEndsAt: '2026-12-22',
      status: 'Active',
      createdAt: ERP_TODAY,
    };
    const adminMember: ErpTeamMember = {
      id: `tm-${Date.now()}`,
      tenant_id: tenantId,
      name: `${company.name} Admin`,
      email: company.ownerEmail,
      role: 'Company Admin',
      department: 'Executive',
      status: 'Active',
    };
    setState((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
      teamMembers: [adminMember, ...prev.teamMembers],
      activeTenantId: tenantId,
    }));
    setActivePage('dashboard');
  };

  const handleQuickRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim()) return;
    handleRegisterCompany({
      name: regName.trim(),
      industry: regIndustry.trim() || 'B2B Operations',
      country: 'International',
      currency: regCurrency,
      taxId: `REG-${Math.floor(100000 + Math.random() * 900000)}`,
      planTier: regPlan,
      monthlyPrice: ERP_PLAN_PRICE_MAP[regPlan],
      ownerEmail: regEmail.trim(),
    });
    setRegName('');
    setRegIndustry('');
    setRegEmail('');
    setRegisterOpen(false);
  };

  const handleAddInventoryItem = (
    item: Omit<ErpInventoryItem, 'id' | 'tenant_id' | 'updatedAt'>,
  ) => {
    setState((prev) => ({
      ...prev,
      inventory: [
        {
          id: `invt-${Date.now()}`,
          tenant_id: activeTenant.tenant_id,
          ...item,
          updatedAt: ERP_TODAY,
        },
        ...prev.inventory,
      ],
    }));
  };

  const handleUpdateInventoryItem = (
    itemId: string,
    updates: Omit<ErpInventoryItem, 'id' | 'tenant_id' | 'updatedAt'>,
  ) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) =>
        item.id === itemId && item.tenant_id === activeTenant.tenant_id
          ? {
              ...item,
              ...updates,
              updatedAt: ERP_TODAY,
            }
          : item,
      ),
    }));
  };

  const handleAdjustStock = (itemId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) =>
        item.id === itemId && item.tenant_id === activeTenant.tenant_id
          ? {
              ...item,
              stockQty: Math.max(0, item.stockQty + delta),
              updatedAt: ERP_TODAY,
            }
          : item,
      ),
    }));
  };

  const handleCreateInvoice = (
    invoice: Omit<ErpSalesInvoice, 'id' | 'tenant_id' | 'invoiceNumber'>,
  ) => {
    const prefix = activeTenant.name
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'ERP';
    const invNum = `INV-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    setState((prev) => ({
      ...prev,
      invoices: [
        {
          id: `sinv-${Date.now()}`,
          tenant_id: activeTenant.tenant_id,
          invoiceNumber: invNum,
          ...invoice,
        },
        ...prev.invoices,
      ],
      inventory: prev.inventory.map((invItem) => {
        if (invItem.tenant_id !== activeTenant.tenant_id) return invItem;
        const soldLine = invoice.items.find((l) => l.sku === invItem.sku);
        if (!soldLine) return invItem;
        return {
          ...invItem,
          stockQty: Math.max(0, invItem.stockQty - soldLine.qty),
          updatedAt: ERP_TODAY,
        };
      }),
    }));
  };

  const handleUpdateInvoiceStatus = (
    invoiceId: string,
    status: ErpSalesInvoice['status'],
  ) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) =>
        inv.id === invoiceId && inv.tenant_id === activeTenant.tenant_id
          ? { ...inv, status }
          : inv,
      ),
    }));
  };

  const handleAddExpense = (
    expense: Omit<ErpExpense, 'id' | 'tenant_id' | 'reference' | 'status'>,
  ) => {
    setState((prev) => ({
      ...prev,
      expenses: [
        {
          id: `exp-${Date.now()}`,
          tenant_id: activeTenant.tenant_id,
          reference: `EXP-${Math.floor(1000 + Math.random() * 9000)}`,
          status: prev.role === 'Staff' ? 'Pending' : 'Approved',
          ...expense,
        },
        ...prev.expenses,
      ],
    }));
  };

  const handleApproveExpense = (expenseId: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((exp) =>
        exp.id === expenseId && exp.tenant_id === activeTenant.tenant_id
          ? { ...exp, status: 'Approved' }
          : exp,
      ),
    }));
  };

  const handleAddEmployee = (
    emp: Omit<ErpEmployeePayroll, 'id' | 'tenant_id' | 'employeeCode' | 'payStatus'>,
  ) => {
    setState((prev) => ({
      ...prev,
      payroll: [
        {
          id: `pay-${Date.now()}`,
          tenant_id: activeTenant.tenant_id,
          employeeCode: `EMP-${Math.floor(400 + Math.random() * 599)}`,
          payStatus: 'Scheduled',
          ...emp,
        },
        ...prev.payroll,
      ],
    }));
  };

  const handleTogglePayrollPaid = (employeeId: string) => {
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((emp) =>
        emp.id === employeeId && emp.tenant_id === activeTenant.tenant_id
          ? {
              ...emp,
              payStatus: emp.payStatus === 'Paid' ? 'Scheduled' : 'Paid',
              lastPaidDate: emp.payStatus === 'Paid' ? undefined : ERP_TODAY,
            }
          : emp,
      ),
    }));
  };

  const handlePayAllScheduled = () => {
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((emp) =>
        emp.tenant_id === activeTenant.tenant_id && emp.payStatus === 'Scheduled'
          ? {
              ...emp,
              payStatus: 'Paid',
              lastPaidDate: ERP_TODAY,
            }
          : emp,
      ),
    }));
  };

  const handleUpdateTenantProfile = (
    tenantId: string,
    updates: Partial<
      Pick<ErpCompanyTenant, 'name' | 'industry' | 'taxId' | 'currency' | 'currencySymbol'>
    >,
  ) => {
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.tenant_id === tenantId ? { ...t, ...updates } : t,
      ),
    }));
  };

  const handleInviteTeamMember = (
    member: Omit<ErpTeamMember, 'id' | 'tenant_id' | 'status'>,
  ) => {
    setState((prev) => ({
      ...prev,
      teamMembers: [
        {
          id: `tm-${Date.now()}`,
          tenant_id: activeTenant.tenant_id,
          status: 'Active',
          ...member,
        },
        ...prev.teamMembers,
      ],
    }));
  };

  const handleSubmitUpgradeRequest = (payload: {
    requestedPlan: ErpPlanTier;
    amountUsd: number;
    paymentMethod: ErpPaymentMethod;
    transactionId: string;
    senderNote?: string;
  }) => {
    const req: ErpUpgradeRequest = {
      id: `upg-${Date.now()}`,
      tenant_id: activeTenant.tenant_id,
      companyName: activeTenant.name,
      requestedPlan: payload.requestedPlan,
      amountUsd: payload.amountUsd,
      paymentMethod: payload.paymentMethod,
      transactionId: payload.transactionId,
      senderNote: payload.senderNote,
      requestedBy: activeTenant.ownerEmail,
      requestedAt: ERP_TODAY,
      status: 'Pending',
    };
    setState((prev) => ({
      ...prev,
      upgradeRequests: [req, ...prev.upgradeRequests],
    }));
  };

  const handleReviewUpgradeRequest = (
    requestId: string,
    decision: 'Approved' | 'Rejected',
  ) => {
    setState((prev) => {
      if (prev.role !== 'Super Admin') return prev;
      const target = prev.upgradeRequests.find((r) => r.id === requestId);
      if (!target || target.status !== 'Pending') return prev;
      return {
        ...prev,
        upgradeRequests: prev.upgradeRequests.map((r) =>
          r.id === requestId ? { ...r, status: decision } : r,
        ),
        tenants:
          decision === 'Approved'
            ? prev.tenants.map((t) =>
                t.tenant_id === target.tenant_id
                  ? {
                      ...t,
                      planTier: target.requestedPlan,
                      monthlyPrice: ERP_PLAN_PRICE_MAP[target.requestedPlan],
                      billingStatus: 'Paid',
                      status: 'Active',
                    }
                  : t,
              )
            : prev.tenants,
      };
    });
  };

  const isSuspendedBlocked =
    activeTenant.status === 'Suspended' && state.role !== 'Super Admin';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto h-full px-6 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
              aria-label="Toggle sidebar menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              GrowBiz ERP
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActivePage('inventory')}
              className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Inventory
            </button>
            <button
              type="button"
              onClick={() => setActivePage('sales')}
              className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Invoices
            </button>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              GrowBizAI Products
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {activeTenant.planTier} (${activeTenant.monthlyPrice}/mo)
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Company
            </button>
          </div>
        </div>
      </header>

      {/* Tenant & RBAC Context Bar below Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
              <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Workspace:</span>
              <select
                value={activeTenant.tenant_id}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, activeTenantId: e.target.value }))
                }
                aria-label="Switch isolated company tenant"
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-semibold"
              >
                {state.tenants.map((t) => (
                  <option key={t.tenant_id} value={t.tenant_id}>
                    {t.name} ({t.tenant_id})
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
              <span>Role:</span>
              <select
                value={state.role}
                onChange={(e) => handleRoleChange(e.target.value as ErpRole)}
                aria-label="Switch active ERP user role"
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-semibold"
              >
                <option value="Super Admin">Super Admin (GrowBizAI Owner)</option>
                <option value="Company Admin">Company Admin</option>
                <option value="Staff">Staff</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {state.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  Dark Mode
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setState(resetGrowBizErpState())}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </div>

      {/* Main Sidebar + Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 flex gap-6 items-start">
        {/* Left Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'block fixed inset-y-16 left-0 z-40 w-64 shadow-2xl' : 'hidden'
          } lg:block lg:static lg:w-[250px] shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1`}
        >
          <div className="px-3 py-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {activeTenant.name}
            </p>
            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {activeTenant.tenant_id}
            </p>
          </div>

          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {state.role === 'Super Admin' && (
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setActivePage('super-admin');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors text-left ${
                  activePage === 'super-admin'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">Super Admin (All Tenants)</span>
              </button>
            </div>
          )}
        </aside>

        {/* Active Module Content */}
        <main className="flex-1 min-w-0">
          {isSuspendedBlocked ? (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-white dark:bg-slate-900 p-8 text-center max-w-xl mx-auto mt-8 space-y-3">
              <AlertTriangle className="w-10 h-10 text-rose-600 dark:text-rose-400 mx-auto" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Workspace Suspended ({activeTenant.name})
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Access for <span className="font-mono">{activeTenant.tenant_id}</span> is currently
                suspended. Switch to another active company or switch role to Super Admin to
                reactivate.
              </p>
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <ErpDashboardTab
                  state={state}
                  tenant={activeTenant}
                  onNavigate={setActivePage}
                />
              )}
              {activePage === 'inventory' && (
                <ErpInventoryTab
                  state={state}
                  tenant={activeTenant}
                  onAddInventoryItem={handleAddInventoryItem}
                  onUpdateInventoryItem={handleUpdateInventoryItem}
                  onAdjustStock={handleAdjustStock}
                />
              )}
              {activePage === 'sales' && (
                <ErpSalesInvoicesTab
                  state={state}
                  tenant={activeTenant}
                  onCreateInvoice={handleCreateInvoice}
                  onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
                />
              )}
              {activePage === 'expenses' && (
                <ErpExpensesTab
                  state={state}
                  tenant={activeTenant}
                  onAddExpense={handleAddExpense}
                  onApproveExpense={handleApproveExpense}
                />
              )}
              {activePage === 'hr-payroll' && (
                <ErpHrPayrollTab
                  state={state}
                  tenant={activeTenant}
                  onAddEmployee={handleAddEmployee}
                  onTogglePaid={handleTogglePayrollPaid}
                  onPayAllScheduled={handlePayAllScheduled}
                />
              )}
              {activePage === 'settings' && (
                <ErpSettingsTab
                  key={activeTenant.tenant_id}
                  state={state}
                  tenant={activeTenant}
                  onUpdateTenantProfile={handleUpdateTenantProfile}
                  onInviteTeamMember={handleInviteTeamMember}
                  onOpenUpgradeModal={() => setUpgradeOpen(true)}
                />
              )}
              {activePage === 'super-admin' && state.role === 'Super Admin' && (
                <ErpSuperAdminTab
                  state={state}
                  onSelectTenant={(tenantId) => {
                    setState((prev) => ({ ...prev, activeTenantId: tenantId }));
                    setActivePage('dashboard');
                  }}
                  onToggleTenantStatus={(tenantId) =>
                    setState((prev) => ({
                      ...prev,
                      tenants: prev.tenants.map((t) =>
                        t.tenant_id === tenantId
                          ? { ...t, status: t.status === 'Active' ? 'Suspended' : 'Active' }
                          : t,
                      ),
                    }))
                  }
                  onRegisterCompany={handleRegisterCompany}
                  onReviewUpgradeRequest={handleReviewUpgradeRequest}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Quick Company Onboarding Modal */}
      {registerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickRegisterSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Register Isolated Company Workspace
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Company Name
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g., Horizon Precision Systems"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Industry
              </label>
              <input
                type="text"
                value={regIndustry}
                onChange={(e) => setRegIndustry(e.target.value)}
                placeholder="Wholesale & Distribution"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Company Admin Email
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="admin@horizon.io"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Base Currency
                </label>
                <select
                  value={regCurrency}
                  onChange={(e) => setRegCurrency(e.target.value as 'USD' | 'EUR' | 'GBP')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Plan (14-Day Free Trial)
                </label>
                <select
                  value={regPlan}
                  onChange={(e) => setRegPlan(e.target.value as ErpPlanTier)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {ERP_SUBSCRIPTION_PLANS.map((plan) => (
                    <option key={plan.tier} value={plan.tier}>
                      {plan.name} (${plan.monthlyPrice}/mo)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Start 14-Day Free Trial
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subscription Plans & Upgrade Request Modal */}
      <ErpUpgradeModal
        key={`${activeTenant.tenant_id}-${upgradeOpen ? 'open' : 'closed'}`}
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        tenant={activeTenant}
        role={state.role}
        upgradeRequests={state.upgradeRequests}
        onSubmitUpgradeRequest={handleSubmitUpgradeRequest}
      />
    </div>
  );
}
