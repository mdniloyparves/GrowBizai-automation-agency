import {
  ArrowRight,
  BarChart3,
  Check,
  FileText,
  Globe,
  ScanLine,
} from 'lucide-react';
import { BILLFLOW_PLANS } from '../../data/billflowDefaults';
import type {
  BillFlowBillingCycle,
  BillFlowPlan,
  BillFlowPlanId,
} from '../../types/billflow';

interface BillFlowLandingViewProps {
  activePlanId: BillFlowPlanId;
  billingCycle: BillFlowBillingCycle;
  onChangeBillingCycle: (cycle: BillFlowBillingCycle) => void;
  onLaunchDemo: () => void;
  onOpenUpgradeModal: (plan: BillFlowPlan) => void;
}

const FEATURES = [
  {
    icon: ScanLine,
    title: 'AI OCR Receipt Scanning',
    desc: 'Upload receipt photos or paste billing text and extract vendor, tax, currency, and category automatically with Gemini 2.5 Flash.',
  },
  {
    icon: FileText,
    title: 'Smart Invoice Generator',
    desc: 'Turn plain-English billing notes into itemized client invoices with tax rates, discounts, status toggles, and print-ready previews.',
  },
  {
    icon: BarChart3,
    title: 'Tax & Cashflow Analytics',
    desc: 'Track monthly income versus expenses, category spend distribution, and AI-powered 30-day receivables forecasting.',
  },
  {
    icon: Globe,
    title: 'Multi-Currency Support',
    desc: 'Bill global clients in USD, EUR, GBP, or CAD while consolidating profit and expense KPIs cleanly into one ledger.',
  },
];

export function BillFlowLandingView({
  activePlanId,
  billingCycle,
  onChangeBillingCycle,
  onLaunchDemo,
  onOpenUpgradeModal,
}: BillFlowLandingViewProps) {
  return (
    <div className="space-y-12 pb-8">
      {/* Hero Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-8 lg:p-10 shadow-xs">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold text-emerald-600 mb-3">
            BillFlow AI · AI Invoice &amp; Expense Management
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight leading-[1.1] text-slate-900 text-balance">
            Automate Invoicing &amp; Track Expenses with AI
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Eliminate manual bookkeeping. Scan receipts with Gemini multimodal OCR, draft itemized
            multi-currency invoices from natural language, and monitor real-time cashflow in one
            fintech workspace.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onLaunchDemo}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Launch Live Interactive Demo
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#billflow-pricing"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              View Pricing Plans
            </a>
          </div>
        </div>

        {/* Features Grid */}
        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="space-y-2">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-indigo-600" />
                </div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  {feat.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Table */}
      <section id="billflow-pricing" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-600 mb-1">
              Subscription Pricing
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              Simple Plans for Freelancers, Agencies &amp; Finance Teams
            </h2>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <div
              className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 border border-slate-200"
              role="group"
              aria-label="Billing interval"
            >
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
                Yearly (Save 20%)
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {BILLFLOW_PLANS.map((plan) => {
            const isCurrent = activePlanId === plan.id;
            const isPopular = Boolean(plan.badge);
            const price = billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;

            return (
              <article
                key={plan.id}
                className={`rounded-xl p-6 bg-white flex flex-col justify-between border ${
                  isPopular
                    ? 'border-indigo-500 ring-1 ring-indigo-500/20'
                    : 'border-slate-200'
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
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed min-h-[2.25rem]">
                    {plan.tagline}
                  </p>

                  <div className="mt-5 pb-5 border-b border-slate-200">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono tabular-nums text-4xl font-bold text-slate-900">
                        ${price}
                      </span>
                      <span className="text-xs text-slate-500">/mo</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {price === 0
                        ? 'Free forever'
                        : billingCycle === 'YEARLY'
                          ? `Billed $${price * 12}/yr (20% off)`
                          : 'Billed monthly'}
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenUpgradeModal(plan)}
                    className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : isPopular
                          ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          : 'border border-slate-300 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isCurrent ? 'Current Plan (Manage)' : `Choose ${plan.name}`}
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
