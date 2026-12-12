import { Check, CreditCard, Timer } from 'lucide-react';
import { VOXFLOW_PLANS } from '../../data/voxflowDefaults';
import type {
  VoxFlowBillingCycle,
  VoxFlowPlan,
  VoxFlowPlanId,
} from '../../types/voxflow';

interface VoxFlowBillingViewProps {
  activePlan: VoxFlowPlan;
  activePlanId: VoxFlowPlanId;
  billingCycle: VoxFlowBillingCycle;
  minutesUsed: number;
  onChangeCycle: (cycle: VoxFlowBillingCycle) => void;
  onSelectPlan: (plan: VoxFlowPlan) => void;
}

export function VoxFlowBillingView({
  activePlan,
  activePlanId,
  billingCycle,
  minutesUsed,
  onChangeCycle,
  onSelectPlan,
}: VoxFlowBillingViewProps) {
  const remainingMinutes = Math.max(0, activePlan.includedMinutes - minutesUsed);
  const usagePct = Math.min(
    100,
    Math.round((minutesUsed / activePlan.includedMinutes) * 100),
  );

  return (
    <div className="space-y-8">
      {/* Live Minute Balance Tracker */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#10B981]">Live Voice Minute Balance</p>
              <h2 className="font-display text-lg font-bold text-white">
                {activePlan.name} Plan · {remainingMinutes.toLocaleString()} /{' '}
                {activePlan.includedMinutes.toLocaleString()} mins left
              </h2>
            </div>
          </div>

          <span className="font-mono tabular-nums text-xs text-slate-300">
            Overage rate: {activePlan.extraMinuteRate} · Concurrent limit:{' '}
            {activePlan.concurrentCalls} calls
          </span>
        </div>

        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-[#090D16] border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#6366F1] to-[#10B981] transition-all duration-300"
              style={{ width: `${usagePct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
            <span>{minutesUsed} voice minutes used this cycle</span>
            <span>{usagePct}% utilized</span>
          </div>
        </div>
      </div>

      {/* Plan Upgrade Grid */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <CreditCard className="w-5 h-5 text-[#6366F1]" />
            <span>Subscription Plans &amp; Minute Bundles</span>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#111827] border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeCycle('monthly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#6366F1] text-white'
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
                  ? 'bg-[#6366F1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Yearly (20% Off)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {VOXFLOW_PLANS.map((plan) => {
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            const isCurrent = plan.id === activePlanId;
            return (
              <article
                key={plan.id}
                className={`rounded-xl p-6 flex flex-col justify-between ${
                  plan.isPopular
                    ? 'bg-[#111827] border-2 border-[#6366F1]'
                    : 'bg-[#111827] border border-slate-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-white">{plan.name}</h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/30 text-[10px] font-semibold text-[#10B981] whitespace-nowrap">
                        14-Day Free Trial
                      </span>
                      {plan.isPopular && (
                        <span className="px-2 py-0.5 rounded bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24] whitespace-nowrap">
                          Most Popular
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-mono tabular-nums text-3xl font-bold text-white">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-400">/mo</span>
                  </div>

                  <div className="text-xs font-mono text-[#10B981]">
                    {plan.includedMinutes.toLocaleString()} mins/mo · {plan.extraMinuteRate}
                  </div>

                  <ul className="space-y-2 text-xs text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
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
                      : 'bg-[#6366F1] hover:bg-[#4F46E5] text-white'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : `Upgrade to ${plan.name}`}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
