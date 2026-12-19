import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, CreditCard, ShieldCheck, Sparkles, X } from 'lucide-react';
import { AirtmPaymentPanel } from './AirtmPaymentPanel';
import { MOTION_EASE, SPRING_SNAPPY } from './MotionGraphics';
import { useAuth } from '../context/AuthContext';
import { getPlansForProduct, getProductLifetimePrice } from '../data/catalogDefaults';
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  TRIAL_USED_BLOCKED_MESSAGE,
  checkTrialEligibility,
  createSubscription,
  isDisposableEmail,
  sanitizeWebsiteUrl,
} from '../services/firestoreService';
import type { AirtmPaymentRequest, BillingCycle, PricingPlan, SaasProduct } from '../types/domain';

interface SubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: SaasProduct[];
  plans: PricingPlan[];
  initialProduct?: SaasProduct | null;
  initialPlan?: PricingPlan | null;
  initialCycle?: BillingCycle;
}

type CheckoutMode = 'AIRTM' | 'FREE_TRIAL';

export function SubscribeModal({
  isOpen,
  onClose,
  products,
  plans,
  initialProduct,
  initialPlan,
  initialCycle = 'MONTHLY',
}: SubscribeModalProps) {
  const { profile, emailVerified, signInWithGoogle, mockSignIn, isMockAuth, authError } = useAuth();

  const isAgencyMode = initialPlan?.category === 'AGENCY' && !initialProduct;
  const defaultProduct = isAgencyMode ? null : (initialProduct ?? products[0] ?? null);

  const getProductPlanPool = (productId: string | undefined, forceAgency = false): PricingPlan[] => {
    if (forceAgency) {
      return plans.filter((p) => p.category === 'AGENCY');
    }
    return getPlansForProduct(productId, plans);
  };

  const resolveDefaultPlanId = (productId: string | undefined, forceAgency = false): string => {
    const pool = getProductPlanPool(productId, forceAgency);
    if (initialPlan?.id && (pool.some((p) => p.id === initialPlan.id) || forceAgency)) {
      return initialPlan.id;
    }
    if (productId === 'personal-ai-assistant') {
      const flagship49 = pool.find((p) => p.id === 'ai-assistant-agencyclient');
      if (flagship49) return flagship49.id;
    }
    const popular = pool.find((p) => p.isPopular);
    return popular?.id ?? pool[1]?.id ?? pool[0]?.id ?? plans[0]?.id ?? '';
  };

  const initialPool = getProductPlanPool(defaultProduct?.id, isAgencyMode);
  const defaultPlan =
    initialPool.find((p) => p.id === resolveDefaultPlanId(defaultProduct?.id, isAgencyMode)) ??
    plans.find((p) => p.id === resolveDefaultPlanId(defaultProduct?.id, isAgencyMode)) ??
    null;

  const [selectedProductId, setSelectedProductId] = useState<string>(defaultProduct?.id ?? '');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPlan?.id ?? '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [companyName, setCompanyName] = useState<string>(profile?.company ?? '');
  const [websiteUrl, setWebsiteUrl] = useState<string>('');
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>('AIRTM');

  const [trialBlockedReason, setTrialBlockedReason] = useState<string | null>(null);
  const [checkingTrial, setCheckingTrial] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [airtmSuccess, setAirtmSuccess] = useState<{
    payment: AirtmPaymentRequest;
    subscriptionId?: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      const agencyOnly = initialPlan?.category === 'AGENCY' && !initialProduct;
      const nextProdId = agencyOnly ? '' : (initialProduct?.id ?? products[0]?.id ?? '');
      setSelectedProductId(nextProdId);
      setSelectedPlanId(resolveDefaultPlanId(nextProdId, agencyOnly));
      setBillingCycle(initialCycle);
      setCompanyName(profile?.company ?? '');
      setWebsiteUrl('');
      setCheckoutMode('AIRTM');
      setTrialBlockedReason(null);
      setSubmitError(null);
      setSuccessId(null);
      setAirtmSuccess(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialProduct?.id, initialPlan?.id, initialCycle]);

  useEffect(() => {
    if (!isOpen) return;
    if (!profile) {
      setTrialBlockedReason(null);
      return;
    }

    let cancelled = false;
    setCheckingTrial(true);
    checkTrialEligibility({
      userId: profile.uid,
      userEmail: profile.email,
      productId: isAgencyMode ? 'agency-retainer' : selectedProductId,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res.eligible) {
          setTrialBlockedReason(res.reason ?? TRIAL_USED_BLOCKED_MESSAGE);
          setCheckoutMode('AIRTM');
        } else {
          setTrialBlockedReason(null);
        }
      })
      .catch(() => {
        if (!cancelled) setTrialBlockedReason(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingTrial(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, profile, selectedProductId, isAgencyMode]);

  const activeProduct = isAgencyMode
    ? null
    : (products.find((p) => p.id === selectedProductId) ?? defaultProduct);
  const availablePlans = isAgencyMode
    ? plans.filter((p) => p.category === 'AGENCY')
    : getPlansForProduct(activeProduct?.id, plans);
  const activePlan =
    availablePlans.find((p) => p.id === selectedPlanId) ??
    plans.find((p) => p.id === selectedPlanId) ??
    availablePlans[1] ??
    availablePlans[0] ??
    defaultPlan;

  const lifetimePrice = activeProduct ? getProductLifetimePrice(activeProduct.id) : null;
  const isLifetime = billingCycle === 'LIFETIME' && lifetimePrice !== null;

  const pricePerMonth = activePlan
    ? billingCycle === 'YEARLY'
      ? activePlan.yearlyPrice
      : activePlan.monthlyPrice
    : activeProduct?.startingPrice ?? 19;

  const effectiveUnitPrice = isLifetime ? lifetimePrice : pricePerMonth;

  const canTrial = !isLifetime && Boolean(activePlan && activePlan.trialDays > 0 && pricePerMonth > 0);
  const effectiveCheckoutMode: CheckoutMode =
    trialBlockedReason || !canTrial ? 'AIRTM' : checkoutMode;

  const isVerifiedAccount = Boolean(profile && emailVerified);

  const handleTrialSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !emailVerified || !activePlan || (!isAgencyMode && !activeProduct)) return;
    if (isDisposableEmail(profile.email)) {
      setSubmitError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      return;
    }
    if (trialBlockedReason) {
      setCheckoutMode('AIRTM');
      return;
    }

    const cleanWebsiteUrl = sanitizeWebsiteUrl(websiteUrl);
    if (!cleanWebsiteUrl) {
      setSubmitError(
        'Please enter a valid Website URL starting with https:// or http:// (e.g., https://example.com).',
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const record = await createSubscription({
        userId: profile.uid,
        userEmail: profile.email,
        emailVerified,
        userName: profile.displayName,
        companyName: companyName.trim(),
        websiteUrl: cleanWebsiteUrl,
        productId: activeProduct ? activeProduct.id : 'agency-retainer',
        productName: activeProduct ? activeProduct.name : 'GrowBizAI Agency Retainer',
        appUrl: activeProduct ? activeProduct.appUrl : '/service',
        planId: activePlan.id,
        planName: activePlan.name,
        billingCycle,
        amountUsd: pricePerMonth,
        trialDays: activePlan.trialDays || 14,
        paymentMethod: 'FREE_TRIAL',
      });
      setSuccessId(record.id);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg === DISPOSABLE_EMAIL_ERROR_MESSAGE) {
        setSubmitError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      } else if (
        rawMsg === TRIAL_USED_BLOCKED_MESSAGE ||
        rawMsg.toLowerCase().includes('already used your 14-day free trial')
      ) {
        setTrialBlockedReason(TRIAL_USED_BLOCKED_MESSAGE);
        setCheckoutMode('AIRTM');
        setSubmitError(null);
      } else {
        const friendlyMsg =
          rawMsg && !rawMsg.startsWith('{')
            ? rawMsg
            : 'Could not create subscription request. Please verify your sign-in status and try again.';
        setSubmitError(friendlyMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: MOTION_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subscribe-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={SPRING_SNAPPY}
            className="w-full max-w-2xl glass-modal bg-[#060B19] text-slate-100 rounded-xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 shrink-0">
          <div>
            <h2 id="subscribe-modal-title" className="font-display text-lg font-semibold text-white">
              {activeProduct?.status === 'COMING_SOON'
                ? `Join Early Access — ${activeProduct.name}`
                : isAgencyMode
                  ? `Agency Retainer Checkout — ${activePlan?.name ?? 'Custom Pod'}`
                  : `Checkout — ${activeProduct?.name ?? 'GrowBizAI SaaS'}`}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Pay securely via AirTM, bKash, or Nagad, or start an eligible free trial
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscription modal"
            className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {airtmSuccess ? (
            <div className="py-4 space-y-5" role="status" aria-live="polite">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-white">
                    {airtmSuccess.payment.paymentMethod === 'BKASH'
                      ? 'bKash'
                      : airtmSuccess.payment.paymentMethod === 'NAGAD'
                        ? 'Nagad'
                        : 'AirTM'}{' '}
                    Payment Submitted for Verification
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    Your{' '}
                    <span className="font-mono font-semibold text-[#FBBF24]">
                      ${airtmSuccess.payment.amountUsd.toLocaleString()} USD
                    </span>{' '}
                    payment confirmation for{' '}
                    <span className="text-white font-medium">
                      {airtmSuccess.payment.productName} ({airtmSuccess.payment.planName})
                    </span>{' '}
                    has been sent to the Admin Panel for manual verification.
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-mono text-slate-300">
                    <span>
                      Payment ID: <strong className="text-cyan-300">{airtmSuccess.payment.id}</strong>
                    </span>
                    <span>
                      Transaction ID:{' '}
                      <strong className="text-emerald-300">
                        {airtmSuccess.payment.transactionId}
                      </strong>
                    </span>
                    {airtmSuccess.subscriptionId && (
                      <span>
                        Subscription:{' '}
                        <strong className="text-[#FBBF24]">{airtmSuccess.subscriptionId}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium btn-secondary-glass rounded-lg"
                >
                  Close
                </button>
                {profile && (
                  <Link
                    to="/dashboard"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-semibold btn-primary-glow rounded-lg"
                  >
                    Open Client Dashboard
                  </Link>
                )}
              </div>
            </div>
          ) : successId ? (
            <div className="py-4 space-y-5" role="status" aria-live="polite">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Subscription Request Recorded
                  </h3>
                  <p className="text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Your {activePlan?.name} workspace for{' '}
                    <span className="text-white font-medium">
                      {activeProduct?.name ?? 'GrowBizAI Agency Retainer'}
                    </span>{' '}
                    has been provisioned. Reference ID:{' '}
                    <span className="font-mono text-xs text-cyan-300">{successId}</span>.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium btn-secondary-glass rounded-lg"
                >
                  Close
                </button>
                <Link
                  to="/dashboard"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold btn-primary-glow rounded-lg"
                >
                  Open Client Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Product, Tier, and Billing Interval Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {!isAgencyMode ? (
                  <div>
                    <label
                      htmlFor="sub-product"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      SaaS Product
                    </label>
                    <select
                      id="sub-product"
                      value={activeProduct?.id ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedProductId(nextId);
                        setSelectedPlanId(resolveDefaultPlanId(nextId, false));
                      }}
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    >
                      {products.map((prod) => (
                        <option key={prod.id} value={prod.id}>
                          {prod.name} — {prod.category}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-lg bg-[#091229] border border-slate-800 text-xs text-slate-200 flex items-center justify-between">
                    <span className="text-[#94A3B8]">Engagement</span>
                    <span className="font-semibold text-white">Custom AI Agency Retainer</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="sub-plan"
                    className="block text-xs font-semibold tracking-wide text-[#FCD34D] mb-1.5"
                  >
                    {isAgencyMode
                      ? 'Retainer Tier'
                      : isLifetime
                        ? 'License Type'
                        : 'Subscription Tier (3 Plans)'}
                  </label>
                  {isLifetime ? (
                    <div
                      id="sub-plan"
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg border-[#10B981]/45 text-white flex items-center justify-between"
                    >
                      <span>One-Time / Lifetime License</span>
                      <span className="font-mono tabular-nums font-bold text-[#FBBF24]">
                        ${lifetimePrice.toLocaleString()}
                      </span>
                    </div>
                  ) : (
                    <select
                      id="sub-plan"
                      value={activePlan?.id ?? ''}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg border-[#FBBF24]/35 focus:border-[#FBBF24]"
                    >
                      {availablePlans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name} (${billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice}/mo)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <span className="block text-xs font-medium text-slate-200 mb-1.5">
                    Billing Cadence
                  </span>
                  <div
                    className={`grid ${
                      lifetimePrice !== null ? 'grid-cols-3' : 'grid-cols-2'
                    } gap-1.5 p-1 bg-[#051028]/85 border border-slate-800 rounded-lg`}
                  >
                    <button
                      type="button"
                      onClick={() => setBillingCycle('MONTHLY')}
                      className={`py-2 px-2 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                        billingCycle === 'MONTHLY'
                          ? 'btn-primary-glow'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle('YEARLY')}
                      className={`py-2 px-2 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                        billingCycle === 'YEARLY'
                          ? 'btn-primary-glow'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Yearly (-20%)
                    </button>
                    {lifetimePrice !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setBillingCycle('LIFETIME');
                          setCheckoutMode('AIRTM');
                        }}
                        className={`py-2 px-2 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                          isLifetime
                            ? 'btn-gold-glow'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        One-Time (${lifetimePrice})
                      </button>
                    )}
                  </div>
                </div>

                <div className="sm:text-right px-3.5 py-2 rounded-lg bg-[#060B19] border border-slate-800/80">
                  <span className="block text-[11px] text-[#94A3B8]">
                    {isLifetime ? 'One-Time / Lifetime' : 'Plan Rate'}
                  </span>
                  <span className="font-mono tabular-nums text-base font-bold text-[#FBBF24]">
                    {isLifetime
                      ? `$${lifetimePrice.toLocaleString()} USD`
                      : `$${pricePerMonth.toLocaleString()}/mo USD`}
                  </span>
                  {isLifetime ? (
                    <span className="block text-[10px] text-[#10B981] font-medium">
                      Single one-time payment · Lifetime access
                    </span>
                  ) : (
                    activeProduct?.id === 'personal-ai-assistant' && (
                      <span className="block text-[10px] text-[#10B981] font-medium">
                        $49 /mo · 14-Day Free Trial Included
                      </span>
                    )
                  )}
                </div>
              </div>

              {/* Payment Method Selector */}
              {canTrial && !trialBlockedReason && (
                <div className="flex flex-wrap items-center gap-2 p-1 bg-[#051028]/90 border border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCheckoutMode('AIRTM')}
                    className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                      effectiveCheckoutMode === 'AIRTM'
                        ? 'btn-gold-glow'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Pay with AirTM / bKash / Nagad
                  </button>
                  <button
                    type="button"
                    disabled={checkingTrial}
                    onClick={() => setCheckoutMode('FREE_TRIAL')}
                    className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap disabled:opacity-60 ${
                      effectiveCheckoutMode === 'FREE_TRIAL'
                        ? 'btn-primary-glow'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {checkingTrial
                      ? 'Checking Trial Eligibility...'
                      : `Start ${activePlan?.trialDays}-Day Free Trial`}
                  </button>
                </div>
              )}

              {canTrial && trialBlockedReason && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-amber-950/40 border border-[#FBBF24]/45 text-xs text-amber-200 leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                  <span>{trialBlockedReason}</span>
                </div>
              )}

              {effectiveCheckoutMode === 'AIRTM' ? (
                <AirtmPaymentPanel
                  productId={activeProduct ? activeProduct.id : 'agency-retainer'}
                  productName={activeProduct ? activeProduct.name : 'GrowBizAI Agency Retainer'}
                  appUrl={activeProduct ? activeProduct.appUrl : '/service'}
                  planId={
                    isLifetime
                      ? `${activeProduct?.id ?? 'saas'}-lifetime`
                      : (activePlan?.id ?? 'default-plan')
                  }
                  planName={
                    isLifetime ? 'One-Time / Lifetime' : (activePlan?.name ?? 'Standard Plan')
                  }
                  billingCycle={isLifetime ? 'LIFETIME' : billingCycle}
                  unitMonthlyPrice={effectiveUnitPrice}
                  trialDays={isLifetime ? 0 : (activePlan?.trialDays ?? 0)}
                  companyName={companyName}
                  onCompanyNameChange={setCompanyName}
                  websiteUrl={websiteUrl}
                  onWebsiteUrlChange={setWebsiteUrl}
                  requireWebsiteUrl
                  showCompanyField
                  compact
                  forcePaidOnly={isLifetime || Boolean(trialBlockedReason)}
                  hideTrialSwitch={canTrial}
                  externalTrialBlockedReason={trialBlockedReason}
                  onSubmitted={(res) => setAirtmSuccess(res)}
                />
              ) : !isVerifiedAccount ? (
                <div className="space-y-4 p-4 rounded-xl glass-card">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <ShieldCheck className="w-4 h-4 text-cyan-400" />
                    <span>Sign In to Activate Your {activePlan?.trialDays}-Day Free Trial</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Guest free trials are disabled. Sign in with a verified Google account to bind
                    free trial ownership in your Client Portal, or switch back to{' '}
                    <strong className="text-[#FCD34D]">Pay with AirTM</strong> above to submit
                    payment directly. Temporary or disposable email addresses are not allowed.
                  </p>
                  {authError && (
                    <p
                      role="alert"
                      className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
                    >
                      {authError}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => void (isMockAuth ? mockSignIn('CLIENT') : signInWithGoogle())}
                      className="flex-1 px-4 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg"
                    >
                      Sign in with Google to Start 14-Day Free Trial
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleTrialSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="sub-company"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Organization / Clinic / Company Name
                    </label>
                    <input
                      id="sub-company"
                      type="text"
                      maxLength={140}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g., Horizon Medical Center"
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sub-website-url"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Your Website URL (e.g., https://example.com) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="sub-website-url"
                      type="url"
                      required
                      maxLength={300}
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    />
                  </div>

                  {submitError && (
                    <p
                      role="alert"
                      className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
                    >
                      {submitError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium btn-secondary-glass rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                    >
                      {submitting
                        ? 'Provisioning...'
                        : `Confirm ${activePlan?.trialDays}-Day Free Trial`}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
