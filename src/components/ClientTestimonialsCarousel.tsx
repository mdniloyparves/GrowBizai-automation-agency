import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Quote,
  ShieldCheck,
} from 'lucide-react';
import { MOTION_EASE, MotionReveal, SPRING_SNAPPY } from './MotionGraphics';

export type TestimonialCategory = 'All' | 'Healthcare & EdTech' | 'Agency & CRM' | 'Voice & Ops';

export interface ClientSuccessStory {
  id: string;
  category: Exclude<TestimonialCategory, 'All'>;
  author: string;
  initials: string;
  role: string;
  organization: string;
  location: string;
  solutionUsed: string;
  solutionPath: string;
  metricHeadline: string;
  metricDetail: string;
  timeline: string;
  verifiedLabel: string;
  verificationMethod: string;
  quote: string;
  beforeState: string;
  implementedChange: string;
  verifiedOutcome: string;
}

const CLIENT_SUCCESS_STORIES: ClientSuccessStory[] = [
  {
    id: 'crescent-diagnostic',
    category: 'Healthcare & EdTech',
    author: 'Dr. Tariq Rahman',
    initials: 'TR',
    role: 'Medical Director',
    organization: 'Crescent Diagnostic & Care Center',
    location: 'Dhaka, BD',
    solutionUsed: 'MediCore HMS & WhatsApp Triage',
    solutionPath: '/products',
    metricHeadline: '-68%',
    metricDetail: 'Patient intake waiting time in 60 days',
    timeline: 'Deployed in 14 days',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'Production HMS Account & Triage Audit',
    quote:
      'Before MediCore HMS, our front desk spent four hours daily re-entering diagnostic slips and calling patients manually. Automated WhatsApp triage cut intake waiting time by 68% in 60 days.',
    beforeState: 'Manual paper slips, phone queues, and 4 hrs/day duplicate lab entry',
    implementedChange: 'Automated WhatsApp appointment intake synced with MediCore HMS',
    verifiedOutcome: '68% faster check-ins and 1,900+ automated lab report dispatches/mo',
  },
  {
    id: 'nordic-fleet',
    category: 'Agency & CRM',
    author: 'Nadia Lindqvist',
    initials: 'NL',
    role: 'VP of Revenue Operations',
    organization: 'Nordic Fleet Leasing',
    location: 'Stockholm, SE',
    solutionUsed: 'WhatsApp Business & Pipedrive AI Pipeline',
    solutionPath: '/pricing',
    metricHeadline: '+142%',
    metricDetail: 'Qualified discovery calls booked in Q3',
    timeline: 'Deployed in 72 hours',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'CRM Webhook Attribution Verified',
    quote:
      'GrowBizAI connected our Meta lead ads directly to WhatsApp Business and Pipedrive. Prospects now receive qualified quotes in under 15 seconds, lifting booked discovery calls by 142% in Q3.',
    beforeState: '3.5-hour average lead response time across Meta ad inquiries',
    implementedChange: '24/7 AI sales qualifier routing scored leads straight to calendar slots',
    verifiedOutcome: '15-second median first reply and +142% booked fleet demos',
  },
  {
    id: 'bayside-freight',
    category: 'Voice & Ops',
    author: 'Marcus Vance',
    initials: 'MV',
    role: 'Chief Operating Officer',
    organization: 'Bayside Freight Logistics',
    location: 'Rotterdam, NL',
    solutionUsed: '30-Day Automation Sprint & ERP Sync',
    solutionPath: '/growbiz-erp',
    metricHeadline: '110 hrs/mo',
    metricDetail: 'Accounting & reconciliation hours saved',
    timeline: 'Deployed in 30 days',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'Retainer Sprint & ERP Ledger Verified',
    quote:
      'We hired GrowBizAI for a 30-day Automation Sprint to reconcile supplier invoices into our ERP. Their Firebase and Cloudflare worker pipeline saved 110 accounting hours per month.',
    beforeState: 'Manual PDF freight bill matching across 4 regional spreadsheets',
    implementedChange: 'Server-side OCR invoice extraction into GrowBiz ERP ledgers',
    verifiedOutcome: '110 finance hours reclaimed monthly with 99.4% invoice match rate',
  },
  {
    id: 'beacon-academy',
    category: 'Healthcare & EdTech',
    author: 'Farhana Karim',
    initials: 'FK',
    role: 'Founder & Academic Head',
    organization: 'Beacon Test Prep Academy',
    location: 'Chattogram, BD',
    solutionUsed: 'CoachPulse Academy SaaS',
    solutionPath: '/coachpulse',
    metricHeadline: '98.2%',
    metricDetail: 'On-time monthly tuition fee collection',
    timeline: 'Live in 24 hours',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'Active CoachPulse Pro Subscriber',
    quote:
      'Tracking 400+ students across science and IELTS batches used to take three coordinators. CoachPulse automated our guardian absent alerts, merit rankings, and bKash/Nagad fee receipts overnight.',
    beforeState: 'Unverified cash registers and delayed parent absence calls',
    implementedChange: 'Automated WhatsApp absent triggers, model test rankings, and thermal receipts',
    verifiedOutcome: '98.2% monthly fee collection and 0 lost attendance registers',
  },
  {
    id: 'apex-dental',
    category: 'Voice & Ops',
    author: 'Dr. Elena Morales',
    initials: 'EM',
    role: 'Managing Partner',
    organization: 'Apex Dental Group',
    location: 'Austin, US',
    solutionUsed: 'VoxFlow AI Voice Agent',
    solutionPath: '/voxflow',
    metricHeadline: '3.4x',
    metricDetail: 'After-hours patient appointment conversions',
    timeline: 'Deployed in 48 hours',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'Verified VoxFlow Call Log Telemetry',
    quote:
      'Forty percent of our callers dialed after clinic hours and went straight to voicemail. VoxFlow AI now answers every inbound call naturally in English and Spanish and books cleanings live.',
    beforeState: 'Missed after-hours calls and high receptionist hold times',
    implementedChange: 'Bilingual AI voice receptionist connected to clinic calendar slots',
    verifiedOutcome: '3.4x after-hours booking rate and 94% caller satisfaction',
  },
  {
    id: 'northstar-agency',
    category: 'Agency & CRM',
    author: 'David Chen',
    initials: 'DC',
    role: 'Growth Director',
    organization: 'Northstar Digital Commerce',
    location: 'Singapore, SG',
    solutionUsed: 'LeadFlow CRM & Keyword Pro',
    solutionPath: '/leadflow',
    metricHeadline: '-74%',
    metricDetail: 'Manual follow-up & SEO research overhead',
    timeline: 'Deployed in 5 days',
    verifiedLabel: 'Verified Client',
    verificationMethod: 'Verified Agency Partner Account',
    quote:
      'Consolidating our client pipeline tracking and keyword gap research inside LeadFlow and GrowBizKeyword Pro replaced four bloated tools while keeping every client deliverable on schedule.',
    beforeState: 'Disconnected SEO spreadsheets and stalled follow-up reminders',
    implementedChange: 'Unified LeadFlow automated sequences + SERP keyword clustering',
    verifiedOutcome: '74% less campaign prep time across 28 active client accounts',
  },
];

const CATEGORIES: TestimonialCategory[] = [
  'All',
  'Healthcare & EdTech',
  'Agency & CRM',
  'Voice & Ops',
];

interface ClientTestimonialsCarouselProps {
  onBookConsultation: () => void;
}

export function ClientTestimonialsCarousel({
  onBookConsultation,
}: ClientTestimonialsCarouselProps) {
  const [selectedCategory, setSelectedCategory] = useState<TestimonialCategory>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const filteredStories =
    selectedCategory === 'All'
      ? CLIENT_SUCCESS_STORIES
      : CLIENT_SUCCESS_STORIES.filter((story) => story.category === selectedCategory);

  const safeIndex = activeIndex < filteredStories.length ? activeIndex : 0;
  const activeStory = filteredStories[safeIndex] ?? CLIENT_SUCCESS_STORIES[0];

  useEffect(() => {
    if (isPaused || isHovered || filteredStories.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % filteredStories.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [isPaused, isHovered, filteredStories.length]);

  const handleSelectCategory = (category: TestimonialCategory) => {
    setDirection(1);
    setSelectedCategory(category);
    setActiveIndex(0);
  };

  const handlePrev = () => {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + filteredStories.length) % filteredStories.length);
  };

  const handleNext = () => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % filteredStories.length);
  };

  return (
    <section
      id="testimonials"
      aria-label="Client success stories and verified testimonials"
      className="border-t border-slate-800/70 bg-[#091229]/90"
    >
      <div className="max-w-7xl mx-auto px-6 py-20">
        {/* Header & Interactive Controls */}
        <MotionReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#10B981] mb-2">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Verified Client Success Stories</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Measurable Operational Gains Across{' '}
              <span className="text-metallic">SaaS &amp; Agency Deployments</span>
            </h2>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              Every case study below reflects audited production deployments across healthcare,
              education, revenue operations, and logistics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Industry Filter Tabs */}
            <div
              role="group"
              aria-label="Filter client success stories by industry"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#060B19] border border-slate-800"
            >
              {CATEGORIES.map((category) => {
                const isActive = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleSelectCategory(category)}
                    aria-pressed={isActive}
                    className={`relative px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                      isActive ? 'text-[#10B981]' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="testimonial-category-tab"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-[#10B981]/15 border border-[#10B981]/35"
                      />
                    )}
                    <span className="relative z-10">{category}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </MotionReveal>

        {/* Main Carousel Stage */}
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') handlePrev();
            if (e.key === 'ArrowRight') handleNext();
          }}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="Client testimonials showcase"
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60 rounded-xl"
        >
          <div className="glass-card-navy-gold rounded-xl p-6 sm:p-8 lg:p-10 overflow-hidden">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeStory.id}
                custom={direction}
                initial={{ opacity: 0, x: direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -24 }}
                transition={{ duration: 0.24, ease: MOTION_EASE }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
              >
              {/* Left 7 Columns: Narrative Quote & Verified Client Attribution */}
              <div className="lg:col-span-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#10B981]">
                      <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{activeStory.verifiedLabel}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-emerald-200/80">{activeStory.verificationMethod}</span>
                    </div>

                    <span className="font-mono tabular-nums text-xs text-[#94A3B8]">
                      {String(safeIndex + 1).padStart(2, '0')} /{' '}
                      {String(filteredStories.length).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <Quote
                      className="w-6 h-6 text-[#FBBF24]/70 shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <blockquote
                      aria-live="polite"
                      className="font-display text-lg sm:text-xl font-medium text-white leading-relaxed"
                    >
                      “{activeStory.quote}”
                    </blockquote>
                  </div>

                  {/* Before -> Change -> Outcome Structured Breakdown */}
                  <dl className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
                    <div>
                      <dt className="font-medium text-[#94A3B8] mb-1">Before GrowBizAI</dt>
                      <dd className="text-slate-300 leading-relaxed">{activeStory.beforeState}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-[#10B981] mb-1">System Deployed</dt>
                      <dd className="text-slate-300 leading-relaxed">
                        {activeStory.implementedChange}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-[#FBBF24] mb-1">Verified Outcome</dt>
                      <dd className="text-slate-200 font-medium leading-relaxed">
                        {activeStory.verifiedOutcome}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Author Row + Verified Identity */}
                <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      aria-hidden="true"
                      className="w-11 h-11 rounded-lg bg-[#060B19] border border-[#FBBF24]/35 flex items-center justify-center font-display text-sm font-bold text-[#FBBF24] shrink-0"
                    >
                      {activeStory.initials}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-white">{activeStory.author}</p>
                        <BadgeCheck
                          className="w-4 h-4 text-[#10B981] shrink-0"
                          aria-label="Verified client identity"
                        />
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {activeStory.role} · {activeStory.organization} · {activeStory.location}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPaused((prev) => !prev)}
                      aria-pressed={isPaused}
                      aria-label={isPaused ? 'Resume automatic slide rotation' : 'Pause automatic slide rotation'}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-800 bg-[#060B19] text-[#94A3B8] hover:text-white hover:border-[#10B981]/50 transition-colors"
                      title={isPaused ? 'Resume autoplay' : 'Pause autoplay'}
                    >
                      {isPaused ? (
                        <Play className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Pause className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous client success story"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-800 bg-[#060B19] text-slate-200 hover:text-[#FBBF24] hover:border-[#FBBF24]/50 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next client success story"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-800 bg-[#060B19] text-slate-200 hover:text-[#FBBF24] hover:border-[#FBBF24]/50 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 5 Columns: Quantified Impact Summary */}
              <div className="lg:col-span-5 pt-6 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[#94A3B8]">
                    <span>Audited Performance Metric</span>
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-medium whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Verified ROI
                    </span>
                  </div>

                  <p className="mt-5 font-mono tabular-nums text-4xl sm:text-5xl font-bold text-[#FBBF24] tracking-tight">
                    {activeStory.metricHeadline}
                  </p>
                  <p className="mt-2 text-sm font-medium text-white">{activeStory.metricDetail}</p>

                  <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#94A3B8]">Platform / Build</span>
                      <span className="font-medium text-slate-200 text-right">
                        {activeStory.solutionUsed}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#94A3B8]">Delivery Speed</span>
                      <span className="font-mono tabular-nums text-[#10B981] font-medium">
                        {activeStory.timeline}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#94A3B8]">Verification</span>
                      <span className="inline-flex items-center gap-1 text-slate-200 font-medium">
                        <BadgeCheck className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                        Confirmed Client Account
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-800/80 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onBookConsultation}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                  >
                    Replicate This Result
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <Link
                    to={activeStory.solutionPath}
                    className="inline-flex items-center justify-center px-4 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                  >
                    Explore Solution
                  </Link>
                </div>
              </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Interactive Story Selector Strip */}
          <div
            role="tablist"
            aria-label="Select a client success story"
            className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {filteredStories.map((story, index) => {
              const isSelected = index === safeIndex;
              return (
                <button
                  key={story.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveIndex(index)}
                  className={`text-left rounded-xl p-4 border transition-colors ${
                    isSelected
                      ? 'bg-[#060B19] border-[#10B981]/55 shadow-[0_10px_28px_-14px_rgba(16,185,129,0.35)]'
                      : 'bg-[#060B19]/50 border-slate-800/80 hover:border-slate-700 hover:bg-[#060B19]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-sm font-bold text-[#FBBF24]">
                      {story.metricHeadline}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981] whitespace-nowrap">
                      <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Verified
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-white truncate">
                    {story.organization}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8] truncate">
                    {story.author} · {story.solutionUsed}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
