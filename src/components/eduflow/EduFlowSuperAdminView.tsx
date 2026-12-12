import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { EDUFLOW_PLANS } from '../../data/eduflowDefaults';
import type {
  EduFlowPlanId,
  GatewayWebhookConfig,
  PaymentGatewayProvider,
  SchoolTenant,
  TenantSubscriptionStatus,
} from '../../types/eduflow';

interface EduFlowSuperAdminViewProps {
  tenants: SchoolTenant[];
  gateways: GatewayWebhookConfig[];
  onUpdateTenantStatus: (tenantId: string, status: TenantSubscriptionStatus) => void;
  onUpdateTenantPlan: (tenantId: string, planId: EduFlowPlanId) => void;
  onSwitchToTenant: (tenantId: string) => void;
  onSaveGateway: (gateway: GatewayWebhookConfig) => void;
}

export function EduFlowSuperAdminView({
  tenants,
  gateways,
  onUpdateTenantStatus,
  onUpdateTenantPlan,
  onSwitchToTenant,
  onSaveGateway,
}: EduFlowSuperAdminViewProps) {
  const [webhookToast, setWebhookToast] = useState('');

  const calculateMrr = () =>
    tenants.reduce((sum, tenant) => {
      if (tenant.subscriptionStatus !== 'Active') return sum;
      const plan = EDUFLOW_PLANS.find((p) => p.id === tenant.planId);
      if (!plan) return sum;
      return sum + (tenant.billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice);
    }, 0);

  const mrr = calculateMrr();
  const activeSchools = tenants.filter((t) => t.subscriptionStatus === 'Active').length;
  const suspendedCount = tenants.filter((t) => t.subscriptionStatus === 'Suspended').length;
  const trialingCount = tenants.filter((t) => t.subscriptionStatus === 'Trialing').length;
  const churnRate =
    tenants.length > 0 ? ((suspendedCount / tenants.length) * 100).toFixed(1) : '0.0';
  const trialConversionRate =
    tenants.length > 0
      ? Math.round((activeSchools / Math.max(1, activeSchools + trialingCount)) * 100)
      : 0;

  const handleTestWebhook = (provider: PaymentGatewayProvider, simulateFail: boolean) => {
    const gateway = gateways.find((g) => g.provider === provider);
    if (!gateway) return;
    const eventName = simulateFail
      ? 'invoice.payment_failed · Auto-Suspend Triggered'
      : 'invoice.payment_succeeded · 200 OK';
    onSaveGateway({
      ...gateway,
      lastEventStatus: eventName,
    });
    setWebhookToast(`${provider}: ${eventName}`);
    window.setTimeout(() => setWebhookToast(''), 2800);
  };

  return (
    <div className="space-y-8">
      {/* Super Admin KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Monthly Recurring Revenue</span>
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            ${mrr.toLocaleString()}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
            ARR Run Rate: ${(mrr * 12).toLocaleString()} USD
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Active Schools</span>
            <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {activeSchools}
            <span className="text-base font-normal text-slate-400">/{tenants.length}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {trialingCount} in 14-day free trial
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Churn / Suspended Rate</span>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {churnRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {suspendedCount} suspended for failed billing
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Trial Conversion Rate</span>
            <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {trialConversionRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            AirTM, bKash &amp; Nagad automated billing
          </p>
        </div>
      </div>

      {/* Multi-Tenant Subscription Management Table */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Multi-Tenant Subscription Billing Engine
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Tenant Schools, Plans &amp; Auto-Suspend Enforcement
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click &quot;Simulate Fail&quot; to test automatic access suspension
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-5 font-medium">Institution</th>
                <th className="py-3 px-4 font-medium">Plan</th>
                <th className="py-3 px-4 font-medium">Gateway</th>
                <th className="py-3 px-4 font-medium">Next Renewal</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Billing Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tenants.map((tenant) => (
                <tr key={tenant.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  <td className="py-4 px-5">
                    <p className="font-semibold text-slate-900 dark:text-white">{tenant.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tenant.country} · {tenant.currency} · {tenant.enrolledCount} students
                    </p>
                  </td>
                  <td className="py-4 px-4">
                    <select
                      value={tenant.planId}
                      onChange={(e) =>
                        onUpdateTenantPlan(tenant.id, e.target.value as EduFlowPlanId)
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    >
                      {EDUFLOW_PLANS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (${p.monthlyPrice}/mo)
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-4 px-4 font-medium text-slate-700 dark:text-slate-300">
                    {tenant.gateway}
                  </td>
                  <td className="py-4 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {tenant.nextRenewalDate}
                  </td>
                  <td className="py-4 px-4 font-semibold">
                    <span
                      className={
                        tenant.subscriptionStatus === 'Active'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tenant.subscriptionStatus === 'Trialing'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }
                    >
                      {tenant.subscriptionStatus}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onSwitchToTenant(tenant.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-medium whitespace-nowrap"
                      >
                        Open Portal
                      </button>
                      {tenant.subscriptionStatus === 'Suspended' ? (
                        <button
                          type="button"
                          onClick={() => onUpdateTenantStatus(tenant.id, 'Active')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Reactivate</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateTenantStatus(tenant.id, 'Suspended')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 font-medium whitespace-nowrap"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>Simulate Fail</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Gateway & Webhook Readiness (AirTM, bKash, Nagad) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Payment Checkout &amp; Webhooks
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AirTM, bKash &amp; Nagad Integration Readiness
            </h2>
          </div>
          {webhookToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              {webhookToast}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {gateways.map((gw) => (
            <div
              key={gw.provider}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {gw.provider}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {gw.enabled ? 'Connected' : 'Disabled'}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="text-slate-500 dark:text-slate-400">Webhook Endpoint</span>
                  <input
                    type="url"
                    value={gw.webhookUrl}
                    onChange={(e) => onSaveGateway({ ...gw, webhookUrl: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                  />
                </label>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 pt-1">
                  <span>Automated Receipts &amp; Webhooks</span>
                  <input
                    type="checkbox"
                    checked={gw.applePayEnabled}
                    onChange={(e) =>
                      onSaveGateway({ ...gw, applePayEnabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-indigo-600"
                  />
                </div>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  Last event: {gw.lastEventStatus}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleTestWebhook(gw.provider, false)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
                >
                  <Play className="w-3 h-3" />
                  <span>Test Success</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTestWebhook(gw.provider, true)}
                  className="py-2 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  Test Fail
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
