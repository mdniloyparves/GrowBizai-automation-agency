import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ERP_PLAN_PRICE_MAP, ERP_SUBSCRIPTION_PLANS } from '../../data/growbizErpDefaults';
import type {
  ErpCompanyTenant,
  ErpPlanTier,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpSuperAdminTabProps {
  state: GrowBizErpState;
  onSelectTenant: (tenantId: string) => void;
  onToggleTenantStatus: (tenantId: string) => void;
  onRegisterCompany: (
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
  ) => void;
  onReviewUpgradeRequest: (requestId: string, decision: 'Approved' | 'Rejected') => void;
}

export function ErpSuperAdminTab({
  state,
  onSelectTenant,
  onToggleTenantStatus,
  onRegisterCompany,
  onReviewUpgradeRequest,
}: ErpSuperAdminTabProps) {
  const [showRegister, setShowRegister] = useState(false);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [country, setCountry] = useState('United States');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD');
  const [taxId, setTaxId] = useState('');
  const [planTier, setPlanTier] = useState<ErpPlanTier>('Starter');
  const [ownerEmail, setOwnerEmail] = useState('');

  if (state.role !== 'Super Admin') {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-white dark:bg-slate-900 p-8 text-center max-w-lg mx-auto mt-8">
        <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
          GrowBizAI Owner Access Only
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Switch to the Super Admin role to view all registered companies, MRR, and upgrade
          approvals.
        </p>
      </div>
    );
  }

  const activePaidTenants = state.tenants.filter(
    (t) => t.status === 'Active' && t.billingStatus === 'Paid',
  );
  const activeTrialTenants = state.tenants.filter(
    (t) => t.status === 'Active' && t.billingStatus === 'Trialing',
  );
  const suspendedTenants = state.tenants.filter((t) => t.status === 'Suspended');
  const paidMrr = activePaidTenants.reduce((sum, t) => sum + t.monthlyPrice, 0);
  const trialPotentialMrr = activeTrialTenants.reduce((sum, t) => sum + t.monthlyPrice, 0);
  const pendingUpgrades = state.upgradeRequests.filter((r) => r.status === 'Pending');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerEmail.trim()) return;
    onRegisterCompany({
      name: name.trim(),
      industry: industry.trim() || 'B2B Operations',
      country: country.trim() || 'International',
      currency,
      taxId: taxId.trim() || `TAX-${Math.floor(100000 + Math.random() * 900000)}`,
      planTier,
      monthlyPrice: ERP_PLAN_PRICE_MAP[planTier],
      ownerEmail: ownerEmail.trim(),
    });
    setName('');
    setIndustry('');
    setOwnerEmail('');
    setShowRegister(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            GrowBizAI Owner Console
          </p>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Super Admin — Registered Companies &amp; SaaS MRR
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Monitor Monthly Recurring Revenue, verify upgrade payments, and activate or suspend
            isolated company workspaces.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRegister((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          {showRegister ? 'Close Form' : 'Register Company Tenant'}
        </button>
      </div>

      {/* Super Admin KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Recurring Revenue (MRR)</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ${paidMrr.toLocaleString()}/mo
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            +${trialPotentialMrr.toLocaleString()}/mo in 14-day trials
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Registered Companies</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {state.tenants.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activePaidTenants.length + activeTrialTenants.length} Active · {suspendedTenants.length}{' '}
            Suspended
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Upgrade Requests</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
            {pendingUpgrades.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            bKash / Nagad / Bank / AirTM verification
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tenant Data Isolation</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            Strict tenant_id Scoping
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Zero cross-company leakage
          </p>
        </div>
      </div>

      {showRegister && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Company Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Solstice Logistics Group"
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
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="admin@solsticelogistics.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Industry
            </label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Freight & Warehousing"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Country
            </label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Currency &amp; Tax ID
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR' | 'GBP')}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="Tax ID"
                className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subscription Plan (14-Day Free Trial)
            </label>
            <select
              value={planTier}
              onChange={(e) => setPlanTier(e.target.value as ErpPlanTier)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {ERP_SUBSCRIPTION_PLANS.map((plan) => (
                <option key={plan.tier} value={plan.tier}>
                  {plan.name} (${plan.monthlyPrice}/mo · 14-day trial)
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Provision Isolated Workspace (14-Day Trial)
            </button>
          </div>
        </form>
      )}

      {/* Plan Upgrade Payment Requests */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Plan Upgrade Payment Requests ({state.upgradeRequests.length})
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Verify transaction IDs before activating paid tiers
          </span>
        </div>

        {state.upgradeRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No upgrade requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Company / Tenant</th>
                  <th className="py-3 px-4">Requested Plan</th>
                  <th className="py-3 px-4">Method &amp; Transaction ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Owner Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {state.upgradeRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {req.companyName}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {req.tenant_id} · {req.requestedAt}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {req.requestedPlan} (${req.amountUsd}/mo)
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {req.paymentMethod}
                      </span>{' '}
                      · <span className="font-mono">{req.transactionId}</span>
                      {req.senderNote ? (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {req.senderNote}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          req.status === 'Approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : req.status === 'Rejected'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {req.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onReviewUpgradeRequest(req.id, 'Approved')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve &amp; Upgrade
                          </button>
                          <button
                            type="button"
                            onClick={() => onReviewUpgradeRequest(req.id, 'Rejected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registered Companies Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Tenant ID</th>
              <th className="py-3.5 px-4">Company</th>
              <th className="py-3.5 px-4">Plan &amp; Billing</th>
              <th className="py-3.5 px-4">Account Status</th>
              <th className="py-3.5 px-4 text-right">Account Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {state.tenants.map((t) => {
              const isSelected = t.tenant_id === state.activeTenantId;
              return (
                <tr key={t.tenant_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {t.tenant_id}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{t.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t.industry} · {t.ownerEmail}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {t.planTier} · ${t.monthlyPrice}/mo
                    </p>
                    <p
                      className={
                        t.billingStatus === 'Paid'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {t.billingStatus === 'Trialing'
                        ? `14-Day Trial (ends ${t.trialEndsAt})`
                        : 'Active Paid'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full ${
                        t.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTenantStatus(t.tenant_id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                          t.status === 'Active'
                            ? 'border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            : 'border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        }`}
                      >
                        {t.status === 'Active' ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTenant(t.tenant_id)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        }`}
                      >
                        {isSelected ? 'Active Workspace' : 'Open Workspace'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
