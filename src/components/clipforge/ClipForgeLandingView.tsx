import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Film,
  FileText,
  Scissors,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  CLIPFORGE_HERO_STUDIO_IMAGE,
  CLIPFORGE_PLANS,
  INITIAL_CLIPFORGE_STATE,
} from '../../data/clipforgeDefaults';
import type {
  ClipForgeBillingCycle,
  ClipForgeBrandKit,
  ClipForgePlan,
  ClipForgePlanId,
} from '../../types/clipforge';
import { ClipForgePreviewer } from './ClipForgePreviewer';

interface ClipForgeLandingViewProps {
  activePlanId: ClipForgePlanId;
  billingCycle: ClipForgeBillingCycle;
  brandKit: ClipForgeBrandKit;
  onChangeCycle: (cycle: ClipForgeBillingCycle) => void;
  onSelectPlan: (plan: ClipForgePlan) => void;
  onOpenNewProject: (loadSample?: boolean) => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
}

export function ClipForgeLandingView({
  activePlanId,
  billingCycle,
  brandKit,
  onChangeCycle,
  onSelectPlan,
  onOpenNewProject,
  onTriggerPaywall,
}: ClipForgeLandingViewProps) {
  const demoProject = INITIAL_CLIPFORGE_STATE.projects[0];
  const [selectedDemoClipIdx, setSelectedDemoClipIdx] = useState(0);
  const [heroImgError, setHeroImgError] = useState(false);

  const freePlan = CLIPFORGE_PLANS[0];
  const demoClip = demoProject.clips[selectedDemoClipIdx] ?? demoProject.clips[0];

  return (
    <div className="space-y-16 pb-12">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden rounded-2xl bg-[#111827] border border-slate-800 p-6 sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full bg-[#7C3AED]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-[#06B6D4]/15 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold tracking-wide text-[#06B6D4]">
              ClipForge AI · Powered by Gemini 2.5 Flash
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.12] text-balance">
              Turn 1 Long Video into 10+ Viral Clips &amp; Posts in Seconds
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
              Paste a YouTube URL or video transcript to extract scroll-stopping 9:16 short clips
              with virality scores, kinetic subtitles, X threads, LinkedIn posts, and SEO blog
              summaries automatically.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenNewProject(false)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110 transition-all shadow-lg shadow-[#7C3AED]/25 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Launch AI Video Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenNewProject(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[#0B0F19] border border-slate-700 text-slate-200 hover:border-[#06B6D4] hover:text-white transition-colors whitespace-nowrap"
              >
                <span>Try Sample Podcast Transcript</span>
              </button>
            </div>

            {/* Interactive Demo Clip Selector */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-medium text-slate-300">
                  Interactive Demo Preview — Select a Generated Hook:
                </span>
                <span className="font-mono tabular-nums text-[#06B6D4]">
                  {demoProject.clips.length} clips extracted
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {demoProject.clips.slice(0, 3).map((clip, idx) => {
                  const active = idx === selectedDemoClipIdx;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setSelectedDemoClipIdx(idx)}
                      className={`text-left p-3 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#7C3AED]/15 border-[#7C3AED] text-white'
                          : 'bg-[#0B0F19]/80 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-1">
                        <span>{clip.startTime}</span>
                        <span className="text-[#06B6D4] font-semibold">
                          {clip.viralityScore}/100
                        </span>
                      </div>
                      <p className="text-xs font-medium line-clamp-2">{clip.hookTitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ClipForgePreviewer
              projectTitle={demoProject.title}
              clip={demoClip}
              activePlan={
                CLIPFORGE_PLANS.find((p) => p.id === activePlanId) ?? freePlan
              }
              brandKit={brandKit}
              onTriggerPaywall={onTriggerPaywall}
              compact
            />
          </div>
        </div>
      </section>

      {/* 2. How It Works (3-Step Pipeline) */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#06B6D4]">How It Works</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              From One Long-Form Recording to Multi-Channel Distribution
            </h2>
          </div>
          <p className="text-sm text-slate-400 max-w-md">
            Built for podcasters, YouTubers, and B2B founders shipping daily across Shorts, X,
            LinkedIn, and SEO blogs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center justify-center text-[#A78BFA]">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-400">01. Input Source</p>
            <h3 className="font-display text-lg font-semibold text-white">
              Paste Video Link or Transcript
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Drop in a YouTube URL, upload a transcript file, or load a pre-built podcast script
              in one click.
            </p>
          </article>

          <article className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 flex items-center justify-center text-[#22D3EE]">
              <Scissors className="w-5 h-5" />
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-400">02. AI Detection</p>
            <h3 className="font-display text-lg font-semibold text-white">
              AI Finds Viral Hooks
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Gemini analyzes retention shifts, scores each segment out of 100, and pairs clips
              with dynamic spoken captions.
            </p>
          </article>

          <article className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#7C3AED]/15 border border-[#06B6D4]/40 flex items-center justify-center text-[#67E8F9]">
              <FileText className="w-5 h-5" />
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-400">03. Omnichannel Output</p>
            <h3 className="font-display text-lg font-semibold text-white">
              Export Shorts, Threads &amp; Blogs
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Preview vertical 9:16 clips with Hormozi-style subtitles and publish matching X
              threads, LinkedIn posts, and SEO blogs.
            </p>
          </article>
        </div>

        {/* Studio visual banner */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[200px]">
            {!heroImgError ? (
              <img
                src={CLIPFORGE_HERO_STUDIO_IMAGE}
                alt="Creator podcast studio recording long-form video for ClipForge AI"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#7C3AED]/20 to-[#06B6D4]/20 flex items-center justify-center">
                <Film className="w-10 h-10 text-[#06B6D4]" />
              </div>
            )}
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <p className="text-xs font-medium text-[#06B6D4]">Creator Workflow Efficiency</p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white text-balance">
              Save 4+ Hours of Manual Scrubbing on Every Episode
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Pre-loaded with 2 completed creator teardowns in your Clips Library so you can test
              subtitles, virality scores, and multi-platform copy right away.
            </p>
            <div>
              <button
                type="button"
                onClick={() => onOpenNewProject(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors whitespace-nowrap"
              >
                <span>Open AI Repurposing Engine</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Subscription Pricing Table */}
      <section className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#06B6D4]">Transparent Creator Pricing</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Scale Your Content Output on Autopilot
            </h2>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#111827] border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeCycle('monthly')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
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
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'yearly'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Yearly (Save 25%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {CLIPFORGE_PLANS.map((plan) => {
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            const isCurrent = plan.id === activePlanId;
            return (
              <article
                key={plan.id}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-colors ${
                  plan.isPopular
                    ? 'bg-[#111827] border-2 border-[#7C3AED] shadow-xl shadow-[#7C3AED]/15'
                    : 'bg-[#111827] border border-slate-800'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">{plan.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{plan.audience}</p>
                    </div>
                    {plan.isPopular && (
                      <span className="text-[11px] font-semibold text-[#06B6D4] whitespace-nowrap">
                        Most Popular
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-4xl font-bold text-white">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-400">
                      /mo{billingCycle === 'yearly' && price > 0 ? ' billed yearly' : ''}
                    </span>
                  </div>

                  <div className="py-2.5 px-3 rounded-lg bg-[#0B0F19] border border-slate-800 text-xs font-mono tabular-nums text-slate-300 flex items-center justify-between">
                    <span>Monthly Processing</span>
                    <span className="text-[#06B6D4] font-semibold">
                      {plan.monthlyMinutes.toLocaleString()} mins/mo
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan)}
                    disabled={isCurrent}
                    className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                      isCurrent
                        ? 'bg-slate-800 text-slate-400 cursor-default'
                        : plan.isPopular
                          ? 'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110'
                          : 'bg-[#0B0F19] border border-slate-700 text-white hover:border-[#7C3AED]'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Active Plan'
                      : plan.monthlyPrice === 0
                        ? 'Switch to Free'
                        : `Upgrade to ${plan.name}`}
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
