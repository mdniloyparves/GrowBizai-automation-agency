import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CreditCard,
  GraduationCap,
  Layers,
  MessageSquare,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { COACHPULSE_HERO_IMAGE, COACHPULSE_PLANS } from '../../data/coachpulseDefaults';
import type { CoachPulseBillingCycle, CoachPulsePlanId } from '../../types/coachpulse';

interface CoachPulseLandingViewProps {
  billingCycle: CoachPulseBillingCycle;
  onChangeBillingCycle: (cycle: CoachPulseBillingCycle) => void;
  onStartTrial: (planId: CoachPulsePlanId) => void;
  onLaunchAdminDemo: () => void;
  onLaunchStudentPortal: () => void;
}

const FEATURES = [
  {
    icon: CalendarClock,
    title: 'Multi-Batch & Timetable Engine',
    description:
      'Run HSC Science, IELTS Crash Courses, and Admission Batches side-by-side with seat capacity limits, room assignments, and branch filters.',
  },
  {
    icon: MessageSquare,
    title: 'One-Click Absentee Alerts',
    description:
      'Mark batch attendance in seconds and dispatch instant SMS, WhatsApp, or Email alerts to guardians whenever a student misses class.',
  },
  {
    icon: Award,
    title: 'Model Test Merit Rankings',
    description:
      'Enter weekly or monthly test scores in one fast grid, auto-generate tie-handled merit lists, and broadcast results directly to parents.',
  },
  {
    icon: Receipt,
    title: 'Partial Fees & Thermal Receipts',
    description:
      'Track monthly tuition or course fees, accept partial payments via bKash, Nagad, AirTM, or Cash, and print 80mm thermal or A4 receipts.',
  },
  {
    icon: Wallet,
    title: 'Teacher Payout Calculator',
    description:
      'Log teacher attendance and classes taken each month to auto-calculate fixed salaries, per-class commissions, or hybrid payouts.',
  },
  {
    icon: BookOpen,
    title: 'Student & Guardian Portal',
    description:
      'Give families 24/7 access to batch routines, attendance history, merit rank cards, downloadable study PDFs, and online fee status.',
  },
];

export function CoachPulseLandingView({
  billingCycle,
  onChangeBillingCycle,
  onStartTrial,
  onLaunchAdminDemo,
  onLaunchStudentPortal,
}: CoachPulseLandingViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-emerald-600 dark:text-emerald-400 mb-3">
                Multi-Tenant Coaching Center &amp; Tutoring SaaS
              </p>
              <h1 className="font-display text-[clamp(2.15rem,3.6vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white text-balance">
                Run Every Batch, Model Test, and Tuition Ledger From One System
              </h1>
              <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Built for coaching centers, test prep academies, and private tutors. Automate
                guardian absentee alerts, publish ranked merit lists, collect partial tuition
                with bKash, Nagad, or AirTM, and calculate instructor payouts effortlessly.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartTrial('pro')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                Start Free Trial
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLaunchAdminDemo}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Open Live Admin Demo
              </button>
              <button
                type="button"
                onClick={onLaunchStudentPortal}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Preview Guardian Portal
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              {!heroImgFailed ? (
                <img
                  src={COACHPULSE_HERO_IMAGE}
                  alt="Students studying inside a modern coaching center and test prep academy"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-emerald-50 dark:from-slate-900 dark:to-emerald-950/30">
                  <GraduationCap className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mb-3" />
                  <p className="font-display font-semibold text-slate-900 dark:text-white">
                    CoachPulse Academy Workspace
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Batch Scheduling · Model Test Merit · Fee &amp; Payout Ledger
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Benchmark Strip */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800">
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              &lt; 30 sec
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Batch attendance &amp; guardian absent alert trigger
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              80mm &amp; A4
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Instant thermal &amp; A4 fee receipt printing
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              3 Gateways
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              bKash, Nagad &amp; AirTM payment flows built-in
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              14 Days
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Full-access coaching academy free trial
            </p>
          </div>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section className="pt-12 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
            Purpose-Built for Coaching Workflows
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
            Every Operations Tool Your Academic &amp; Accounts Desk Needs
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="coachpulse-pricing" className="pt-12 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
              Monthly SaaS Subscription Plans
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Simple Per-Institute Pricing That Scales With Enrollment
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Start with a 14-day free trial. Switch plans or add branches anytime as your batches
              grow.
            </p>
          </div>

          <div
            role="group"
            aria-label="Billing Cycle"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 self-start"
          >
            <button
              type="button"
              onClick={() => onChangeBillingCycle('monthly')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => onChangeBillingCycle('yearly')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                billingCycle === 'yearly'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Yearly (Save 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {COACHPULSE_PLANS.map((plan) => {
            const displayPrice =
              billingCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
            return (
              <div
                key={plan.id}
                className={`rounded-xl p-7 flex flex-col justify-between border transition-colors ${
                  plan.isPopular
                    ? 'border-emerald-500 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-3">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {plan.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        14-Day Free Trial
                      </span>
                      {plan.isPopular && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          Most Popular
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400">{plan.audience}</p>

                  <div className="mt-5 pb-5 border-b border-slate-200 dark:border-slate-800 flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-4xl font-bold text-slate-900 dark:text-white">
                      ${displayPrice}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">/mo</span>
                    {billingCycle === 'yearly' && (
                      <span className="ml-2 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        Billed ${displayPrice * 12}/yr
                      </span>
                    )}
                  </div>

                  <ul className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onStartTrial(plan.id)}
                  className={`mt-8 w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    plan.isPopular
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  Start 14-Day Free Trial
                </button>
              </div>
            );
          })}
        </div>

        {/* Ready-to-run Demo Callout */}
        <div className="mt-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Pre-Loaded With Live Coaching Academy Demo Data
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Explore 3 active batches (HSC Science, IELTS Crash Course, Admission Batch A), 12
                students, 4 teachers, merit rankings, and bKash/Nagad/AirTM partial fee receipts
                instantly.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLaunchAdminDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4" />
              Launch Admin Dashboard
            </button>
            <button
              type="button"
              onClick={onLaunchStudentPortal}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Users className="w-4 h-4" />
              Student &amp; Guardian Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
