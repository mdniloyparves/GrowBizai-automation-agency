import { Check, CreditCard } from 'lucide-react';
import { BILLFLOW_PLANS } from '../../data/billflowDefaults';
import type {
  BillFlowBillingCycle,
  BillFlowPlan,
  BillFlowPlanId,
} from '../../types/billflow';

interface BillFlowBillingViewProps {
  activePlanId: BillFlowPlanId;
  billingCycle: BillFlowBillingCycle;
  invoicesCount: number;
  scansUsed: number;
  onChangeBillingCycle: (cycle: BillFlowBillingCycle) => void;
  onOpenUpgradeModal: (plan: BillFlowPlan) => void;
}

export function BillFlowBillingView({
  activePlanId,
  billingCycle,
  invoicesCount,
  scansUsed,
  onChangeBillingCycle,
  onOpenUpgradeModal,
}: BillFlowBillingViewProps) {
  const activePlan =
    BILLFLOW_PLANS.find((p) => p.id === activePlanId) ?? BILLFLOW_PLANS[0];

  const invPct =
    activePlan.invoicesLimit < 0
      ? 15
      : Math.min(100, Math.round((invoicesCount / Math.max(1, activePlan.invoicesLimit)) * 100));
  const scanPct =
    activePlan.scansLimit < 0
      ? 15
      : Math.min(100, Math.round((scansUsed / Math.max(1, activePlan.scansLimit)) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Subscription &amp; Billing
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Manage your BillFlow AI plan limits and billing cadence
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => onChangeBillingCycle('MONTHLY')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              billingCycle === 'MONTHLY'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => onChangeBillingCycle('YEARLY')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              billingCycle === 'YEARLY'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Yearly (20% Off)
          </button>
        </div>
      </div>

      {/* Quota Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-600 font-semibold">
            <CreditCard className="w-4 h-4" />
            <span>Current Plan</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
            {activePlan.name}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ${billingCycle === 'YEARLY' ? activePlan.yearlyPrice : activePlan.monthlyPrice}/mo{' '}
            {billingCycle === 'YEARLY' ? '(billed annually)' : '(monthly)'}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-slate-700">Monthly Invoices</span>
            <span className="font-mono tabular-nums text-slate-600">
              {invoicesCount} / {activePlan.invoicesLimit < 0 ? 'Unlimited' : activePlan.invoicesLimit}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${invPct}%` }} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-slate-700">AI Receipt Scans</span>
            <span className="font-mono tabular-nums text-slate-600">
              {scansUsed} / {activePlan.scansLimit < 0 ? 'Unlimited' : activePlan.scansLimit}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${scanPct}%` }} />
          </div>
        </div>
      </section>

      {/* Plans Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {BILLFLOW_PLANS.map((plan) => {
          const isCurrent = plan.id === activePlanId;
          const isPopular = Boolean(plan.badge);
          const price = billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;

          return (
            <article
              key={plan.id}
              className={`rounded-xl p-6 bg-white flex flex-col justify-between border ${
                isPopular ? 'border-indigo-500 ring-1 ring-indigo-500/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {plan.name}
                  </h3>
                  {plan.badge && (
                    <span className="text-[11px] font-semibold text-indigo-600">
                      {plan.badge}
                    </span>
                  )}
                </div>
                <div className="mt-4 pb-4 border-b border-slate-200 flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-bold text-slate-900">
                    ${price}
                  </span>
                  <span className="text-xs text-slate-500">/mo</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onOpenUpgradeModal(plan)}
                className={`mt-6 w-full py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isCurrent
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : isPopular
                      ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                      : 'border border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isCurrent ? 'Active Plan' : `Upgrade to ${plan.name}`}
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
