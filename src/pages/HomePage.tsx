import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3, Check, CheckCircle2, ChevronRight, FileSpreadsheet, Languages, LayoutDashboard, Link2 } from 'lucide-react';
import { AiRoiCalculator, type RoiEstimateSummary } from '../components/AiRoiCalculator';
import { ClientTestimonialsCarousel } from '../components/ClientTestimonialsCarousel';
import { FaqSection } from '../components/FaqSection';
import { GrowBizIntroVideo } from '../components/GrowBizIntroVideo';
import { KeywordProPricingModal } from '../components/KeywordProPricingModal';
import {
  AmbientGridBackdrop,
  AutomationPipelineGraphic,
  CountUpMetric,
  MOTION_EASE,
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
  SPRING_SNAPPY,
} from '../components/MotionGraphics';
import { OperationalAnalyticsDrawer } from '../components/OperationalAnalyticsDrawer';
import { ProductDemoModal } from '../components/ProductDemoModal';
import { SafeImage } from '../components/SafeImage';
import { SubscribeModal } from '../components/SubscribeModal';
import { WorkflowPerformanceDashboard } from '../components/WorkflowPerformanceDashboard';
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
import {
  downloadCrmExportCsv,
  fetchCrmStatus,
  syncLeadToCrms,
  type CrmStatusResponse,
  type CrmSyncResponse,
  type CrmTarget,
} from '../services/crmSyncService';
import { fetchPlans, fetchProducts, submitLead } from '../services/firestoreService';
import type { BillingCycle, PricingPlan, SaasProduct } from '../types/domain';
import { DISPOSABLE_EMAIL_ERROR_MESSAGE, isDisposableEmail } from '../utils/emailValidation';

export function HomePage() {
  const location = useLocation();
  const [products, setProducts] = useState<SaasProduct[]>(DEFAULT_SAAS_PRODUCTS);
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PRICING_PLANS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [demoProduct, setDemoProduct] = useState<SaasProduct | null>(null);
  const [subscribeProduct, setSubscribeProduct] = useState<SaasProduct | null>(null);
  const [subscribeCycle, setSubscribeCycle] = useState<BillingCycle>('MONTHLY');
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [keywordProPricingOpen, setKeywordProPricingOpen] = useState(false);
  const [analyticsDrawerOpen, setAnalyticsDrawerOpen] = useState(false);

  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadService, setLeadService] = useState('WhatsApp & CRM Automation');
  const [leadBudget, setLeadBudget] = useState('Custom Project ($3,000 - $10,000)');
  const [leadMessage, setLeadMessage] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [submittedLeadId, setSubmittedLeadId] = useState<string | null>(null);
  const [appliedRoiSummary, setAppliedRoiSummary] = useState<RoiEstimateSummary | null>(null);
  const [crmStatus, setCrmStatus] = useState<CrmStatusResponse>({
    hubspot: { configured: false, mode: 'unconfigured' },
    salesforce: { configured: false, mode: 'unconfigured' },
  });
  const [leadCrmTargets, setLeadCrmTargets] = useState<CrmTarget[]>(['hubspot', 'salesforce']);
  const [leadCrmSyncResult, setLeadCrmSyncResult] = useState<{
    syncResponse: CrmSyncResponse | null;
    leadSnapshot: {
      name: string;
      email: string;
      company: string;
      service: string;
      budget: string;
      message: string;
    };
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [prodRes, planRes, crmRes] = await Promise.all([
          fetchProducts(),
          fetchPlans(),
          fetchCrmStatus(),
        ]);
        if (mounted) {
          setProducts(prodRes.items);
          setPlans(planRes.items);
          setCrmStatus(crmRes);
          const activeCrms: CrmTarget[] = [];
          if (crmRes.hubspot.configured) activeCrms.push('hubspot');
          if (crmRes.salesforce.configured) activeCrms.push('salesforce');
          if (activeCrms.length > 0) {
            setLeadCrmTargets(activeCrms);
          }
        }
      } catch (err) {
        console.error('Catalog load fallback:', err);
      } finally {
        if (mounted) setLoadingCatalog(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (location.hash === '#consultation') {
      const el = document.getElementById('consultation');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else if (location.hash === '#products') {
      const el = document.getElementById('products');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleApplyRoiEstimate = (summary: RoiEstimateSummary) => {
    if (summary.presetLabel === 'Sales & WhatsApp Leads') {
      setLeadService('WhatsApp & CRM Automation');
    } else if (summary.presetLabel === 'Voice AI Reception') {
      setLeadService('AI Chatbots & Support Agents');
    } else {
      setLeadService('Custom AI Workflows');
    }

    if (summary.planMonthlyCost === 2400) {
      setLeadBudget('Automation Sprint ($2,400/mo)');
    } else {
      setLeadBudget('SaaS Plan ($19 - $199/mo)');
    }

    setAppliedRoiSummary(summary);
    setLeadMessage(
      `ROI Estimate (${summary.presetLabel}): ${summary.teamSize} staff × ${summary.weeklyHoursPerPerson} hrs/wk at $${summary.hourlyRate}/hr with ${summary.automationPct}% automation -> ~${summary.hoursSavedMonthly.toLocaleString()} hrs/mo saved and $${summary.netMonthlySavings.toLocaleString()}/mo net savings ($${summary.annualNetSavings.toLocaleString()}/yr) on ${summary.planLabel}.`,
    );
    setLeadError(null);
    setLeadFieldErrors((prev) => ({ ...prev, message: undefined }));
    setSubmittedLeadId(null);
    setLeadCrmSyncResult(null);
    scrollToSection('consultation');
  };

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

  const [leadFieldErrors, setLeadFieldErrors] = useState<{
    name?: string;
    email?: string;
    message?: string;
  }>({});

  const clearLeadFieldError = (field: 'name' | 'email' | 'message') => {
    if (leadError) setLeadError(null);
    if (leadFieldErrors[field]) {
      setLeadFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLeadError(null);

    const trimmedName = leadName.trim();
    const trimmedEmail = leadEmail.trim();
    const trimmedMessage = leadMessage.trim();

    const nextFieldErrors: { name?: string; email?: string; message?: string } = {};
    if (trimmedName.length < 2) {
      nextFieldErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = 'Enter a valid business email address.';
    } else if (isDisposableEmail(trimmedEmail)) {
      nextFieldErrors.email = DISPOSABLE_EMAIL_ERROR_MESSAGE;
    }
    if (trimmedMessage.length < 5) {
      nextFieldErrors.message = 'Please describe your workflow or project goals (min 5 characters).';
    }

    if (nextFieldErrors.name || nextFieldErrors.email || nextFieldErrors.message) {
      setLeadFieldErrors(nextFieldErrors);
      setLeadError(
        nextFieldErrors.name ||
          nextFieldErrors.email ||
          nextFieldErrors.message ||
          'Please complete all required fields.',
      );
      return;
    }

    setLeadFieldErrors({});
    setLeadSubmitting(true);
    try {
      const trimmedCompany = leadCompany.trim();
      const [created, crmResp] = await Promise.all([
        submitLead({
          name: trimmedName,
          email: trimmedEmail,
          company: trimmedCompany,
          serviceInterest: leadService,
          budgetRange: leadBudget,
          message: trimmedMessage,
        }),
        leadCrmTargets.length > 0
          ? syncLeadToCrms({
              source: 'consultation',
              targets: leadCrmTargets,
              contact: {
                name: trimmedName,
                email: trimmedEmail,
                company: trimmedCompany,
                serviceInterest: leadService,
                budgetRange: leadBudget,
                message: trimmedMessage,
              },
              ...(appliedRoiSummary
                ? {
                    roiSummary: {
                      presetLabel: appliedRoiSummary.presetLabel,
                      teamSize: appliedRoiSummary.teamSize,
                      weeklyHoursPerPerson: appliedRoiSummary.weeklyHoursPerPerson,
                      hourlyRate: appliedRoiSummary.hourlyRate,
                      automationPct: appliedRoiSummary.automationPct,
                      planId: appliedRoiSummary.planId,
                    },
                  }
                : {}),
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      setSubmittedLeadId(created.id);
      setLeadCrmSyncResult({
        syncResponse: crmResp,
        leadSnapshot: {
          name: trimmedName,
          email: trimmedEmail,
          company: trimmedCompany,
          service: leadService,
          budget: leadBudget,
          message: trimmedMessage,
        },
      });
      setLeadName('');
      setLeadEmail('');
      setLeadCompany('');
      setLeadMessage('');
      setAppliedRoiSummary(null);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'Unable to submit your consultation request right now. Please try again or email growbizaiautomation@gmail.com.';
      setLeadError(friendlyMsg);
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden">
        <AmbientGridBackdrop />

        <div className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: MOTION_EASE }}
                className="text-lg sm:text-xl font-medium tracking-wide text-[#10B981] mb-3"
              >
                Automate Smarter, Grow Faster
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.05, ease: MOTION_EASE }}
                className="font-display text-[clamp(2.15rem,3.4vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-white text-balance"
              >
                Replace Manual Work with{' '}
                <span className="text-metallic">Intelligent AI Systems</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.1, ease: MOTION_EASE }}
                className="mt-5 text-base text-[#94A3B8] leading-relaxed"
              >
                Stop losing leads to slow replies. We build 24/7 AI Sales Agents, automated WhatsApp
                pipelines, and custom SaaS tools that cut your workload by 80% and turn visitors into
                paying customers—automatically.
              </motion.p>
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.14, ease: MOTION_EASE }}
                whileHover={{ x: 2 }}
                aria-expanded={analyticsDrawerOpen}
                onClick={() => setAnalyticsDrawerOpen(true)}
                className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#10B981] hover:text-[#FCD34D] bg-white/[0.03] hover:bg-white/[0.06] border border-[#10B981]/30 hover:border-[#FBBF24]/50 rounded-lg transition-colors whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                <span>Inspect Deep Analytics &amp; Operational Metrics</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </motion.button>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.18, ease: MOTION_EASE }}
                className="mt-8 flex flex-wrap items-center gap-4"
              >
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => scrollToSection('products')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                >
                  Explore SaaS Products
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => scrollToSection('consultation')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                >
                  Book AI Consultation
                </motion.button>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.12, ease: MOTION_EASE }}
              className="lg:col-span-7"
            >
              <GrowBizIntroVideo
                onExploreProducts={() => scrollToSection('products')}
                onBookConsultation={() => scrollToSection('consultation')}
                showTheaterLink
                showChapterBar
              />
            </motion.div>
          </div>

          {/* Full-width 4-column Benchmark Strip below Hero */}
          <MotionStaggerGrid className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-800/70">
            <MotionStaggerItem>
              <p className="font-mono tabular-nums text-2xl font-bold text-white">
                <CountUpMetric value={14} suffix=" Days" />
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">Risk-free SaaS product trial window</p>
            </MotionStaggerItem>
            <MotionStaggerItem>
              <p className="font-mono tabular-nums text-2xl font-bold text-white">
                <CountUpMetric value={15} prefix="< " suffix="s" />
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">Automated WhatsApp lead qualification</p>
            </MotionStaggerItem>
            <MotionStaggerItem>
              <p className="font-mono tabular-nums text-2xl font-bold text-white">
                <CountUpMetric value={99.9} decimals={1} suffix="%" />
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">Cloudflare &amp; Firestore uptime SLA</p>
            </MotionStaggerItem>
            <MotionStaggerItem>
              <p className="font-mono tabular-nums text-2xl font-bold text-white">
                <CountUpMetric value={30} suffix=" Days" />
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">Custom agency automation sprint delivery</p>
            </MotionStaggerItem>
          </MotionStaggerGrid>
        </div>
      </section>

      {/* 2. AI Automation Services Section (Asymmetric Bento Layout) */}
      <section className="border-t border-slate-800/70 bg-[#091229]/90">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <MotionReveal className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#10B981] mb-2">Agency Capabilities</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Engineered Automation Systems Built for{' '}
              <span className="text-metallic">Revenue and Operations</span>
            </h2>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              We replace fragmented manual spreadsheets and slow response queues with auditable,
              API-first AI pipelines tailored to your existing stack.
            </p>
          </MotionReveal>

          <MotionReveal delay={0.08}>
            <AutomationPipelineGraphic onScopeWorkflow={() => scrollToSection('consultation')} />
          </MotionReveal>

          <MotionStaggerGrid className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <MotionStaggerItem className="lg:col-span-2">
              <div className="h-full glass-card glass-card-hover rounded-xl p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    01. WhatsApp Business &amp; CRM Pipeline Automation
                  </h3>
                  <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed max-w-2xl">
                    Connect inbound Meta ads, website forms, and WhatsApp Business numbers directly to
                    HubSpot, Pipedrive, or custom Firestore ledgers. Leads are scored, enriched, and
                    booked onto sales calendars automatically with zero manual copy-paste.
                  </p>
                </div>
                <div className="mt-8 pt-6 border-t border-slate-800/70 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="font-medium text-white">Instant Lead Routing</p>
                    <p className="text-xs text-[#94A3B8] mt-1">Round-robin &amp; territory rules</p>
                  </div>
                  <div>
                    <p className="font-medium text-white">Bi-Directional Sync</p>
                    <p className="text-xs text-[#94A3B8] mt-1">HubSpot, Zoho &amp; Pipedrive</p>
                  </div>
                  <div>
                    <p className="font-medium text-white">Follow-Up Cadences</p>
                    <p className="text-xs text-[#94A3B8] mt-1">Automated reminders &amp; invoices</p>
                  </div>
                </div>
              </div>
            </MotionStaggerItem>

            <MotionStaggerItem>
              <div className="h-full glass-card glass-card-hover rounded-xl p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    02. Conversational AI Agents
                  </h3>
                  <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
                    Domain-grounded support and booking assistants trained strictly on your verified
                    SOPs, price lists, and clinical or product catalogs—with deterministic human
                    handoff rules.
                  </p>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-slate-300 pt-5 border-t border-slate-800/70">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>Zero-hallucination citation retrieval</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>Multi-language web &amp; WhatsApp support</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>Live appointment &amp; order lookups</span>
                  </li>
                </ul>
                <div className="mt-5 pt-4 border-t border-slate-800/70">
                  <Link
                    to="/live-translate"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold btn-secondary-glass rounded-lg whitespace-nowrap hover:border-[#10B981]/50 hover:text-[#10B981] transition-colors"
                  >
                    <Languages className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>Try Live Speech Translator</span>
                  </Link>
                </div>
              </div>
            </MotionStaggerItem>

            <MotionStaggerItem className="lg:col-span-3">
              <div className="glass-card glass-card-hover rounded-xl p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-7">
                  <h3 className="font-display text-xl font-semibold text-white">
                    03. Custom AI Workflows &amp; Back-Office Orchestration
                  </h3>
                  <p className="mt-2.5 text-sm text-[#94A3B8] leading-relaxed">
                    Automate PDF invoice parsing, compliance document audits, hospital lab report
                    dispatch, and internal Slack reporting using reliable server-side webhook workers
                    and structured database triggers.
                  </p>
                </div>
                <div className="md:col-span-5 flex flex-wrap md:justify-end gap-3">
                  <Link
                    to="/pricing"
                    className="px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                  >
                    View Retainer Plans
                  </Link>
                  <button
                    type="button"
                    onClick={() => scrollToSection('consultation')}
                    className="px-4 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                  >
                    Scope a Workflow
                  </button>
                </div>
              </div>
            </MotionStaggerItem>
          </MotionStaggerGrid>
        </div>
      </section>

      {/* 3. Dynamic SaaS Products Showcase */}
      <section id="products" className="border-t border-slate-800/70">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <MotionReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#10B981] mb-2">
                SaaS Venture Studio · {products.length} Platforms · 3 Plans Each
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                Commercial SaaS Platforms{' '}
                <span className="text-metallic">Ready to Deploy</span>
              </h2>
              <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
                Explore all {products.length} vertical SaaS platforms—each backed by 3 Monthly and
                Yearly subscription tiers, a 14-day free trial, and direct Client Portal management.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 shrink-0">
              <Link
                to="/products"
                className="text-sm font-medium text-[#FBBF24] hover:text-amber-300 transition-colors whitespace-nowrap"
              >
                All {products.length} Products →
              </Link>
              <Link
                to="/pricing"
                className="text-sm font-medium text-[#10B981] hover:text-[#FBBF24] transition-colors whitespace-nowrap"
              >
                Compare All SaaS Tiers →
              </Link>
            </div>
          </MotionReveal>

          {loadingCatalog ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="h-[460px] glass-card rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {[...products]
                .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
                .map((product) => (
                  <motion.article
                    key={product.id}
                    whileHover={{ y: -4 }}
                    transition={SPRING_SNAPPY}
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
                        <span
                          className={
                            product.status === 'LIVE'
                              ? 'inline-flex items-center gap-1.5 text-[#10B981] font-medium'
                              : 'inline-flex items-center gap-1.5 text-[#FBBF24] font-medium'
                          }
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              product.status === 'LIVE' ? 'bg-[#10B981]' : 'bg-[#FBBF24]'
                            }`}
                          />
                          {product.status === 'LIVE' ? 'Live' : 'Coming Soon'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{product.category}</span>
                      </div>

                      <h3 className="font-display text-xl font-semibold text-white">
                        {product.name}
                      </h3>
                      <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                        {product.tagline}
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
        </div>
      </section>

      {/* 4. Interactive Client Success Stories & Testimonials Carousel */}
      <ClientTestimonialsCarousel onBookConsultation={() => scrollToSection('consultation')} />

      {/* 5. Interactive AI Automation ROI Calculator */}
      <AiRoiCalculator onApplyToConsultation={handleApplyRoiEstimate} />

      {/* 5b. Real-Time Recharts Workflow Performance & Latency Analytics */}
      <WorkflowPerformanceDashboard variant="section" sectionId="performance-analytics" />

      {/* 6. Frequently Asked Questions */}
      <FaqSection onContactClick={() => scrollToSection('consultation')} />

      {/* 6. Lead Capture Contact Form */}
      <section id="consultation" className="border-t border-slate-800/70">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#10B981] mb-2">Consultation Request</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                Book an AI Architecture &amp;{' '}
                <span className="text-metallic">Automation Audit</span>
              </h2>
              <p className="mt-4 text-sm text-[#94A3B8] leading-relaxed">
                Share your current operational bottleneck or SaaS licensing requirement. Our lead
                systems architect responds within one business day with a concrete implementation
                scope and timeline.
              </p>
            </div>

            <div className="lg:col-span-7 glass-card rounded-xl p-6 sm:p-8">
              {submittedLeadId ? (
                <div className="py-6 space-y-4" role="status" aria-live="polite">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <h3 className="font-display text-lg font-semibold text-white">
                        Consultation Request Received
                      </h3>
                      <p className="text-sm text-[#94A3B8] leading-relaxed">
                        Your inquiry has been logged for review by our engineering directors.
                        Reference ID:{' '}
                        <span className="font-mono text-xs text-[#FBBF24]">{submittedLeadId}</span>.
                      </p>
                      {leadCrmSyncResult?.syncResponse && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                          {(['hubspot', 'salesforce'] as const).map((crm) => {
                            const outcome = leadCrmSyncResult.syncResponse?.results[crm];
                            if (!outcome) return null;
                            const label = crm === 'hubspot' ? 'HubSpot' : 'Salesforce';
                            return (
                              <span
                                key={crm}
                                className={
                                  outcome.status === 'synced'
                                    ? 'text-[#10B981] font-medium'
                                    : outcome.status === 'error'
                                      ? 'text-rose-400'
                                      : 'text-[#94A3B8]'
                                }
                              >
                                {label}:{' '}
                                {outcome.status === 'synced'
                                  ? outcome.recordId
                                    ? `Synced (${outcome.recordId})`
                                    : 'Synced'
                                  : outcome.status === 'not_configured'
                                    ? 'Ready (configure token in Secrets or export CSV)'
                                    : outcome.message}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedLeadId(null);
                        setLeadCrmSyncResult(null);
                      }}
                      className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                    >
                      Submit Another Request
                    </button>
                    {leadCrmSyncResult && (
                      <button
                        type="button"
                        onClick={() => {
                          const snap = leadCrmSyncResult.leadSnapshot;
                          const parts = snap.name.split(/\s+/);
                          downloadCrmExportCsv(`GrowBizAI-CRM-Lead-${submittedLeadId}.csv`, [
                            {
                              firstName: parts.length > 1 ? parts[0] : '',
                              lastName: parts.length > 1 ? parts.slice(1).join(' ') : snap.name,
                              email: snap.email,
                              company: snap.company || (snap.email.split('@')[1] || 'Prospect'),
                              leadSource: 'GrowBizAI Consultation',
                              status: 'NEW',
                              serviceInterest: snap.service,
                              budgetRange: snap.budget,
                              roiAndNotes: snap.message,
                            },
                          ]);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                        <span>Export CRM CSV</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleLeadSubmit} className="space-y-5" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="lead-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        id="lead-name"
                        type="text"
                        required
                        maxLength={120}
                        aria-invalid={Boolean(leadFieldErrors.name)}
                        value={leadName}
                        onChange={(e) => {
                          setLeadName(e.target.value);
                          clearLeadFieldError('name');
                        }}
                        placeholder="Alex Morgan"
                        className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                          leadFieldErrors.name ? 'border-rose-500/80 focus:border-rose-400' : ''
                        }`}
                      />
                      {leadFieldErrors.name && (
                        <p className="mt-1 text-[11px] text-rose-400">{leadFieldErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lead-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Business Email *
                      </label>
                      <input
                        id="lead-email"
                        type="email"
                        required
                        maxLength={200}
                        aria-invalid={Boolean(leadFieldErrors.email)}
                        value={leadEmail}
                        onChange={(e) => {
                          setLeadEmail(e.target.value);
                          clearLeadFieldError('email');
                        }}
                        placeholder="alex@company.com"
                        className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                          leadFieldErrors.email ? 'border-rose-500/80 focus:border-rose-400' : ''
                        }`}
                      />
                      {leadFieldErrors.email && (
                        <p className="mt-1 text-[11px] text-rose-400">{leadFieldErrors.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                      <label htmlFor="lead-company" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Company / Organization
                      </label>
                      <input
                        id="lead-company"
                        type="text"
                        maxLength={140}
                        value={leadCompany}
                        onChange={(e) => setLeadCompany(e.target.value)}
                        placeholder="Acme Health Ltd."
                        className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                      />
                    </div>

                    <div>
                      <label htmlFor="lead-service" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Primary Interest
                      </label>
                      <select
                        id="lead-service"
                        value={leadService}
                        onChange={(e) => setLeadService(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                      >
                        <option value="WhatsApp & CRM Automation">WhatsApp &amp; CRM Automation</option>
                        <option value="AI Chatbots & Support Agents">AI Chatbots &amp; Support Agents</option>
                        <option value="Personal AI Assistant SaaS">Personal AI Assistant SaaS</option>
                        <option value="LexVault AI / Compliance SaaS">LexVault AI / Compliance SaaS</option>
                        <option value="Custom AI Workflows">Custom AI Workflows</option>
                        <option value="MediCore HMS / SaaS Licensing">MediCore HMS / SaaS Licensing</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="lead-budget" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Estimated Budget
                      </label>
                      <select
                        id="lead-budget"
                        value={leadBudget}
                        onChange={(e) => setLeadBudget(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                      >
                        <option value="Personal AI Assistant ($49/mo, 14-day free trial)">
                          Personal AI Assistant ($49/mo · 14-Day Free Trial Included)
                        </option>
                        <option value="SaaS Plan ($19 - $199/mo)">SaaS Plan ($19 - $199/mo)</option>
                        <option value="Automation Sprint ($2,400/mo)">
                          Automation Sprint ($2,400/mo)
                        </option>
                        <option value="Venture AI Retainer ($4,800/mo)">
                          Venture AI Retainer ($4,800/mo)
                        </option>
                        <option value="Custom Project ($3,000 - $10,000)">
                          Custom Project ($3,000 - $10,000)
                        </option>
                        <option value="Enterprise Scope ($10,000+)">
                          Enterprise Scope ($10,000+)
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lead-message" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Project Scope &amp; Goals *
                    </label>
                    <textarea
                      id="lead-message"
                      required
                      rows={4}
                      maxLength={2000}
                      aria-invalid={Boolean(leadFieldErrors.message)}
                      value={leadMessage}
                      onChange={(e) => {
                        setLeadMessage(e.target.value);
                        clearLeadFieldError('message');
                      }}
                      placeholder="Describe the systems you want to automate or the SaaS product deployment you need..."
                      className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                        leadFieldErrors.message ? 'border-rose-500/80 focus:border-rose-400' : ''
                      }`}
                    />
                    {leadFieldErrors.message && (
                      <p className="mt-1 text-[11px] text-rose-400">{leadFieldErrors.message}</p>
                    )}
                  </div>

                  {leadError && (
                    <p
                      role="alert"
                      className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
                    >
                      {leadError}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                        <Link2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                        <span>Sync lead to CRM:</span>
                      </span>
                      {(['hubspot', 'salesforce'] as const).map((target) => {
                        const active = leadCrmTargets.includes(target);
                        const isLive = crmStatus[target].configured;
                        const label = target === 'hubspot' ? 'HubSpot' : 'Salesforce';
                        return (
                          <button
                            key={target}
                            type="button"
                            onClick={() =>
                              setLeadCrmTargets((prev) =>
                                prev.includes(target)
                                  ? prev.filter((item) => item !== target)
                                  : [...prev, target],
                              )
                            }
                            aria-pressed={active}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                                : 'bg-[#060B19]/70 border-slate-800 text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            <span>{label}</span>
                            {isLive && <span className="text-[10px] text-[#FBBF24]">· Live</span>}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="submit"
                      disabled={leadSubmitting}
                      className="px-6 py-2.5 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
                    >
                      {leadSubmitting ? 'Sending Request...' : 'Request Consultation'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <ProductDemoModal
        product={demoProduct}
        onClose={() => setDemoProduct(null)}
        onSubscribe={(prod) => handleOpenSubscribe(prod)}
      />

      <SubscribeModal
        isOpen={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
        products={products}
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

      <OperationalAnalyticsDrawer
        isOpen={analyticsDrawerOpen}
        onClose={() => setAnalyticsDrawerOpen(false)}
        onExploreProducts={() => scrollToSection('products')}
        onBookConsultation={() => scrollToSection('consultation')}
      />
    </div>
  );
}
