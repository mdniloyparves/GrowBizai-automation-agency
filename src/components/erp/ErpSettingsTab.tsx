import { useState } from 'react';
import { Building2, Check, CreditCard, Lock, Plus, UserPlus } from 'lucide-react';
import { scopeByTenant } from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpTeamMember,
  GrowBizErpState,
} from '../../types/growbizErp';

interface ErpSettingsTabProps {
  state: GrowBizErpState;
  tenant: ErpCompanyTenant;
  onUpdateTenantProfile: (
    tenantId: string,
    updates: Partial<Pick<ErpCompanyTenant, 'name' | 'industry' | 'taxId' | 'currency' | 'currencySymbol'>>,
  ) => void;
  onInviteTeamMember: (member: Omit<ErpTeamMember, 'id' | 'tenant_id' | 'status'>) => void;
  onOpenUpgradeModal: () => void;
}

const CURRENCY_SYMBOLS: Record<'USD' | 'EUR' | 'GBP', '$' | '€' | '£'> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function ErpSettingsTab({
  state,
  tenant,
  onUpdateTenantProfile,
  onInviteTeamMember,
  onOpenUpgradeModal,
}: ErpSettingsTabProps) {
  const canEdit = state.role === 'Super Admin' || state.role === 'Company Admin';
  const members = scopeByTenant(state.teamMembers, tenant.tenant_id);

  const [companyName, setCompanyName] = useState(tenant.name);
  const [industry, setIndustry] = useState(tenant.industry);
  const [taxId, setTaxId] = useState(tenant.taxId);
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP'>(tenant.currency);
  const [savedMsg, setSavedMsg] = useState(false);

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<'Company Admin' | 'Staff'>('Staff');
  const [memberDept, setMemberDept] = useState('Operations');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onUpdateTenantProfile(tenant.tenant_id, {
      name: companyName.trim() || tenant.name,
      industry: industry.trim() || tenant.industry,
      taxId: taxId.trim() || tenant.taxId,
      currency,
      currencySymbol: CURRENCY_SYMBOLS[currency],
    });
    setSavedMsg(true);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !memberName.trim() || !memberEmail.trim()) return;
    onInviteTeamMember({
      name: memberName.trim(),
      email: memberEmail.trim(),
      role: memberRole,
      department: memberDept.trim() || 'Operations',
    });
    setMemberName('');
    setMemberEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Workspace Settings &amp; Team Access
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configure company tax identity, currency, and role assignments isolated to{' '}
          <span className="font-mono">{tenant.tenant_id}</span>.
        </p>
      </div>

      {/* Subscription & Plan Billing Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <CreditCard className="w-4 h-4" />
            <span>GrowBiz ERP Subscription</span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {tenant.planTier} Plan — ${tenant.monthlyPrice}/mo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tenant.billingStatus === 'Trialing'
              ? `14-Day Free Trial Active (Trial ends ${tenant.trialEndsAt}). Upgrade anytime via bKash, Nagad, Bank, or AirTM.`
              : 'Active Paid Subscription · Starter ($79), Business ($129), Enterprise ($199) available.'}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onOpenUpgradeModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap self-start sm:self-auto"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Upgrade Plan
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Read-only access: Staff members cannot modify company billing, tax IDs, or workspace
            role assignments.
          </span>
        </div>
      )}

      {/* Company Tenant Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Organization Profile
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Tenant ID: {tenant.tenant_id}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Registered Company Name
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                setSavedMsg(false);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Industry Sector
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={industry}
              onChange={(e) => {
                setIndustry(e.target.value);
                setSavedMsg(false);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tax / VAT / EIN Registration
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={taxId}
              onChange={(e) => {
                setTaxId(e.target.value);
                setSavedMsg(false);
              }}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Base Reporting Currency
            </label>
            <select
              disabled={!canEdit}
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as 'USD' | 'EUR' | 'GBP');
                setSavedMsg(false);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        {canEdit && (
          <div className="flex items-center justify-between pt-2">
            {savedMsg ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                Tenant settings saved
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Save Settings
            </button>
          </div>
        )}
      </form>

      {/* Tenant Team Roster */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Company Users &amp; Roles ({members.length})
          </h2>
        </div>

        {canEdit && (
          <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              type="text"
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Full name"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="email@company.com"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={memberDept}
              onChange={(e) => setMemberDept(e.target.value)}
              placeholder="Department"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as 'Company Admin' | 'Staff')}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              <option value="Staff">Staff</option>
              <option value="Company Admin">Company Admin</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add User
            </button>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((m) => (
            <div key={m.id} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{m.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.email} · {m.department}
                </p>
              </div>
              <div className="text-right text-xs">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {m.role}
                </span>
                <p className="text-slate-500 dark:text-slate-400">{m.status}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
