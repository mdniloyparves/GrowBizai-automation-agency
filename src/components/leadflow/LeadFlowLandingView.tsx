import { ArrowRight, Check, Sparkles, Webhook, Zap } from 'lucide-react';
import { LEADFLOW_PLANS } from '../../data/leadflowDefaults';
import type { LeadFlowPlanId } from '../../types/leadflow';

interface LeadFlowLandingViewProps {
  activePlanId: LeadFlowPlanId;
  onSelectPlan: (planId: LeadFlowPlanId) => void;
  onLaunchApp: () => void;
}

export function LeadFlowLandingView({
  activePlanId,
  onSelectPlan,
  onLaunchApp,
}: LeadFlowLandingViewProps) {
  const paidPlans = LEADFLOW_PLANS.filter((p) => p.id !== 'free-trial');

  return (
    <div className="space-y-12 pb-8">
      {/* Hero Section */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-8 lg:p-10">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-3">
            LeadFlow AI · A Product by GrowBizAI
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight leading-[1.12] text-slate-900 dark:text-white text-balance">
            Find Targeted B2B Leads &amp; Send Hyper-Personalized AI Cold Emails on Autopilot
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
            Scrape ideal decision-makers via n8n or CSV import, generate custom 2-sentence
            icebreakers and outreach sequences with Google Gemini, and trigger automated dispatch in
            one unified workspace.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Launch App / Free Trial
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#leadflow-pricing"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Compare Monthly Plans
            </a>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Webhook className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Automated n8n Lead Sourcing</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Trigger n8n scraper webhooks by industry, role, and location—or import clean CSV lists
              in seconds.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Gemini AI Personalization</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Craft role-specific icebreakers, subject lines, and concise outreach copy tailored to
              every prospect.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Zap className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>One-Click Outreach Dispatch</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Edit generated copy inline, push approved batches to your n8n sender webhook, and track
              usage limits live.
            </p>
          </div>
        </div>
      </section>

      {/* Monthly Subscription Pricing Cards */}
      <section id="leadflow-pricing" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
              Monthly Subscription Tiers
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Scale Outbound Volume as Your Pipeline Grows
            </h2>
          </div>
          <span className="text-xs text-slate-600 dark:text-zinc-400">
            Active workspace tier:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {LEADFLOW_PLANS.find((p) => p.id === activePlanId)?.name ?? 'Free Trial'}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {paidPlans.map((plan) => {
            const isCurrent = activePlanId === plan.id;
            const isPopular = Boolean(plan.badge);

            return (
              <article
                key={plan.id}
                className={`rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                  isPopular
                    ? 'border-indigo-500/70 bg-white dark:bg-zinc-900 shadow-sm'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed min-h-[2.25rem]">
                    {plan.tagline}
                  </p>

                  <div className="mt-5 pb-5 border-b border-slate-200 dark:border-zinc-800 flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
                      ${plan.priceMonthly}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-zinc-400">/mo USD</span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-zinc-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : isPopular
                          ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                          : 'border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {isCurrent ? 'Active Plan (Open Dashboard)' : 'Select Plan'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
