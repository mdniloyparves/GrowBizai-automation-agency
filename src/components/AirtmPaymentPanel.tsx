import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AIRTM_RECIPIENT_EMAIL,
  BKASH_NAGAD_NUMBER,
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  TRIAL_USED_BLOCKED_MESSAGE,
  checkTrialEligibility,
  createAirtmPaymentRequest,
  createSubscription,
  isDisposableEmail,
  sanitizeWebsiteUrl,
} from '../services/firestoreService';
import { sendCheckoutEmailJsNotification } from '../services/emailjsService';
import type {
  AirtmPaymentRequest,
  BillingCycle,
  GatewayPaymentMethod,
  SubscriptionRecord,
} from '../types/domain';

interface AirtmPaymentPanelProps {
  productId: string;
  productName: string;
  appUrl?: string;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  unitMonthlyPrice: number;
  trialDays?: number;
  companyName?: string;
  onCompanyNameChange?: (value: string) => void;
  websiteUrl?: string;
  onWebsiteUrlChange?: (value: string) => void;
  requireWebsiteUrl?: boolean;
  showCompanyField?: boolean;
  compact?: boolean;
  forcePaidOnly?: boolean;
  hideTrialSwitch?: boolean;
  externalTrialBlockedReason?: string | null;
  onTrialStarted?: (subscription: SubscriptionRecord) => void;
  onSubmitted?: (result: {
    payment: AirtmPaymentRequest;
    subscriptionId?: string;
  }) => void;
}

type PanelMode = 'PAID_AIRTM' | 'FREE_TRIAL';

export function AirtmPaymentPanel({
  productId,
  productName,
  appUrl = '/dashboard',
  planId,
  planName,
  billingCycle,
  unitMonthlyPrice,
  trialDays = 0,
  companyName = '',
  onCompanyNameChange,
  websiteUrl = '',
  onWebsiteUrlChange,
  requireWebsiteUrl = false,
  showCompanyField = false,
  compact = false,
  forcePaidOnly = false,
  hideTrialSwitch = false,
  externalTrialBlockedReason = null,
  onTrialStarted,
  onSubmitted,
}: AirtmPaymentPanelProps) {
  const { profile, emailVerified, signInWithGoogle, mockSignIn, isMockAuth, authError } = useAuth();

  const [panelMode, setPanelMode] = useState<PanelMode>('PAID_AIRTM');
  const [gatewayMethod, setGatewayMethod] = useState<GatewayPaymentMethod>('AIRTM');
  const [clientAirtmEmail, setClientAirtmEmail] = useState(profile?.email ?? '');
  const [senderWalletNumber, setSenderWalletNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [localCompany, setLocalCompany] = useState(companyName);
  const [localWebsiteUrl, setLocalWebsiteUrl] = useState(websiteUrl);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingTrial, setCheckingTrial] = useState(false);
  const [trialBlockedReason, setTrialBlockedReason] = useState<string | null>(
    externalTrialBlockedReason,
  );
  const [disposableEmailError, setDisposableEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trialSuccess, setTrialSuccess] = useState<SubscriptionRecord | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    payment: AirtmPaymentRequest;
    subscriptionId?: string;
  } | null>(null);

  useEffect(() => {
    if (profile?.email && !clientAirtmEmail) {
      setClientAirtmEmail(profile.email);
    }
  }, [profile?.email, clientAirtmEmail]);

  useEffect(() => {
    setLocalCompany(companyName);
  }, [companyName]);

  useEffect(() => {
    setLocalWebsiteUrl(websiteUrl);
  }, [websiteUrl]);

  useEffect(() => {
    if (externalTrialBlockedReason) {
      setTrialBlockedReason(externalTrialBlockedReason);
      setPanelMode('PAID_AIRTM');
    }
  }, [externalTrialBlockedReason]);

  useEffect(() => {
    if (forcePaidOnly) {
      setPanelMode('PAID_AIRTM');
    }
  }, [forcePaidOnly]);

  // Real-time anti-abuse check: block disposable domains & check trial eligibility by userId + normalizedEmail
  useEffect(() => {
    let active = true;
    const trimmedAirtm = clientAirtmEmail.trim();
    const validTypedEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedAirtm) ? trimmedAirtm : '';

    if (isDisposableEmail(validTypedEmail) || isDisposableEmail(profile?.email)) {
      setDisposableEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      setPanelMode('PAID_AIRTM');
      return;
    }
    setDisposableEmailError(null);

    if (!profile?.uid && !validTypedEmail) {
      if (!externalTrialBlockedReason) {
        setTrialBlockedReason(null);
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      setCheckingTrial(true);
      try {
        const res = await checkTrialEligibility({
          userId: profile?.uid,
          userEmail: profile?.email ?? validTypedEmail,
          clientAirtmEmail: validTypedEmail,
          productId,
        });
        if (!active) return;
        if (res.isDisposableBlocked) {
          setDisposableEmailError(res.reason ?? DISPOSABLE_EMAIL_ERROR_MESSAGE);
          setPanelMode('PAID_AIRTM');
        } else if (!res.eligible) {
          setDisposableEmailError(null);
          setTrialBlockedReason(res.reason ?? TRIAL_USED_BLOCKED_MESSAGE);
          setPanelMode('PAID_AIRTM');
        } else {
          setDisposableEmailError(null);
          if (!externalTrialBlockedReason) {
            setTrialBlockedReason(null);
          }
        }
      } finally {
        if (active) setCheckingTrial(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [profile?.uid, profile?.email, clientAirtmEmail, productId, externalTrialBlockedReason]);

  const isVerifiedAccount = Boolean(profile && emailVerified);
  const effectiveTrialBlocked = Boolean(trialBlockedReason);
  const showTrialModeOption =
    trialDays > 0 && unitMonthlyPrice > 0 && !forcePaidOnly && !hideTrialSwitch;
  const totalAmountUsd =
    billingCycle === 'YEARLY' ? unitMonthlyPrice * 12 : unitMonthlyPrice;

  const isWalletGateway = gatewayMethod === 'BKASH' || gatewayMethod === 'NAGAD';
  const activeRecipientValue = isWalletGateway ? BKASH_NAGAD_NUMBER : AIRTM_RECIPIENT_EMAIL;
  const activeGatewayLabel =
    gatewayMethod === 'BKASH' ? 'bKash' : gatewayMethod === 'NAGAD' ? 'Nagad' : 'AirTM';

  const handleCopyRecipient = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(activeRecipientValue);
      } else {
        const helper = document.createElement('textarea');
        helper.value = activeRecipientValue;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSelectTrialMode = async () => {
    setError(null);
    if (effectiveTrialBlocked) {
      setPanelMode('PAID_AIRTM');
      return;
    }
    if (isDisposableEmail(clientAirtmEmail) || isDisposableEmail(profile?.email)) {
      setDisposableEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      setPanelMode('PAID_AIRTM');
      return;
    }
    if (!isVerifiedAccount) {
      setPanelMode('FREE_TRIAL');
      return;
    }
    setCheckingTrial(true);
    try {
      const check = await checkTrialEligibility({
        userId: profile?.uid,
        userEmail: profile?.email ?? clientAirtmEmail.trim(),
        clientAirtmEmail: clientAirtmEmail.trim(),
        productId,
      });
      if (check.isDisposableBlocked) {
        setDisposableEmailError(check.reason ?? DISPOSABLE_EMAIL_ERROR_MESSAGE);
        setPanelMode('PAID_AIRTM');
        return;
      }
      if (!check.eligible) {
        setTrialBlockedReason(check.reason ?? TRIAL_USED_BLOCKED_MESSAGE);
        setPanelMode('PAID_AIRTM');
        return;
      }
      setPanelMode('FREE_TRIAL');
    } finally {
      setCheckingTrial(false);
    }
  };

  const handleStartFreeTrial = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!profile || !emailVerified) {
      setError('Sign in with Google to Start 14-Day Free Trial.');
      return;
    }

    const trimmedEmail = (clientAirtmEmail || profile.email).trim();
    if (isDisposableEmail(profile.email) || isDisposableEmail(trimmedEmail)) {
      setDisposableEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      setError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      return;
    }

    const resolvedCompany = (onCompanyNameChange ? companyName : localCompany).trim();
    const rawWebsiteUrl = (onWebsiteUrlChange ? websiteUrl : localWebsiteUrl).trim();
    const cleanWebsiteUrl = sanitizeWebsiteUrl(rawWebsiteUrl);
    if ((requireWebsiteUrl || rawWebsiteUrl.length > 0) && !cleanWebsiteUrl) {
      setError(
        'Please enter a valid Website URL starting with https:// or http:// (e.g., https://example.com).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const eligibility = await checkTrialEligibility({
        userId: profile.uid,
        userEmail: profile.email,
        clientAirtmEmail: trimmedEmail,
        productId,
      });
      if (eligibility.isDisposableBlocked) {
        setDisposableEmailError(eligibility.reason ?? DISPOSABLE_EMAIL_ERROR_MESSAGE);
        setError(eligibility.reason ?? DISPOSABLE_EMAIL_ERROR_MESSAGE);
        return;
      }
      if (!eligibility.eligible) {
        setTrialBlockedReason(eligibility.reason ?? TRIAL_USED_BLOCKED_MESSAGE);
        setPanelMode('PAID_AIRTM');
        return;
      }

      const sub = await createSubscription({
        userId: profile.uid,
        userEmail: profile.email,
        emailVerified,
        userName: profile.displayName,
        companyName: resolvedCompany || profile.company || '',
        ...(cleanWebsiteUrl ? { websiteUrl: cleanWebsiteUrl } : {}),
        productId,
        productName,
        appUrl,
        planId,
        planName,
        billingCycle,
        amountUsd: unitMonthlyPrice,
        trialDays: 14,
        paymentMethod: 'FREE_TRIAL',
        clientAirtmEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ? trimmedEmail : undefined,
      });

      setTrialBlockedReason(TRIAL_USED_BLOCKED_MESSAGE);
      setTrialSuccess(sub);
      onTrialStarted?.(sub);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg === DISPOSABLE_EMAIL_ERROR_MESSAGE) {
        setDisposableEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
        setError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      } else if (rawMsg.includes('already used your 14-day free trial')) {
        setTrialBlockedReason(TRIAL_USED_BLOCKED_MESSAGE);
        setPanelMode('PAID_AIRTM');
      } else {
        setError(
          rawMsg && !rawMsg.startsWith('{')
            ? rawMsg
            : 'Unable to activate free trial right now. Please try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = (clientAirtmEmail || profile?.email || '').trim();
    const trimmedWallet = senderWalletNumber.trim();
    const trimmedTx = transactionId.trim();
    const resolvedCompany = (onCompanyNameChange ? companyName : localCompany).trim();
    const rawWebsiteUrl = (onWebsiteUrlChange ? websiteUrl : localWebsiteUrl).trim();
    const cleanWebsiteUrl = sanitizeWebsiteUrl(rawWebsiteUrl);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        isWalletGateway
          ? 'Please enter a valid contact email address.'
          : "Please enter a valid Client's AirTM Email address.",
      );
      return;
    }
    if (isDisposableEmail(trimmedEmail)) {
      setDisposableEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      setError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      return;
    }
    if (isWalletGateway && (trimmedWallet.length < 6 || trimmedWallet.length > 30)) {
      setError(`Please enter your sender ${activeGatewayLabel} number (6-30 characters).`);
      return;
    }
    if (trimmedTx.length < 3) {
      setError(
        `Please enter your ${activeGatewayLabel} Transaction ID / Reference Number (min 3 characters).`,
      );
      return;
    }
    if ((requireWebsiteUrl || rawWebsiteUrl.length > 0) && !cleanWebsiteUrl) {
      setError(
        'Please enter a valid Website URL starting with https:// or http:// (e.g., https://example.com).',
      );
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
          companyName: resolvedCompany || profile.company || '',
          ...(cleanWebsiteUrl ? { websiteUrl: cleanWebsiteUrl } : {}),
          productId,
          productName,
          appUrl,
          planId,
          planName,
          billingCycle,
          amountUsd: unitMonthlyPrice,
          trialDays: 0,
          paymentMethod: gatewayMethod,
          recipientAccount: activeRecipientValue,
          senderAccount: isWalletGateway ? trimmedWallet : trimmedEmail,
          ...(gatewayMethod === 'AIRTM'
            ? {
                airtmRecipientEmail: AIRTM_RECIPIENT_EMAIL,
                clientAirtmEmail: trimmedEmail,
              }
            : {}),
          airtmTransactionId: trimmedTx,
        });
        linkedSubId = sub.id;
      }

      const payment = await createAirtmPaymentRequest({
        userId: profile ? profile.uid : 'guest',
        subscriptionId: linkedSubId,
        userEmail: profile?.email ?? trimmedEmail,
        userName: profile?.displayName || guestName.trim() || trimmedEmail.split('@')[0],
        companyName: resolvedCompany || profile?.company || '',
        ...(cleanWebsiteUrl ? { websiteUrl: cleanWebsiteUrl } : {}),
        productId,
        productName,
        planId,
        planName,
        billingCycle,
        amountUsd: totalAmountUsd,
        paymentMethod: gatewayMethod,
        recipientAccount: activeRecipientValue,
        senderAccount: isWalletGateway ? trimmedWallet : trimmedEmail,
        ...(gatewayMethod === 'AIRTM' ? { clientAirtmEmail: trimmedEmail } : {}),
        transactionId: trimmedTx,
      });

      void sendCheckoutEmailJsNotification(payment);

      const result = { payment, subscriptionId: linkedSubId };
      setSubmittedRecord(result);
      setTransactionId('');
      onSubmitted?.(result);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setError(
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'Unable to submit payment request right now. Please double-check your details and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (trialSuccess && !onTrialStarted) {
    return (
      <div
        className="rounded-xl bg-[#091229] border border-[#10B981]/40 p-5 space-y-4"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="font-display text-base font-semibold text-white">
              14-Day Free Trial Activated ({trialSuccess.productName})
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Your trial for{' '}
              <span className="text-white font-medium">{trialSuccess.planName}</span> is now active
              until{' '}
              <span className="font-mono font-semibold text-[#FBBF24]">
                {(trialSuccess.trialEndDate ?? trialSuccess.validUntil).toLocaleDateString('en-US', {
                  dateStyle: 'medium',
                })}
              </span>
              .
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Link
            to="/dashboard"
            className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
          >
            Open Client Portal
          </Link>
        </div>
      </div>
    );
  }

  if (submittedRecord && !onSubmitted) {
    return (
      <div
        className="rounded-xl bg-[#091229] border border-[#10B981]/40 p-5 space-y-4"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="font-display text-base font-semibold text-white">
              {submittedRecord.payment.paymentMethod === 'BKASH'
                ? 'bKash'
                : submittedRecord.payment.paymentMethod === 'NAGAD'
                  ? 'Nagad'
                  : 'AirTM'}{' '}
              Payment Submitted for Manual Verification
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Your payment request of{' '}
              <span className="font-mono font-semibold text-[#FBBF24]">
                ${submittedRecord.payment.amountUsd.toLocaleString()} USD
              </span>{' '}
              for <span className="text-white font-medium">{submittedRecord.payment.productName}</span>{' '}
              ({submittedRecord.payment.planName}) has been saved to our Admin Panel queue.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] font-mono text-slate-300">
              <span>
                Request ID: <strong className="text-cyan-300">{submittedRecord.payment.id}</strong>
              </span>
              <span>
                Transaction ID:{' '}
                <strong className="text-emerald-300">{submittedRecord.payment.transactionId}</strong>
              </span>
              <span>
                Status: <strong className="text-[#FBBF24]">Pending Verification</strong>
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={() => setSubmittedRecord(null)}
            className="px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
          >
            Submit Another Payment
          </button>
          {profile && (
            <Link
              to="/dashboard"
              className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
            >
              View in Client Portal
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl bg-[#091229]/95 border border-[#FBBF24]/35 ${
        compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      {/* Anti-Abuse Warning when disposable/temporary email domain is entered */}
      {disposableEmailError && (
        <div
          role="alert"
          className="rounded-lg bg-rose-950/40 border border-rose-500/45 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-200"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{disposableEmailError}</span>
        </div>
      )}

      {/* Anti-Abuse Warning when account/email already claimed 14-day free trial */}
      {effectiveTrialBlocked && (
        <div
          role="alert"
          className="rounded-lg bg-amber-950/35 border border-amber-500/45 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
          <span>{trialBlockedReason}</span>
        </div>
      )}

      {/* Checkout Mode Toggle (Paid AirTM vs Eligible One-Time 14-Day Free Trial) */}
      {showTrialModeOption && (
        <div className="flex flex-wrap items-center gap-2 p-1 bg-[#060B19] border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setPanelMode('PAID_AIRTM');
              setError(null);
            }}
            className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
              panelMode === 'PAID_AIRTM'
                ? 'btn-gold-glow'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Paid AirTM Checkout
          </button>
          <button
            type="button"
            disabled={effectiveTrialBlocked || Boolean(disposableEmailError) || checkingTrial}
            onClick={() => void handleSelectTrialMode()}
            className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
              effectiveTrialBlocked || disposableEmailError
                ? 'opacity-45 cursor-not-allowed text-slate-400'
                : panelMode === 'FREE_TRIAL'
                  ? 'btn-primary-glow'
                  : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {effectiveTrialBlocked
              ? 'Free Trial Already Used'
              : 'Start 14-Day Free Trial (1 per account)'}
          </button>
        </div>
      )}

      {panelMode === 'FREE_TRIAL' && !effectiveTrialBlocked && !forcePaidOnly ? (
        !profile || !emailVerified ? (
          <div className="space-y-4 p-4 rounded-xl bg-[#060B19]/80 border border-slate-800">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Verified Account Required for 14-Day Free Trial</span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Guest free trials are disabled. Sign in with your verified Google account to check
              eligibility and activate your 14-day free trial for {productName} ({planName}).
              Temporary or disposable emails are not permitted.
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
                className="px-4 py-2.5 text-xs font-semibold btn-primary-glow rounded-lg"
              >
                Sign in with Google to Start 14-Day Free Trial
              </button>
              <button
                type="button"
                onClick={() => setPanelMode('PAID_AIRTM')}
                className="px-4 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg"
              >
                Pay via AirTM Instead
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleStartFreeTrial} className="space-y-3.5">
            <div className="rounded-lg bg-[#060B19] border border-[#10B981]/35 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#10B981]">
                14-Day Free Trial Eligible · {productName} ({planName})
              </p>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Starts immediately for <span className="text-white font-mono">{profile.email}</span>{' '}
                and automatically expires after 14 days unless upgraded via AirTM. Limit one free
                trial per account.
              </p>
            </div>

            {showCompanyField && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor={`trial-company-${productId}`}
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Organization / Company Name (Optional)
                  </label>
                  <input
                    id={`trial-company-${productId}`}
                    type="text"
                    maxLength={140}
                    value={onCompanyNameChange ? companyName : localCompany}
                    onChange={(e) => {
                      if (onCompanyNameChange) {
                        onCompanyNameChange(e.target.value);
                      } else {
                        setLocalCompany(e.target.value);
                      }
                    }}
                    placeholder="e.g., Horizon Medical Center"
                    className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                {requireWebsiteUrl && (
                  <div>
                    <label
                      htmlFor={`trial-website-${productId}`}
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Your Website URL (e.g., https://example.com){' '}
                      <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id={`trial-website-${productId}`}
                      type="url"
                      required
                      maxLength={300}
                      value={onWebsiteUrlChange ? websiteUrl : localWebsiteUrl}
                      onChange={(e) => {
                        if (onWebsiteUrlChange) {
                          onWebsiteUrlChange(e.target.value);
                        } else {
                          setLocalWebsiteUrl(e.target.value);
                        }
                      }}
                      placeholder="https://example.com"
                      className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                    />
                  </div>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting || checkingTrial}
                className="px-5 py-2.5 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                {submitting ? 'Activating 14-Day Trial...' : 'Activate 14-Day Free Trial'}
              </button>
            </div>
          </form>
        )
      ) : (
        <>
          {/* Payment Gateway Selector: AirTM + bKash + Nagad */}
          <div className="grid grid-cols-3 gap-2 p-1 bg-[#060B19] border border-slate-800 rounded-lg">
            {(
              [
                { id: 'AIRTM', label: 'AirTM', sub: 'USD Email' },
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

          {/* Header + Recipient Copy Box */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[11px] font-semibold uppercase tracking-wider text-[#FCD34D]">
                  <CreditCard className="w-3.5 h-3.5" />
                  {activeGatewayLabel} Payment Method
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#10B981]">
                  Amount Due: ${totalAmountUsd.toLocaleString()} USD (
                  {billingCycle === 'LIFETIME'
                    ? 'One-Time / Lifetime'
                    : billingCycle === 'YEARLY'
                      ? 'Yearly'
                      : 'Monthly'}
                  )
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {isWalletGateway
                  ? `Send the ${billingCycle === 'LIFETIME' ? 'one-time lifetime' : 'subscription'} amount via ${activeGatewayLabel} to ${BKASH_NAGAD_NUMBER}, then enter your ${activeGatewayLabel} number and Transaction ID (TrxID) below.`
                  : `Send the ${billingCycle === 'LIFETIME' ? 'one-time lifetime' : 'subscription'} amount to the AirTM email above, then enter your Transaction ID / Reference Number and your AirTM email below to confirm your payment.`}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#060B19] border border-[#10B981]/40 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Mail className="w-4 h-4 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    {isWalletGateway ? `${activeGatewayLabel} Number` : 'AirTM Email Address'}
                  </span>
                  <span className="font-mono text-xs sm:text-sm font-semibold text-white select-all break-all">
                    {activeRecipientValue}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyRecipient()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] hover:bg-[#10B981]/25 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedEmail ? 'Copied!' : isWalletGateway ? 'Copy Number' : 'Copy Email'}
              </button>
            </div>
          </div>

          {/* Confirmation Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor={`airtm-client-email-${productId}`}
                  className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                >
                  {isWalletGateway ? 'Your Account Email *' : "Client's AirTM Email *"}
                </label>
                <input
                  id={`airtm-client-email-${productId}`}
                  type="email"
                  required
                  maxLength={200}
                  value={clientAirtmEmail}
                  onChange={(e) => setClientAirtmEmail(e.target.value)}
                  placeholder={isWalletGateway ? 'you@example.com' : 'client-airtm@example.com'}
                  className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                />
              </div>

              {isWalletGateway && (
                <div>
                  <label
                    htmlFor={`wallet-sender-number-${productId}`}
                    className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                  >
                    Sender {activeGatewayLabel} Number *
                  </label>
                  <input
                    id={`wallet-sender-number-${productId}`}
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

              <div className={isWalletGateway ? 'sm:col-span-2' : ''}>
                <label
                  htmlFor={`airtm-transaction-id-${productId}`}
                  className="block text-xs font-semibold text-[#FCD34D] mb-1.5"
                >
                  {isWalletGateway
                    ? `${activeGatewayLabel} Transaction ID (TrxID) *`
                    : 'Transaction ID / Reference Number *'}
                </label>
                <input
                  id={`airtm-transaction-id-${productId}`}
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder={
                    isWalletGateway
                      ? `e.g., ${gatewayMethod === 'BKASH' ? 'BKH8291048' : 'NGD8291048'}`
                      : 'e.g., AIRTM-9482015'
                  }
                  className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg font-mono"
                />
              </div>
            </div>

            {(showCompanyField || !profile) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {!profile && (
                  <div>
                    <label
                      htmlFor={`airtm-guest-name-${productId}`}
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Your Name (Optional)
                    </label>
                    <input
                      id={`airtm-guest-name-${productId}`}
                      type="text"
                      maxLength={120}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                    />
                  </div>
                )}
                {showCompanyField && (
                  <div className={!profile ? '' : 'sm:col-span-2'}>
                    <label
                      htmlFor={`airtm-company-${productId}`}
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Organization / Company Name (Optional)
                    </label>
                    <input
                      id={`airtm-company-${productId}`}
                      type="text"
                      maxLength={140}
                      value={onCompanyNameChange ? companyName : localCompany}
                      onChange={(e) => {
                        if (onCompanyNameChange) {
                          onCompanyNameChange(e.target.value);
                        } else {
                          setLocalCompany(e.target.value);
                        }
                      }}
                      placeholder="e.g., Horizon Medical Center"
                      className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                    />
                  </div>
                )}
                {requireWebsiteUrl && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`airtm-website-${productId}`}
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Your Website URL (e.g., https://example.com){' '}
                      <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id={`airtm-website-${productId}`}
                      type="url"
                      required
                      maxLength={300}
                      value={onWebsiteUrlChange ? websiteUrl : localWebsiteUrl}
                      onChange={(e) => {
                        if (onWebsiteUrlChange) {
                          onWebsiteUrlChange(e.target.value);
                        } else {
                          setLocalWebsiteUrl(e.target.value);
                        }
                      }}
                      placeholder="https://example.com"
                      className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                    />
                  </div>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
              >
                {error}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="text-xs text-[#94A3B8] space-y-1">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    Saved to GrowBizAI Admin Panel for manual verification
                    {trialDays > 0 && !effectiveTrialBlocked && !forcePaidOnly
                      ? ` · ${trialDays}-Day Free Trial eligible`
                      : ''}
                  </span>
                </div>
                {!isVerifiedAccount && (
                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    {trialDays > 0 && !effectiveTrialBlocked && !forcePaidOnly ? (
                      <button
                        type="button"
                        onClick={() =>
                          void (isMockAuth ? mockSignIn('CLIENT') : signInWithGoogle())
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold btn-primary-glow rounded-lg"
                      >
                        Sign in with Google to Start 14-Day Free Trial
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        Want workspace auto-linking in Client Portal?{' '}
                        <button
                          type="button"
                          onClick={() =>
                            void (isMockAuth ? mockSignIn('CLIENT') : signInWithGoogle())
                          }
                          className="text-cyan-300 hover:text-cyan-200 underline font-medium"
                        >
                          Sign in with Google
                        </button>{' '}
                        or submit directly above.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold btn-gold-glow disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
              >
                {submitting ? 'Submitting Payment...' : 'Submit Payment'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
