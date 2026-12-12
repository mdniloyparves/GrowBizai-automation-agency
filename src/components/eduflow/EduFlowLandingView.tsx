import { useState } from 'react';
import {
  ArrowRight,
  Award,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Globe,
  Play,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  EDUFLOW_CAMPUS_IMAGE,
  EDUFLOW_PLANS,
} from '../../data/eduflowDefaults';
import type {
  EduFlowBillingCycle,
  EduFlowPlan,
  EduFlowPlanId,
} from '../../types/eduflow';

interface EduFlowLandingViewProps {
  agencyBrandName: string;
  billingCycle: EduFlowBillingCycle;
  onChangeCycle: (cycle: EduFlowBillingCycle) => void;
  onStartTrial: (planId?: EduFlowPlanId) => void;
  onLaunchDemo: () => void;
}

const FEATURES = [
  {
    icon: Building2,
    title: 'True Multi-Tenant Architecture',
    desc: 'Isolate student records, staff rosters, custom domains, and billing cycles cleanly across every school campus.',
  },
  {
    icon: CreditCard,
    title: 'Recurring Tuition & SaaS Billing',
    desc: 'Automate monthly school subscriptions and student tuition invoices in USD or local currency via AirTM, bKash, and Nagad.',
  },
  {
    icon: Award,
    title: 'Exam & Automated 4.0 GPA Engine',
    desc: 'Teachers enter numeric scores once; weighted GPAs, letter grades, and printable PDF report cards update instantaneously.',
  },
  {
    icon: Users,
    title: 'Role-Based Staff & Parent Portals',
    desc: 'Dedicated dashboards for Super Admins, School Bursars, Teachers, Students, and Parents with zero overlap.',
  },
  {
    icon: Globe,
    title: 'AirTM, bKash & Nagad Ready',
    desc: 'Accept USD transfers via AirTM and instant mobile wallet payments via bKash & Nagad (+8801571236697) with automated receipts.',
  },
  {
    icon: ShieldCheck,
    title: 'GDPR Compliance & Instant Exports',
    desc: 'Built-in EU/UK GDPR privacy controls, consent audit logs, and one-click CSV or PDF data portability.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Switching Oakridge to automated recurring tuition billing cut our overdue fee follow-ups by 68% in a single term.',
    name: 'Marcus Thorne',
    role: 'Director of Finance, Oakridge International Academy (USA)',
  },
  {
    quote:
      'Parents love downloading verified PDF report cards and paying semester fees via AirTM, bKash, or Nagad without calling the bursar office.',
    name: 'Dr. Eleanor Finch',
    role: 'Head of Operations, St. Jude British School (London)',
  },
  {
    quote:
      'Onboarding our Helsinki campus took 10 minutes—timezone, Euro billing, and GDPR exports worked right out of the box.',
    name: 'Mikko Virtanen',
    role: 'Principal, Nordic Prep Helsinki (Finland)',
  },
];

const FAQS = [
  {
    q: 'How does the 14-day free trial onboarding work?',
    a: 'Select any plan, enter your institution name, currency, and timezone, and your dedicated multi-tenant school portal launches immediately with zero upfront payment required during trial.',
  },
  {
    q: 'Which payment gateways are supported for tuition & subscription billing?',
    a: 'EduFlow ships ready for AirTM (mdniloyparves76@gmail.com), bKash (+8801571236697), and Nagad (+8801571236697)—supporting automated invoicing, digital receipts, and webhook-driven subscription enforcement.',
  },
  {
    q: 'What happens if a school tenant subscription payment fails?',
    a: 'Our webhook billing engine marks the account Past Due and automatically suspends portal access cleanly until payment succeeds, while preserving all academic records.',
  },
  {
    q: 'Is EduFlow compliant with international GDPR student privacy standards?',
    a: 'Yes. Every portal includes a clear GDPR privacy notice, role-based access isolation, and instant CSV/PDF student record export for data portability.',
  },
];

export function EduFlowLandingView({
  agencyBrandName,
  billingCycle,
  onChangeCycle,
  onStartTrial,
  onLaunchDemo,
}: EduFlowLandingViewProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [imgError, setImgError] = useState(false);

  return (
    <div className="space-y-16 pb-12">
      {/* 1. Hero Section */}
      <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-10 lg:p-12 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {agencyBrandName} · International Multi-Tenant School &amp; College OS
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 dark:text-white tracking-tight leading-[1.12] text-balance">
              Run Every International Campus, Gradebook &amp; Tuition Flow in One SaaS
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Built for global academies, colleges, and education agencies. Manage multi-tenant
              subscriptions with AirTM, bKash, or Nagad, automate recurring USD/local tuition
              billing, and empower teachers, students, and parents.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartTrial('growth')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shadow-sm"
              >
                <span>Start 14-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLaunchDemo}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Interactive Live Demo</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>4 Active International Campuses</span>
              <span aria-hidden="true">·</span>
              <span>AirTM, bKash &amp; Nagad Ready</span>
              <span aria-hidden="true">·</span>
              <span>GDPR Compliant</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3] bg-slate-100 dark:bg-slate-900">
              {!imgError ? (
                <img
                  src={EDUFLOW_CAMPUS_IMAGE}
                  alt="International school campus running EduFlow academic and billing software"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Building2 className="w-10 h-10 text-indigo-600" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {agencyBrandName} Campus Platform
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Features Grid */}
      <section className="space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Core Platform Modules
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Designed for Global Academic &amp; Financial Operations
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <article
                key={feat.title}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Pricing Section (USD Monthly/Yearly Toggle) */}
      <section className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Transparent International Pricing (USD)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Simple Recurring Plans for Every Campus Size
            </h2>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeCycle('monthly')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => onChangeCycle('yearly')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'yearly'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Yearly (Save 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {EDUFLOW_PLANS.map((plan: EduFlowPlan) => {
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            return (
              <article
                key={plan.id}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between bg-white dark:bg-[#111827] ${
                  plan.isPopular
                    ? 'border-2 border-indigo-600 dark:border-indigo-500 shadow-lg'
                    : 'border border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {plan.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {plan.audience}
                      </p>
                    </div>
                    {plan.isPopular && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        Most Popular
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-4xl font-bold text-slate-900 dark:text-white">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      USD/mo{billingCycle === 'yearly' ? ' billed yearly' : ''}
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onStartTrial(plan.id)}
                    className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      plan.isPopular
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white'
                    }`}
                  >
                    Start 14-Day Free Trial
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Testimonials */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Trusted Globally
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            What International School Leaders Say
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                &ldquo;{t.quote}&rdquo;
              </p>
              <footer className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.role}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 5. FAQ */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const open = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(open ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
