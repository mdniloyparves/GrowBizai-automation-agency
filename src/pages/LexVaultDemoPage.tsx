import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import { LexVaultInteractiveDemo } from '../components/LexVaultInteractiveDemo';
import { SubscribeModal } from '../components/SubscribeModal';
import {
  AI_ASSISTANT_PRICING_PLANS,
  ALL_PRODUCT_PRICING_PLANS,
  DEFAULT_PRICING_PLANS,
  DEFAULT_SAAS_PRODUCTS,
} from '../data/catalogDefaults';

export function LexVaultDemoPage() {
  const [subscribeOpen, setSubscribeOpen] = useState(false);

  const lexVaultProduct =
    DEFAULT_SAAS_PRODUCTS.find((p) => p.id === 'lexvault-ai') ?? DEFAULT_SAAS_PRODUCTS[2];
  const proPlan =
    ALL_PRODUCT_PRICING_PLANS.find((p) => p.id === 'lexvault-pro') ??
    DEFAULT_PRICING_PLANS.find((p) => p.id === 'saas-pro') ??
    DEFAULT_PRICING_PLANS[1];

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[420px]"
      >
        <div className="absolute -top-32 left-1/3 w-[480px] h-[480px] rounded-full bg-[#10B981]/[0.10] blur-[120px]" />
        <div className="absolute -top-24 right-1/4 w-[380px] h-[380px] rounded-full bg-[#FBBF24]/[0.08] blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-800/70">
          <div className="max-w-2xl">
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-white mb-4 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to All Products
            </Link>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-2">
              <span className="inline-flex items-center gap-1.5 text-[#10B981] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Live
              </span>
              <span aria-hidden="true">·</span>
              <span>Compliance &amp; Legal Ops</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FBBF24] font-medium">From $79/mo · 14-day trial</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              LexVault AI <span className="text-metallic">Live Demo Workspace</span>
            </h1>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              Evaluate citation-backed contract clause risk scoring, 90-day auto-renewal alerts, and
              SOC2/GDPR vendor audit readiness in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/pricing?product=lexvault-ai"
              className="px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
            >
              View Pricing &amp; Plans
            </Link>
            <button
              type="button"
              onClick={() => setSubscribeOpen(true)}
              className="px-5 py-2.5 text-sm font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
            >
              Start 14-Day Free Trial
            </button>
          </div>
        </div>

        <LexVaultInteractiveDemo />

        <div className="glass-card rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <span>Ready to Deploy LexVault AI for Your Legal &amp; Compliance Team?</span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
              {lexVaultProduct.highlights.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#FBBF24]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubscribeOpen(true)}
            className="px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0"
          >
            Subscribe — From $79/mo
          </button>
        </div>
      </div>

      <SubscribeModal
        isOpen={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
        products={DEFAULT_SAAS_PRODUCTS}
        plans={[...ALL_PRODUCT_PRICING_PLANS, ...DEFAULT_PRICING_PLANS, ...AI_ASSISTANT_PRICING_PLANS]}
        initialProduct={lexVaultProduct}
        initialPlan={proPlan}
      />
    </div>
  );
}
