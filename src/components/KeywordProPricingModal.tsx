import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Copy, CreditCard, Mail, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AIRTM_RECIPIENT_EMAIL,
  BKASH_NAGAD_NUMBER,
  KEYWORD_PRO_PLANS,
  type AirtmOrderRecord,
  type KeywordProPlanId,
} from '../data/keywordProDefaults';
import { createAirtmPaymentRequest, createSubscription } from '../services/firestoreService';
import { sendCheckoutEmailJsNotification } from '../services/emailjsService';
import type { BillingCycle, GatewayPaymentMethod } from '../types/domain';

interface KeywordProPricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePlanId?: KeywordProPlanId;
  onActivatePlan?: (order: AirtmOrderRecord) => void;
  showWorkspaceLink?: boolean;
}

export function KeywordProPricingModal({
  isOpen,
  onClose,
  activePlanId = 'keyword-pro-starter',
  onActivatePlan,
  showWorkspaceLink = false,
}: KeywordProPricingModalProps) {
  const { profile } = useAuth();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [selectedPlanId, setSelectedPlanId] = useState<KeywordProPlanId>('keyword-pro-pro');
  const [gatewayMethod, setGatewayMethod] = useState<GatewayPaymentMethod>('AIRTM');
  const [senderAirtmEmail, setSenderAirtmEmail] = useState('');
  const [senderWalletNumber, setSenderWalletNumber] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<AirtmOrderRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setConfirmedOrder(null);
      setCopiedEmail(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedPlan =
    KEYWORD_PRO_PLANS.find((p) => p.id === selectedPlanId) ?? KEYWORD_PRO_PLANS[1];
  const unitPrice =
    billingCycle === 'YEARLY' ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice;
  const totalDue = billingCycle === 'YEARLY' ? unitPrice * 12 : unitPrice;

  const isWalletGateway = gatewayMethod === 'BKASH' || gatewayMethod === 'NAGAD';
  const activeRecipientValue = isWalletGateway ? BKASH_NAGAD_NUMBER : AIRTM_RECIPIENT_EMAIL;
  const activeGatewayLabel =
    gatewayMethod === 'BKASH' ? 'bKash' : gatewayMethod === 'NAGAD' ? 'Nagad' : 'AirTM';

  const handleCopyAirtm = async () => {
    try {
      await navigator.clipboard.writeText(activeRecipientValue);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleConfirmAirtmPayment = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedSender = (senderAirtmEmail || profile?.email || '').trim();
    const trimmedWallet = senderWalletNumber.trim();
    const trimmedRef = transactionRef.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedSender)) {
      setError(
        isWalletGateway
          ? 'Please enter a valid contact email address.'
          : "Please enter a valid Client's AirTM Email address.",
      );
      return;
    }
    if (isWalletGateway && (trimmedWallet.length < 6 || trimmedWallet.length > 30)) {
      setError(`Please enter your sender ${activeGatewayLabel} number (6-30 characters).`);
      return;
    }
    if (trimmedRef.length < 3) {
      setError('Enter your Transaction ID / Reference Number (min 3 characters).');
      return;
    }

    setSubmitting(true);
    try {
      let linkedSubId: string | undefined;
      if (profile) {
        const sub = await createSubscription({
          userId: profile.uid,
          userEmail: profile.email,
          userName: profile.displayName,
          companyName: profile.company ?? '',
          productId: 'growbiz-keyword-pro',
          productName: 'GrowBiz Keyword Pro',
          appUrl: '/keyword-pro',
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          billingCycle,
          amountUsd: unitPrice,
          trialDays: 0,
          paymentMethod: gatewayMethod,
          recipientAccount: activeRecipientValue,
          senderAccount: isWalletGateway ? trimmedWallet : trimmedSender,
          ...(gatewayMethod === 'AIRTM'
            ? {
                airtmRecipientEmail: AIRTM_RECIPIENT_EMAIL,
                clientAirtmEmail: trimmedSender,
              }
            : {}),
          airtmTransactionId: trimmedRef,
        });
        linkedSubId = sub.id;
      }

      const savedPayment = await createAirtmPaymentRequest({
        userId: profile ? profile.uid : 'guest',
        subscriptionId: linkedSubId,
        userEmail: profile?.email ?? trimmedSender,
        userName: profile?.displayName || trimmedSender.split('@')[0],
        companyName: profile?.company ?? '',
        productId: 'growbiz-keyword-pro',
        productName: 'GrowBiz Keyword Pro',
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        billingCycle,
        amountUsd: totalDue,
        paymentMethod: gatewayMethod,
        recipientAccount: activeRecipientValue,
        senderAccount: isWalletGateway ? trimmedWallet : trimmedSender,
        ...(gatewayMethod === 'AIRTM' ? { clientAirtmEmail: trimmedSender } : {}),
        transactionId: trimmedRef,
      });

      void sendCheckoutEmailJsNotification(savedPayment);

      const order: AirtmOrderRecord = {
        id: savedPayment.id,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        billingCycle,
        amountUsd: totalDue,
        paymentMethod: gatewayMethod,
        airtmRecipient: activeRecipientValue,
        senderAirtmEmail: isWalletGateway ? trimmedWallet : trimmedSender,
        transactionRef: trimmedRef,
        createdAt: new Date().toISOString(),
      };

      onActivatePlan?.(order);
      setConfirmedOrder(order);
      setTransactionRef('');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setError(
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'Could not submit payment confirmation. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyword-pro-pricing-title"
    >
      <div className="w-full max-w-5xl glass-modal bg-[#060B19] text-slate-100 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/80 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/30 text-[11px] font-semibold text-[#10B981]">
                <Sparkles className="w-3 h-3" />
                GrowBiz Keyword Pro
              </span>
              <span className="text-xs text-[#FBBF24] font-medium">
                Starts at $9/mo · 14-Day Free Trial · 3 Plans Available
              </span>
            </div>
            <h2
              id="keyword-pro-pricing-title"
              className="font-display text-lg sm:text-xl font-bold text-white mt-1"
            >
              Choose Your Plan &amp; Pay via AirTM, bKash, or Nagad
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="inline-flex items-center p-1 bg-[#091229] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Billing interval"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('MONTHLY')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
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
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                  billingCycle === 'YEARLY'
                    ? 'btn-primary-glow'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Yearly (-20%)
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pricing modal"
              className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {confirmedOrder ? (
            <div
              className="p-6 rounded-xl bg-[#091229] border border-[#10B981]/40 space-y-4"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {confirmedOrder.planName} Plan Activated via{' '}
                    {confirmedOrder.paymentMethod === 'BKASH'
                      ? 'bKash'
                      : confirmedOrder.paymentMethod === 'NAGAD'
                        ? 'Nagad'
                        : 'AirTM'}
                  </h3>
                  <p className="text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Your transfer notice to{' '}
                    <span className="font-mono text-white">{confirmedOrder.airtmRecipient}</span>{' '}
                    for{' '}
                    <span className="font-mono text-[#FBBF24] font-semibold">
                      ${confirmedOrder.amountUsd} USD
                    </span>{' '}
                    (Ref:{' '}
                    <span className="font-mono text-emerald-300">
                      {confirmedOrder.transactionRef}
                    </span>
                    ) has been recorded and your workspace usage limits are now upgraded.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                {showWorkspaceLink && (
                  <Link
                    to="/keyword-pro"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
                  >
                    Open Keyword Pro Workspace
                  </Link>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 3-Tier Pricing Table Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {KEYWORD_PRO_PLANS.map((plan) => {
                  const price =
                    billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
                  const isSelected = plan.id === selectedPlanId;
                  const isCurrent = plan.id === activePlanId;

                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlanId(plan.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPlanId(plan.id);
                        }
                      }}
                      className={`text-left rounded-xl p-5 flex flex-col justify-between cursor-pointer transition-all border ${
                        isSelected
                          ? 'bg-[#0b1733] border-[#FBBF24] shadow-[0_0_24px_-8px_rgba(251,191,36,0.35)]'
                          : plan.isPopular
                            ? 'bg-[#091229]/90 border-[#10B981]/40 hover:border-[#FBBF24]/60'
                            : 'bg-[#091229]/70 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-white">
                            {plan.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/35 text-[10px] font-semibold text-[#10B981] whitespace-nowrap">
                              14-Day Free Trial
                            </span>
                            {plan.isPopular && (
                              <span className="px-2 py-0.5 rounded bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24] whitespace-nowrap">
                                Most Popular
                              </span>
                            )}
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded bg-white/10 border border-slate-600 text-[10px] font-semibold uppercase tracking-wider text-slate-200 whitespace-nowrap">
                                Current
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{plan.tagline}</p>

                        <div className="mt-4 pb-4 border-b border-slate-800/80 flex items-baseline gap-1.5">
                          <span className="font-mono tabular-nums text-3xl font-bold text-[#FBBF24]">
                            ${price}
                          </span>
                          <span className="text-xs text-[#94A3B8]">/mo USD</span>
                        </div>

                        {/* Usage Limits Matrix */}
                        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] bg-[#060B19]/75 border border-slate-800/80 rounded-lg p-2.5">
                          <div>
                            <span className="text-slate-400 block">Searches/day</span>
                            <span className="font-mono tabular-nums font-semibold text-white">
                              {plan.monthlySearchLimit >= 99999
                                ? 'Unlimited'
                                : plan.monthlySearchLimit.toLocaleString()}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Projects</span>
                            <span className="font-mono tabular-nums font-semibold text-white">
                              {plan.folderLimit >= 999 ? 'Unlimited' : plan.folderLimit}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Trial</span>
                            <span className="font-semibold text-emerald-400">
                              {plan.trialDays}-Day Free Trial
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Exports</span>
                            <span className="font-semibold text-slate-200">
                              {plan.exportFormatLabel}
                            </span>
                          </div>
                        </div>

                        <ul className="mt-3.5 space-y-2 text-xs text-slate-300">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/70">
                        <span
                          className={`block w-full text-center py-2 px-3 rounded-lg text-xs font-semibold ${
                            isSelected
                              ? 'btn-gold-glow'
                              : 'bg-white/5 text-slate-200 border border-slate-700'
                          }`}
                        >
                          {isSelected ? `Selected: ${plan.name} ($${price}/mo)` : `Select ${plan.name}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* AirTM / bKash / Nagad Checkout Box */}
              <form
                onSubmit={(e) => void handleConfirmAirtmPayment(e)}
                className="rounded-xl bg-[#091229] border border-[#FBBF24]/35 p-5 space-y-4"
              >
                <div className="grid grid-cols-3 gap-2 p-1 bg-[#060B19] border border-slate-800 rounded-lg">
                  {(
                    [
                      { id: 'AIRTM', label: 'AirTM', sub: AIRTM_RECIPIENT_EMAIL },
                      { id: 'BKASH', label: 'bKash', sub: BKASH_NAGAD_NUMBER },
                      { id: 'NAGAD', label: 'Nagad', sub: BKASH_NAGAD_NUMBER },
                    ] as const
                  ).map((gw) => (
                    <button
                      key={gw.id}
                      type="button"
                      onClick={() => {
                        setGatewayMethod(gw.id);
                        setCopiedEmail(false);
                        setError(null);
                      }}
                      className={`py-2 px-2.5 text-xs font-semibold rounded-md transition-all text-center ${
                        gatewayMethod === gw.id
                          ? 'bg-[#10B981]/20 border border-[#10B981]/50 text-white'
                          : 'text-[#94A3B8] hover:text-white border border-transparent'
                      }`}
                    >
                      <span className="block">{gw.label}</span>
                      <span className="block text-[10px] font-mono font-normal opacity-80 truncate">
                        {gw.sub}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <CreditCard className="w-4 h-4 text-[#FBBF24]" />
                      <span>{activeGatewayLabel} Payment Method</span>
                      <span className="font-mono text-xs text-[#FBBF24] font-semibold">
                        (${totalDue} USD · {selectedPlan.name})
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      {isWalletGateway
                        ? `Send the subscription amount via ${activeGatewayLabel} to ${BKASH_NAGAD_NUMBER}, then enter your ${activeGatewayLabel} number and Transaction ID below.`
                        : 'Send the subscription amount to the AirTM email above, then enter your Transaction ID / Reference Number and your AirTM email below to confirm your payment.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#060B19] border border-[#10B981]/35 shrink-0">
                    <Mail className="w-4 h-4 text-[#10B981] shrink-0" />
                    <div className="text-xs">
                      <span className="block text-[10px] uppercase tracking-wider text-[#94A3B8]">
                        {isWalletGateway ? `${activeGatewayLabel} Number` : 'AirTM Email Address'}
                      </span>
                      <span className="font-mono font-semibold text-white select-all">
                        {activeRecipientValue}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyAirtm()}
                      className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25 transition-colors whitespace-nowrap"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedEmail ? 'Copied!' : isWalletGateway ? 'Copy Number' : 'Copy Email'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="airtm-sender-email"
                      className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                    >
                      {isWalletGateway ? 'Your Account Email *' : "Client's AirTM Email *"}
                    </label>
                    <input
                      id="airtm-sender-email"
                      type="email"
                      required
                      value={senderAirtmEmail}
                      onChange={(e) => setSenderAirtmEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    />
                  </div>
                  {isWalletGateway && (
                    <div>
                      <label
                        htmlFor="wallet-sender-num"
                        className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                      >
                        Sender {activeGatewayLabel} Number *
                      </label>
                      <input
                        id="wallet-sender-num"
                        type="tel"
                        required
                        minLength={6}
                        maxLength={30}
                        value={senderWalletNumber}
                        onChange={(e) => setSenderWalletNumber(e.target.value)}
                        placeholder="+8801XXXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg font-mono"
                      />
                    </div>
                  )}
                  <div className={isWalletGateway ? 'md:col-span-2' : ''}>
                    <label
                      htmlFor="airtm-tx-ref"
                      className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                    >
                      Transaction ID / Reference Number *
                    </label>
                    <input
                      id="airtm-tx-ref"
                      type="text"
                      required
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder={
                        isWalletGateway
                          ? `e.g., ${gatewayMethod === 'BKASH' ? 'BKH8291048' : 'NGD8291048'}`
                          : 'e.g., AIRTM-9482015'
                      }
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg font-mono"
                    />
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>
                      Saved to GrowBizAI Admin Panel for manual verification · Instant workspace
                      preview
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {showWorkspaceLink && (
                      <Link
                        to="/keyword-pro"
                        onClick={onClose}
                        className="px-4 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                      >
                        Try Workspace First
                      </Link>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 text-xs font-semibold btn-gold-glow disabled:opacity-50 rounded-lg whitespace-nowrap"
                    >
                      {submitting ? 'Submitting Payment...' : 'Submit Payment'}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
