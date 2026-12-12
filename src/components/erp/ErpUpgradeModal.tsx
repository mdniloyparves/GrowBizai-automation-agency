import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { ERP_SUBSCRIPTION_PLANS } from '../../data/growbizErpDefaults';
import { scopeByTenant } from '../../services/growbizErpService';
import type {
  ErpCompanyTenant,
  ErpPaymentMethod,
  ErpPlanTier,
  ErpRole,
  ErpUpgradeRequest,
} from '../../types/growbizErp';

interface ErpUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenant: ErpCompanyTenant;
  role: ErpRole;
  upgradeRequests: ErpUpgradeRequest[];
  onSubmitUpgradeRequest: (payload: {
    requestedPlan: ErpPlanTier;
    amountUsd: number;
    paymentMethod: ErpPaymentMethod;
    transactionId: string;
    senderNote?: string;
  }) => void;
}

const PAYMENT_INSTRUCTIONS: Record<ErpPaymentMethod, string> = {
  bKash: 'bKash Payment: +8801571236697 (Reference: Tenant ID)',
  Nagad: 'Nagad Payment: +8801571236697 (Reference: Tenant ID)',
  Bank: 'Bank Wire / ACH: GrowBizAI LLC · Routing 021000021 · Acct 8842019482',
  AirTM: 'AirTM Direct Transfer: mdniloyparves76@gmail.com (USD Instant Settlement)',
};

export function ErpUpgradeModal({
  isOpen,
  onClose,
  tenant,
  role,
  upgradeRequests,
  onSubmitUpgradeRequest,
}: ErpUpgradeModalProps) {
  const canRequestUpgrade = role === 'Company Admin' || role === 'Super Admin';
  const tenantRequests = scopeByTenant(upgradeRequests, tenant.tenant_id);

  const [selectedPlan, setSelectedPlan] = useState<ErpPlanTier>(
    tenant.planTier === 'Starter' ? 'Business' : 'Enterprise',
  );
  const [paymentMethod, setPaymentMethod] = useState<ErpPaymentMethod>('bKash');
  const [transactionId, setTransactionId] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const chosenPlanObj =
    ERP_SUBSCRIPTION_PLANS.find((p) => p.tier === selectedPlan) ?? ERP_SUBSCRIPTION_PLANS[1];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRequestUpgrade || !transactionId.trim()) return;
    onSubmitUpgradeRequest({
      requestedPlan: chosenPlanObj.tier,
      amountUsd: chosenPlanObj.monthlyPrice,
      paymentMethod,
      transactionId: transactionId.trim(),
      senderNote: senderNote.trim() || undefined,
    });
    setSubmittedNotice(
      `Upgrade request to ${chosenPlanObj.name} ($${chosenPlanObj.monthlyPrice}/mo) via ${paymentMethod} (${transactionId.trim()}) submitted for Super Admin approval.`,
    );
    setTransactionId('');
    setSenderNote('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 space-y-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>14-Day Free Trial · Flexible B2B SaaS Billing</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Subscription Plans &amp; Upgrade — {tenant.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Current Plan:{' '}
              <strong className="text-slate-900 dark:text-white">
                {tenant.planTier} (${tenant.monthlyPrice}/mo)
              </strong>{' '}
              · Billing Status:{' '}
              <span
                className={
                  tenant.billingStatus === 'Paid'
                    ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                    : 'font-semibold text-amber-600 dark:text-amber-400'
                }
              >
                {tenant.billingStatus === 'Trialing'
                  ? `14-Day Free Trial (Ends ${tenant.trialEndsAt})`
                  : 'Active Paid Subscription'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Subscription Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ERP_SUBSCRIPTION_PLANS.map((plan) => {
            const isCurrent = tenant.planTier === plan.tier;
            const isSelected = selectedPlan === plan.tier;
            return (
              <button
                key={plan.tier}
                type="button"
                onClick={() => {
                  setSelectedPlan(plan.tier);
                  setSubmittedNotice(null);
                }}
                className={`text-left rounded-xl border p-5 flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {plan.name}
                    </span>
                    {isCurrent ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        Current Plan
                      </span>
                    ) : plan.popular ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        Most Popular
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                      ${plan.monthlyPrice}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">/mo</span>
                  </div>
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                    Includes {plan.trialDays}-day free trial
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {plan.tagline}
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {isSelected ? 'Selected for Upgrade' : `Select ${plan.name}`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Manual Transaction Submission Form */}
        {!canRequestUpgrade ? (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Only Company Admins can submit plan upgrade requests and payment transaction IDs.
              Switch your role to Company Admin to test requesting an upgrade.
            </span>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Request Upgrade to {chosenPlanObj.name} (${chosenPlanObj.monthlyPrice}/mo)
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Tenant: {tenant.tenant_id}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['bKash', 'Nagad', 'Bank', 'AirTM'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    paymentMethod === method
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300">
              {PAYMENT_INSTRUCTIONS[paymentMethod]}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Transaction ID ({paymentMethod}) *
                </label>
                <input
                  type="text"
                  required
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g., BKX82910482 or ATM-948271"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sender Number / Reference Note (Optional)
                </label>
                <input
                  type="text"
                  value={senderNote}
                  onChange={(e) => setSenderNote(e.target.value)}
                  placeholder="Sender wallet or bank reference"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {submittedNotice && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Submit Transaction ID for Upgrade
              </button>
            </div>
          </form>
        )}

        {/* Tenant's Upgrade Request History */}
        {tenantRequests.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Upgrade Requests for {tenant.name}
            </h4>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50">
                    <th className="py-2.5 px-3">Requested Plan</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Transaction ID</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {tenantRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {req.requestedPlan} (${req.amountUsd}/mo)
                      </td>
                      <td className="py-2.5 px-3">{req.paymentMethod}</td>
                      <td className="py-2.5 px-3 font-mono">{req.transactionId}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{req.requestedAt}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                            req.status === 'Approved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : req.status === 'Rejected'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {req.status === 'Pending' && <Clock className="w-3 h-3" />}
                          {req.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
