import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bot, Check, Copy, CreditCard, Search, Shield } from 'lucide-react';
import { AirtmPaymentPanel } from '../components/AirtmPaymentPanel';
import { KeywordProPricingModal } from '../components/KeywordProPricingModal';
import {
  AmbientGridBackdrop,
  MOTION_EASE,
  MotionReveal,
  SPRING_SNAPPY,
} from '../components/MotionGraphics';
import { SubscribeModal } from '../components/SubscribeModal';
import { useAuth } from '../context/AuthContext';
import {
  AI_ASSISTANT_PRICING_PLANS,
  ALL_PRODUCT_PRICING_PLANS,
  DEFAULT_PRICING_PLANS,
  DEFAULT_SAAS_PRODUCTS,
  getPlansForProduct,
} from '../data/catalogDefaults';
import {
  loadKeywordProState,
  saveKeywordProState,
  type AirtmOrderRecord,
} from '../data/keywordProDefaults';
import {
  AIRTM_RECIPIENT_EMAIL,
  BKASH_NAGAD_NUMBER,
  fetchPlans,
  fetchProducts,
  getOrCreateUserAIQuota,
} from '../services/firestoreService';
import type { BillingCycle, PricingPlan, SaasProduct, UserAIQuota } from '../types/domain';

export function PricingPage() {
  const { profile, isAdmin } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [products, setProducts] = useState<SaasProduct[]>(DEFAULT_SAAS_PRODUCTS);
  const [userQuota, setUserQuota] = useState<UserAIQuota | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [loading, setLoading] = useState(true);

  const initialProductParam = searchParams.get('product');
  const [activeProductId, setActiveProductId] = useState<string>(
    initialProductParam || DEFAULT_SAAS_PRODUCTS[0].id,
  );
  const [priceListQuery, setPriceListQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [keywordProModalOpen, setKeywordProModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<SaasProduct | null>(null);
  const [airtmPlanId, setAirtmPlanId] = useState<string>('');
  const [copiedHeaderAirtm, setCopiedHeaderAirtm] = useState(false);
  const [copiedHeaderWallet, setCopiedHeaderWallet] = useState(false);

  const explorerRef = useRef<HTMLElement | null>(null);
  const airtmSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [planRes, prodRes] = await Promise.all([fetchPlans(), fetchProducts()]);
        if (mounted) {
          setPlans(planRes.items);
          setProducts(prodRes.items);
        }
      } catch (err) {
        console.error('Pricing load fallback:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const paramProd = searchParams.get('product');
    if (paramProd && products.some((p) => p.id === paramProd)) {
      setActiveProductId(paramProd);
    } else if (!products.some((p) => p.id === activeProductId) && products[0]) {
      setActiveProductId(products[0].id);
    }
  }, [searchParams, products, activeProductId]);

  useEffect(() => {
    let mounted = true;
    if (!profile) {
      setUserQuota(null);
      return;
    }
    getOrCreateUserAIQuota(profile)
      .then((quota) => {
        if (mounted) setUserQuota(quota);
      })
      .catch(() => {
        // ignore quota fetch errors on public pricing view
      });
    return () => {
      mounted = false;
    };
  }, [profile]);

  const activeProduct =
    products.find((p) => p.id === activeProductId) ?? products[0] ?? DEFAULT_SAAS_PRODUCTS[0];
  const activeProductPlans = getPlansForProduct(activeProduct?.id, plans);
  const agencyPlans = plans.filter((p) => p.category === 'AGENCY');

  const airtmSelectedPlan =
    activeProductPlans.find((p) => p.id === airtmPlanId) ??
    activeProductPlans.find((p) => p.isPopular) ??
    activeProductPlans[1] ??
    activeProductPlans[0];

  const handleCopyHeaderAirtm = async () => {
    try {
      await navigator.clipboard.writeText(AIRTM_RECIPIENT_EMAIL);
      setCopiedHeaderAirtm(true);
      setTimeout(() => setCopiedHeaderAirtm(false), 2200);
    } catch {
      setCopiedHeaderAirtm(false);
    }
  };

  const handleCopyHeaderWallet = async () => {
    try {
      await navigator.clipboard.writeText(BKASH_NAGAD_NUMBER);
      setCopiedHeaderWallet(true);
      setTimeout(() => setCopiedHeaderWallet(false), 2200);
    } catch {
      setCopiedHeaderWallet(false);
    }
  };

  const personalAssistantProduct =
    products.find((p) => p.id === 'personal-ai-assistant') ??
    DEFAULT_SAAS_PRODUCTS.find((p) => p.id === 'personal-ai-assistant') ??
    null;

  const filteredPriceListProducts = useMemo(() => {
    const q = priceListQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q),
    );
  }, [products, priceListQuery]);

  const handleSelectProduct = (productId: string, scrollToExplorer = false) => {
    setActiveProductId(productId);
    setSearchParams({ product: productId }, { replace: true });
    if (scrollToExplorer && explorerRef.current) {
      explorerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.replace(/^#/, '');
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const openSubscribe = (plan: PricingPlan, productOverride?: SaasProduct | null) => {
    const targetProduct =
      productOverride === null ? null : (productOverride ?? activeProduct ?? null);
    if (targetProduct?.id === 'growbiz-keyword-pro') {
      setKeywordProModalOpen(true);
      return;
    }
    setSelectedPlan(plan);
    setSelectedProduct(targetProduct);
    setModalOpen(true);
  };

  const handleActivateKeywordProPlan = (order: AirtmOrderRecord) => {
    const current = loadKeywordProState();
    saveKeywordProState({
      ...current,
      activePlanId: order.planId,
      airtmOrders: [order, ...current.airtmOrders],
    });
  };

  const modalPlans = useMemo(() => {
    const combined = [...ALL_PRODUCT_PRICING_PLANS, ...plans, ...AI_ASSISTANT_PRICING_PLANS];
    const seen = new Set<string>();
    return combined.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [plans]);

  return (
    <div className="relative overflow-hidden">
      <AmbientGridBackdrop />

      <div className="max-w-7xl mx-auto px-6 py-16">
        <MotionReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-slate-800/70">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#10B981] mb-2">
              Global USD Pricing · 3 Subscription Plans Per Product
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Complete <span className="text-metallic">Product Price List</span> &amp; 3-Tier
              Subscriptions
            </h1>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              All {products.length} GrowBizAI SaaS products include 3 tailored subscription plans,
              SSL tenant isolation, and instant launch access via your Client Portal.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#price-list"
                className="px-4 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                All-Products Price List
              </a>
              <div
                className="inline-flex items-center p-1 glass-card rounded-lg"
                role="group"
                aria-label="Billing interval"
              >
                {(['MONTHLY', 'YEARLY'] as const).map((cycle) => {
                  const active = billingCycle === cycle;
                  return (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setBillingCycle(cycle)}
                      className={`relative px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        active ? 'text-[#060B19]' : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="pricing-billing-toggle"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-md btn-primary-glow"
                        />
                      )}
                      <span className="relative z-10">
                        {cycle === 'MONTHLY' ? 'Monthly' : 'Yearly'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <span className="text-xs text-[#10B981] font-medium">
              Save up to 20% on annual commitments
            </span>
          </div>
        </MotionReveal>

        {/* Payment Methods Banner (AirTM, bKash & Nagad) */}
        <div className="mt-6 rounded-xl bg-[#091229]/90 border border-[#FBBF24]/35 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FBBF24]/15 border border-[#FBBF24]/30 flex items-center justify-center shrink-0 mt-0.5">
              <CreditCard className="w-4 h-4 text-[#FBBF24]" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FCD34D]">
                Accepted Payment Gateways: AirTM · bKash · Nagad
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">
                AirTM:{' '}
                <span className="font-mono font-semibold text-white select-all">
                  {AIRTM_RECIPIENT_EMAIL}
                </span>{' '}
                · bKash &amp; Nagad:{' '}
                <span className="font-mono font-semibold text-white select-all">
                  {BKASH_NAGAD_NUMBER}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyHeaderAirtm()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] hover:bg-[#10B981]/25 transition-colors whitespace-nowrap"
            >
              {copiedHeaderAirtm ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedHeaderAirtm ? 'Copied Email!' : 'Copy AirTM'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyHeaderWallet()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] hover:bg-[#10B981]/25 transition-colors whitespace-nowrap"
            >
              {copiedHeaderWallet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedHeaderWallet ? 'Copied Number!' : 'Copy bKash / Nagad'}
            </button>
            <a
              href="#airtm-checkout"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
            >
              Confirm Payment
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* 1. Interactive Per-Product 3 Subscription Plans */}
        <section id="product-plans" ref={explorerRef} className="py-12 scroll-mt-20">
          <div className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-xl font-semibold text-white">
                  {activeProduct.name} — 3 Subscription Plans
                </h2>
                {activeProduct.id === 'personal-ai-assistant' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
                    <span className="font-mono font-semibold text-[#FBBF24]">$49 /mo</span>
                    <span aria-hidden="true">·</span>
                    <span>14-Day Free Trial Included</span>
                  </span>
                )}
                {(activeProduct.id === 'coachpulse-ai' ||
                  activeProduct.id === 'voxflow-ai' ||
                  activeProduct.id === 'growbiz-keyword-pro') && (
                  <span className="text-xs font-semibold text-[#10B981]">
                    · 14-Day Free Trial
                  </span>
                )}
              </div>
              <p className="text-sm text-[#94A3B8] mt-1">
                {activeProduct.category} · {activeProduct.tagline}
              </p>
            </div>
            {activeProduct.appUrl.startsWith('/') && (
              <Link
                to={activeProduct.appUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap shrink-0"
              >
                Open {activeProduct.name} Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {/* Interactive Product Switcher */}
          <div
            className="flex flex-wrap gap-2 mb-8"
            role="tablist"
            aria-label="Select SaaS product to inspect its 3 subscription plans"
          >
            {products.map((prod) => {
              const isSelected = prod.id === activeProduct.id;
              return (
                <button
                  key={prod.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectProduct(prod.id)}
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-transparent text-white'
                      : 'bg-[#091229]/60 border-slate-800 text-[#94A3B8] hover:text-white hover:border-slate-600'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="pricing-product-tab"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-[#10B981]/15 border border-[#10B981]"
                    />
                  )}
                  <span className="relative z-10">{prod.name}</span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-[420px] glass-card rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeProduct.id}-${billingCycle}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: MOTION_EASE }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch"
              >
                {activeProductPlans.map((plan) => {
                  const unitPrice =
                    billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
                  return (
                    <motion.div
                      key={plan.id}
                      whileHover={{ y: -4 }}
                      transition={SPRING_SNAPPY}
                      className={`rounded-xl p-7 flex flex-col justify-between ${
                        plan.isPopular ? 'glass-card-popular' : 'glass-card glass-card-hover'
                      }`}
                    >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold text-white">
                          {plan.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold whitespace-nowrap">
                          {(activeProduct.id === 'coachpulse-ai' ||
                            activeProduct.id === 'voxflow-ai' ||
                            activeProduct.id === 'growbiz-keyword-pro') && (
                            <span className="text-[#10B981]">14-Day Free Trial</span>
                          )}
                          {plan.isPopular && (
                            <span className="uppercase tracking-wider text-[#FBBF24]">
                              Most Popular
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed min-h-[2.25rem]">
                        {plan.audience}
                      </p>

                      <div className="mt-6 pb-6 border-b border-slate-800/70">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono tabular-nums text-4xl font-bold text-[#FBBF24]">
                            ${unitPrice}
                          </span>
                          <span className="text-xs text-[#94A3B8]">/ month USD</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {unitPrice === 0
                            ? 'Free starter tier · no card required'
                            : `${billingCycle === 'YEARLY' ? `Billed $${unitPrice * 12} annually` : 'Billed monthly'}${
                                plan.trialDays > 0 ? ' · 14-Day Free Trial Included' : ' · cancel anytime'
                              }`}
                        </p>
                      </div>

                      <ul className="mt-6 space-y-3 text-sm text-slate-300">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8 pt-4">
                      <button
                        type="button"
                        onClick={() => openSubscribe(plan, activeProduct)}
                        className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg whitespace-nowrap ${
                          plan.isPopular ? 'btn-primary-glow' : 'btn-secondary-glass'
                        }`}
                      >
                        {unitPrice === 0
                          ? `Start ${plan.name}`
                          : plan.trialDays > 0
                            ? `Start ${plan.trialDays}-Day Free Trial`
                            : 'Subscribe Now'}
                      </button>
                    </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          )}

          {/* Direct AirTM Subscription Confirmation Section */}
          {!loading && airtmSelectedPlan && (
            <section
              id="airtm-checkout"
              ref={airtmSectionRef}
              className="mt-10 pt-8 border-t border-slate-800/70 scroll-mt-24 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#FCD34D] uppercase tracking-wider">
                    Direct Subscription Checkout
                  </p>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    Confirm Your Payment for {activeProduct.name}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Choose AirTM, bKash, or Nagad below, transfer the subscription amount, and
                    submit your Transaction ID to our Admin verification queue.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="pricing-airtm-tier" className="text-xs text-[#94A3B8]">
                    Selected Tier:
                  </label>
                  <select
                    id="pricing-airtm-tier"
                    value={airtmSelectedPlan.id}
                    onChange={(e) => setAirtmPlanId(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold input-obsidian rounded-lg border-[#FBBF24]/35"
                  >
                    {activeProductPlans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} ($
                        {billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice}/mo)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <AirtmPaymentPanel
                productId={activeProduct.id}
                productName={activeProduct.name}
                appUrl={activeProduct.appUrl}
                planId={airtmSelectedPlan.id}
                planName={airtmSelectedPlan.name}
                billingCycle={billingCycle}
                unitMonthlyPrice={
                  billingCycle === 'YEARLY'
                    ? airtmSelectedPlan.yearlyPrice
                    : airtmSelectedPlan.monthlyPrice
                }
                trialDays={airtmSelectedPlan.trialDays}
                showCompanyField
              />
            </section>
          )}
        </section>

        {/* 2. Complete All-Products Price List */}
        <section id="price-list" className="py-14 border-t border-slate-800/70 scroll-mt-20">
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#10B981] mb-1.5">
                All {products.length} Products · 3 Plans Each
              </p>
              <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                Master <span className="text-metallic">Price List</span>
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1">
                Compare Tier 1, Tier 2 (Most Popular), and Tier 3 monthly rates across every product.
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={priceListQuery}
                onChange={(e) => setPriceListQuery(e.target.value)}
                placeholder="Filter products or categories..."
                aria-label="Filter products in price list"
                className="w-full pl-9 pr-3 py-2 text-xs input-obsidian rounded-lg"
              />
            </div>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-[#060B19]/70 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    <th className="py-3.5 px-5">Product</th>
                    <th className="py-3.5 px-4">Plan 1 (Starter)</th>
                    <th className="py-3.5 px-4">Plan 2 (Popular)</th>
                    <th className="py-3.5 px-4">Plan 3 (Scale / Enterprise)</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {filteredPriceListProducts.map((prod) => {
                    const tierPlans = getPlansForProduct(prod.id, plans);
                    const [t1, t2, t3] = tierPlans;
                    const priceOf = (plan?: PricingPlan) =>
                      plan
                        ? billingCycle === 'YEARLY'
                          ? plan.yearlyPrice
                          : plan.monthlyPrice
                        : prod.startingPrice;
                    const isFocused = prod.id === activeProduct.id;

                    return (
                      <tr
                        key={prod.id}
                        className={`transition-colors ${
                          isFocused ? 'bg-[#10B981]/[0.06]' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-4 px-5 align-top">
                          <div className="font-display font-semibold text-white">{prod.name}</div>
                          <div className="text-xs text-[#94A3B8] mt-0.5">{prod.category}</div>
                          {prod.id === 'personal-ai-assistant' && (
                            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#10B981]">
                              <span className="font-mono text-[#FBBF24]">$49 /mo</span>
                              <span>· 14-Day Free Trial Included</span>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 align-top">
                          {t1 && (
                            <div>
                              <div className="text-xs text-slate-300 font-medium">{t1.name}</div>
                              <div className="font-mono tabular-nums text-base font-bold text-white mt-0.5">
                                ${priceOf(t1)}
                                <span className="text-[11px] font-normal text-[#94A3B8]">/mo</span>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 align-top">
                          {t2 && (
                            <div>
                              <div className="text-xs text-[#FBBF24] font-medium">{t2.name}</div>
                              <div className="font-mono tabular-nums text-base font-bold text-[#FBBF24] mt-0.5">
                                ${priceOf(t2)}
                                <span className="text-[11px] font-normal text-[#94A3B8]">/mo</span>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 align-top">
                          {t3 && (
                            <div>
                              <div className="text-xs text-slate-300 font-medium">{t3.name}</div>
                              <div className="font-mono tabular-nums text-base font-bold text-white mt-0.5">
                                ${priceOf(t3)}
                                <span className="text-[11px] font-normal text-[#94A3B8]">/mo</span>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-5 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleSelectProduct(prod.id, true)}
                              className="px-3 py-1.5 text-xs font-medium btn-secondary-glass rounded-md whitespace-nowrap"
                            >
                              View 3 Plans
                            </button>
                            {t2 && (
                              <button
                                type="button"
                                onClick={() => openSubscribe(t2, prod)}
                                className="px-3 py-1.5 text-xs font-semibold btn-primary-glow rounded-md whitespace-nowrap"
                              >
                                Subscribe
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPriceListProducts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-[#94A3B8]">
                        No products matched &ldquo;{priceListQuery}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 3. Dedicated Personal AI Assistant Plans */}
        <section id="ai-assistant-plans" className="py-14 border-t border-slate-800/70">
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#10B981] mb-1.5">
                Personal AI Assistant SaaS · $49 /mo · 14-Day Free Trial Included
              </p>
              <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                Personal AI Assistant <span className="text-metallic">Plans</span>
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
                Dedicated quota tiers synced directly with your{' '}
                <span className="text-white">/ai-assistant</span> workspace and managed via Admin
                Console User Quota &amp; Access Control.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {userQuota && (
                <span className="px-3 py-1.5 rounded-lg bg-[#091229] border border-[#10B981]/30 text-xs text-slate-200 font-mono tabular-nums">
                  Active: <strong className="text-[#FBBF24]">{userQuota.plan_tier}</strong> ·{' '}
                  {userQuota.messages_used}/{userQuota.monthly_limit} msgs
                </span>
              )}
              <Link
                to="/ai-assistant"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                <Bot className="w-3.5 h-3.5 text-[#10B981]" />
                Open /ai-assistant Workspace
              </Link>
              {isAdmin && (
                <Link
                  to="/admin?tab=ai-saas"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5" />
                  Manage User Quotas
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {AI_ASSISTANT_PRICING_PLANS.map((aiPlan) => {
              const unitPrice =
                billingCycle === 'YEARLY' ? aiPlan.yearlyPrice : aiPlan.monthlyPrice;
              const isCurrentTier = userQuota?.plan_tier === aiPlan.tier;

              return (
                <article
                  key={aiPlan.id}
                  className={`rounded-xl p-7 flex flex-col justify-between ${
                    aiPlan.isPopular ? 'glass-card-popular' : 'glass-card-navy-gold'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {aiPlan.name}
                      </h3>
                      {isCurrentTier ? (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                          Current Tier
                        </span>
                      ) : aiPlan.isPopular ? (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                          Recommended
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-[#94A3B8]">
                          {aiPlan.tier}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed min-h-[2.25rem]">
                      {aiPlan.audience}
                    </p>

                    <div className="mt-6 pb-6 border-b border-slate-800/70">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono tabular-nums text-4xl font-bold text-[#FBBF24]">
                            ${unitPrice}
                          </span>
                          <span className="text-xs text-[#94A3B8]">/ month</span>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#10B981]">
                          {aiPlan.monthlyQuota.toLocaleString()} msgs/mo
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {unitPrice === 0
                          ? 'Free starter tier · synced to UserAIQuota'
                          : `${billingCycle === 'YEARLY' ? `Billed $${unitPrice * 12} annually` : 'Billed monthly'}${
                              aiPlan.trialDays > 0 ? ' · 14-Day Free Trial Included' : ' · cancel anytime'
                            }`}
                      </p>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm text-slate-300">
                      {aiPlan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 pt-4 space-y-2.5">
                    {aiPlan.tier === 'Free' ? (
                      <Link
                        to="/ai-assistant"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
                      >
                        Open /ai-assistant Workspace
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openSubscribe(aiPlan, personalAssistantProduct)}
                          className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg whitespace-nowrap ${
                            aiPlan.isPopular ? 'btn-gold-glow' : 'btn-primary-glow'
                          }`}
                        >
                          Subscribe / Upgrade
                        </button>
                        <Link
                          to="/ai-assistant"
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#10B981] hover:text-[#FBBF24] transition-colors whitespace-nowrap"
                        >
                          Open /ai-assistant Workspace
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. Custom AI Agency Retainers */}
        <section className="pt-14 border-t border-slate-800/70">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Custom AI Agency Retainers
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1">
                Dedicated engineering capacity for custom AI agents, CRM integrations, and bespoke
                SaaS builds.
              </p>
            </div>
            <Link
              to="/#consultation"
              className="text-xs font-medium text-[#10B981] hover:text-[#FBBF24] transition-colors whitespace-nowrap"
            >
              Request Custom Architecture Scope →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {agencyPlans.map((plan) => {
              const unitPrice =
                billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.id}
                  className="glass-card glass-card-hover rounded-xl p-8 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-display text-xl font-semibold text-white">{plan.name}</h3>
                      <div className="text-right">
                        <span className="font-mono tabular-nums text-2xl font-bold text-white">
                          ${unitPrice.toLocaleString()}
                        </span>
                        <span className="text-xs text-[#94A3B8]"> / mo</span>
                      </div>
                    </div>
                    <p className="text-sm text-[#94A3B8] mt-2">{plan.audience}</p>

                    <ul className="mt-6 pt-6 border-t border-slate-800/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 flex items-center justify-between gap-4 pt-4 border-t border-slate-800/70">
                    <span className="text-xs text-[#94A3B8]">
                      Dedicated engineering pod · SLA included
                    </span>
                    <button
                      type="button"
                      onClick={() => openSubscribe(plan, null)}
                      className="px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                    >
                      Subscribe Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <SubscribeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        products={products}
        plans={modalPlans}
        initialProduct={selectedProduct}
        initialPlan={selectedPlan}
        initialCycle={billingCycle}
      />

      <KeywordProPricingModal
        isOpen={keywordProModalOpen}
        onClose={() => setKeywordProModalOpen(false)}
        activePlanId={loadKeywordProState().activePlanId}
        onActivatePlan={handleActivateKeywordProPlan}
        showWorkspaceLink
      />
    </div>
  );
}
