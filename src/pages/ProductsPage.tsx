import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Check, LayoutDashboard } from 'lucide-react';
import { KeywordProPricingModal } from '../components/KeywordProPricingModal';
import {
  AmbientGridBackdrop,
  MOTION_EASE,
  MotionReveal,
  SPRING_SNAPPY,
} from '../components/MotionGraphics';
import { ProductDemoModal } from '../components/ProductDemoModal';
import { SafeImage } from '../components/SafeImage';
import { SubscribeModal } from '../components/SubscribeModal';
import {
  AI_ASSISTANT_PRICING_PLANS,
  ALL_PRODUCT_PRICING_PLANS,
  DEFAULT_PRICING_PLANS,
  DEFAULT_SAAS_PRODUCTS,
  getProductLifetimePrice,
} from '../data/catalogDefaults';
import {
  loadKeywordProState,
  saveKeywordProState,
  type AirtmOrderRecord,
} from '../data/keywordProDefaults';
import { fetchPlans, fetchProducts } from '../services/firestoreService';
import type { BillingCycle, PricingPlan, ProductStatus, SaasProduct } from '../types/domain';

type StatusFilter = 'ALL' | ProductStatus;

export function ProductsPage() {
  const [products, setProducts] = useState<SaasProduct[]>(DEFAULT_SAAS_PRODUCTS);
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [demoProduct, setDemoProduct] = useState<SaasProduct | null>(null);
  const [subscribeProduct, setSubscribeProduct] = useState<SaasProduct | null>(null);
  const [subscribeCycle, setSubscribeCycle] = useState<BillingCycle>('MONTHLY');
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [keywordProPricingOpen, setKeywordProPricingOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [prodRes, planRes] = await Promise.all([fetchProducts(), fetchPlans()]);
        if (mounted) {
          setProducts(prodRes.items);
          setPlans(planRes.items);
        }
      } catch (err) {
        console.error('Products catalog load fallback:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const orderedProducts = [...products].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  const sequentialProducts = orderedProducts
    .map((product, idx) => ({
      product,
      sequenceNumber: String(idx + 1).padStart(2, '0'),
    }))
    .filter(({ product }) => statusFilter === 'ALL' || product.status === statusFilter);

  const handleOpenSubscribe = (product: SaasProduct) => {
    if (product.id === 'growbiz-keyword-pro') {
      setKeywordProPricingOpen(true);
      return;
    }
    setSubscribeCycle('MONTHLY');
    setSubscribeProduct(product);
    setSubscribeOpen(true);
  };

  const handleOpenLifetime = (product: SaasProduct) => {
    setSubscribeCycle('LIFETIME');
    setSubscribeProduct(product);
    setSubscribeOpen(true);
  };

  const handleActivateKeywordProPlan = (order: AirtmOrderRecord) => {
    const current = loadKeywordProState();
    saveKeywordProState({
      ...current,
      activePlanId: order.planId,
      airtmOrders: [order, ...current.airtmOrders],
    });
  };

  return (
    <div className="relative overflow-hidden">
      <AmbientGridBackdrop />

      <div className="max-w-7xl mx-auto px-6 py-16">
        <MotionReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-slate-800/70">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#10B981] mb-2">
              SaaS Venture Studio · {orderedProducts.length} Products · 3 Plans Each
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              All Commercial <span className="text-metallic">SaaS Products</span>
            </h1>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              Every GrowBizAI platform organized in release sequence—ready for interactive sandbox
              evaluation, 14-day free trials, and isolated multi-branch provisioning.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <div
              className="inline-flex items-center p-1 glass-card rounded-lg"
              role="group"
              aria-label="Filter products by release status"
            >
              {(
                [
                  { id: 'ALL', label: `All Products (${orderedProducts.length})` },
                  {
                    id: 'LIVE',
                    label: `Live (${orderedProducts.filter((p) => p.status === 'LIVE').length})`,
                  },
                  {
                    id: 'COMING_SOON',
                    label: `Coming Soon (${orderedProducts.filter((p) => p.status === 'COMING_SOON').length})`,
                  },
                ] as const
              ).map((tab) => {
                const isSelected = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`relative px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isSelected ? 'text-[#060B19]' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="products-status-filter"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md btn-primary-glow"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="font-mono tabular-nums text-xs text-[#94A3B8]">
              {sequentialProducts.length} of {orderedProducts.length}{' '}
              {orderedProducts.length === 1 ? 'platform' : 'platforms'} shown
            </span>
          </div>
        </MotionReveal>

        <section className="py-14">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((slot) => (
                <div key={slot} className="h-[520px] glass-card rounded-xl animate-pulse" />
              ))}
            </div>
          ) : sequentialProducts.length === 0 ? (
            <div className="glass-card rounded-xl p-10 text-center">
              <p className="text-sm text-[#94A3B8]">
                No products match the selected filter right now.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className="mt-4 px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {sequentialProducts.map(({ product, sequenceNumber }, idx) => (
                <motion.article
                  key={product.id}
                  layout
                  initial={{ opacity: 1, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.025, 0.2),
                    ease: MOTION_EASE,
                  }}
                  className="glass-card-navy-gold rounded-xl overflow-x-clip h-full flex flex-col justify-between"
                >
                  <div className="flex-1 flex flex-col">
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-t-xl border-b border-[#FBBF24]/15">
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        fallbackLabel={product.name}
                        className={
                          product.id === 'medicore-hms'
                            ? 'w-full h-full object-cover object-top'
                            : 'w-full h-full object-cover'
                        }
                      />
                    </div>

                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-2">
                        <span className="font-mono tabular-nums font-semibold text-[#FBBF24]">
                          {sequenceNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            product.status === 'LIVE'
                              ? 'text-[#10B981] font-medium'
                              : 'text-[#FBBF24] font-medium'
                          }
                        >
                          {product.status === 'LIVE' ? 'Live' : 'Coming Soon'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{product.category}</span>
                      </div>

                      <h2 className="font-display text-xl font-semibold text-white">
                        {product.name}
                      </h2>
                      <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                        {product.tagline}
                      </p>
                      <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">
                        {product.description}
                      </p>

                      {(() => {
                        const lifetimePrice = getProductLifetimePrice(product.id);
                        return (
                          <div className="mt-4 pt-3 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              {product.id === 'personal-ai-assistant' ? (
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-mono tabular-nums text-2xl font-bold text-[#FBBF24]">
                                    $49
                                  </span>
                                  <span className="text-xs font-medium text-[#94A3B8]">/mo</span>
                                </div>
                              ) : product.id === 'growbiz-keyword-pro' ? (
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-mono tabular-nums text-sm font-bold text-[#FBBF24]">
                                    Starts at $9/mo • 3 Plans Available
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-baseline gap-1.5">
                                  <span className="text-xs font-medium text-[#94A3B8]">From</span>
                                  <span className="font-mono tabular-nums text-2xl font-bold text-[#FBBF24]">
                                    ${product.startingPrice}
                                  </span>
                                  <span className="text-xs font-medium text-[#94A3B8]">/mo</span>
                                </div>
                              )}
                              {lifetimePrice !== null && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenLifetime(product)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#10B981]/10 hover:bg-[#10B981]/20 border border-[#10B981]/40 hover:border-[#FBBF24]/60 text-[11px] font-semibold text-[#10B981] hover:text-[#FCD34D] transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <span>One-Time / Lifetime:</span>
                                  <span className="font-mono tabular-nums font-bold text-[#FBBF24]">
                                    ${lifetimePrice}
                                  </span>
                                </button>
                              )}
                            </div>
                            {product.id === 'personal-ai-assistant' ? (
                              <span className="text-[11px] font-medium text-[#10B981] whitespace-nowrap">
                                14-Day Free Trial Included
                              </span>
                            ) : product.id === 'growbiz-keyword-pro' ? (
                              <span className="text-[11px] font-medium text-[#10B981] whitespace-nowrap">
                                14-Day Free Trial
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-[#10B981] whitespace-nowrap">
                                {product.status === 'LIVE' ? '14-Day Free Trial' : 'Early access'}
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      <ul className="mt-4 space-y-2 text-xs text-slate-300">
                        {product.highlights.slice(0, 3).map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      <Link
                        to={`/pricing?product=${product.id}`}
                        className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981] hover:text-[#FBBF24] transition-colors"
                      >
                        Compare all 3 subscription plans
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>

                  <div className="mt-auto px-6 py-4 border-t border-[#FBBF24]/15 bg-[#060B19]/75 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setDemoProduct(product)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                    >
                      Live Demo
                      <LayoutDashboard className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenSubscribe(product)}
                      className="flex-1 inline-flex items-center justify-center px-3 py-2.5 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
                    >
                      {product.id === 'growbiz-keyword-pro'
                        ? 'View Plans & Subscribe'
                        : product.status === 'COMING_SOON'
                          ? 'Join Early Access'
                          : 'Subscribe'}
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>

        <section className="pt-12 border-t border-slate-800/70">
          <div className="glass-card rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-xl font-semibold text-white">
                Need Multi-Branch Deployment or Custom AI Integrations?
              </h2>
              <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                Compare SaaS seat tiers or schedule a direct architecture review to connect any
                GrowBizAI product with your existing CRM, ERP, or WhatsApp Business pipeline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/pricing"
                className="px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                Compare Pricing Tiers
              </Link>
              <Link
                to="/#consultation"
                className="px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
              >
                Book Consultation
              </Link>
            </div>
          </div>
        </section>
      </div>

      <ProductDemoModal
        product={demoProduct}
        onClose={() => setDemoProduct(null)}
        onSubscribe={(prod) => handleOpenSubscribe(prod)}
      />

      <SubscribeModal
        isOpen={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
        products={orderedProducts}
        plans={[
          ...ALL_PRODUCT_PRICING_PLANS,
          ...plans.filter((p) => !ALL_PRODUCT_PRICING_PLANS.some((ap) => ap.id === p.id)),
          ...AI_ASSISTANT_PRICING_PLANS.filter(
            (p) =>
              !plans.some((existing) => existing.id === p.id) &&
              !ALL_PRODUCT_PRICING_PLANS.some((ap) => ap.id === p.id),
          ),
        ]}
        initialProduct={subscribeProduct}
        initialCycle={subscribeCycle}
      />

      <KeywordProPricingModal
        isOpen={keywordProPricingOpen}
        onClose={() => setKeywordProPricingOpen(false)}
        activePlanId={loadKeywordProState().activePlanId}
        onActivatePlan={handleActivateKeywordProPlan}
        showWorkspaceLink
      />
    </div>
  );
}
