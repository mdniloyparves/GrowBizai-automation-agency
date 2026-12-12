import { Check, CreditCard, Gauge } from 'lucide-react';
import { CLIPFORGE_PLANS } from '../../data/clipforgeDefaults';
import type {
  ClipForgeBillingCycle,
  ClipForgePlan,
  ClipForgePlanId,
} from '../../types/clipforge';

interface ClipForgeBillingViewProps {
  activePlan: ClipForgePlan;
  activePlanId: ClipForgePlanId;
  billingCycle: ClipForgeBillingCycle;
  minutesUsed: number;
  totalClipsCount: number;
  onChangeCycle: (cycle: ClipForgeBillingCycle) => void;
  onSelectPlan: (plan: ClipForgePlan) => void;
}

export function ClipForgeBillingView({
  activePlan,
  activePlanId,
  billingCycle,
  minutesUsed,
  totalClipsCount,
  onChangeCycle,
  onSelectPlan,
}: ClipForgeBillingViewProps) {
  const remainingMinutes = Math.max(0, activePlan.monthlyMinutes - minutesUsed);
  const usagePct = Math.min(100, Math.round((minutesUsed / activePlan.monthlyMinutes) * 100));

  return (
    <div className="space-y-8">
      {/* Usage & Credit Tracker Card */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center text-[#A78BFA]">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#06B6D4]">Monthly Processing Quota</p>
              <h2 className="font-display text-lg font-bold text-white">
                {activePlan.name} Plan · {remainingMinutes.toLocaleString()} mins remaining
              </h2>
            </div>
          </div>

          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {minutesUsed} / {activePlan.monthlyMinutes} mins used · {totalClipsCount} clips generated
          </div>
        </div>

        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-[#0B0F19] border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] transition-all duration-300"
              style={{ width: `${usagePct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
            <span>{usagePct}% of monthly video quota consumed</span>
            <span>
              Max export: {activePlan.maxExportResolution.toUpperCase()} ·{' '}
              {activePlan.watermarkFree ? 'No watermark' : 'Watermark included'}
            </span>
          </div>
        </div>
      </div>

      {/* Billing Cycle & Plan Comparison */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-white font-display text-lg font-semibold">
            <CreditCard className="w-5 h-5 text-[#06B6D4]" />
            <span>Switch or Upgrade Subscription</span>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#111827] border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeCycle('monthly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => onChangeCycle('yearly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'yearly'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Yearly (Save 25%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {CLIPFORGE_PLANS.map((plan) => {
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            const isCurrent = plan.id === activePlanId;
            return (
              <article
                key={plan.id}
                className={`rounded-xl p-6 flex flex-col justify-between ${
                  plan.isPopular
                    ? 'bg-[#111827] border-2 border-[#7C3AED]'
                    : 'bg-[#111827] border border-slate-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-white">{plan.name}</h3>
                    {plan.isPopular && (
                      <span className="text-[11px] font-semibold text-[#06B6D4]">Most Popular</span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-mono tabular-nums text-3xl font-bold text-white">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-400">/mo</span>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#06B6D4] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  disabled={isCurrent}
                  className={`mt-6 w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    isCurrent
                      ? 'bg-slate-800 text-slate-400 cursor-default'
                      : 'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : `Select ${plan.name}`}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
