import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  CreditCard,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { AirtmPaymentPanel } from './AirtmPaymentPanel';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_SAAS_PRODUCTS } from '../data/catalogDefaults';
import {
  fetchUserSubscriptions,
  getTrialDaysLeft,
  getTrialEndDate,
  isTrialExpiredNow,
  isTrialSubscriptionRecord,
} from '../services/firestoreService';
import type { SubscriptionRecord } from '../types/domain';

interface ProductTrialAccessGuardProps {
  productId: string;
  productName: string;
  children: ReactNode;
}

export function ProductTrialAccessGuard({
  productId,
  productName,
  children,
}: ProductTrialAccessGuardProps) {
  const { profile, authReady } = useAuth();
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [showUpgradeCheckout, setShowUpgradeCheckout] = useState(false);
  const [trialModalOpen, setTrialModalOpen] = useState(false);

  const loadSubs = useCallback(async () => {
    if (!profile) {
      setSubscriptions([]);
      return;
    }
    setLoadingSubs(true);
    try {
      const items = await fetchUserSubscriptions(profile.uid);
      setSubscriptions(items);
    } catch {
      setSubscriptions([]);
    } finally {
      setLoadingSubs(false);
    }
  }, [profile]);

  useEffect(() => {
    if (authReady) {
      void loadSubs();
    }
  }, [authReady, loadSubs]);

  const productSubs = subscriptions.filter((s) => s.productId === productId);
  const activePaidSub = productSubs.find((s) => s.status === 'ACTIVE') ?? null;
  const activeTrialSub =
    productSubs.find((s) => isTrialSubscriptionRecord(s) && !isTrialExpiredNow(s)) ?? null;
  const expiredSub =
    productSubs.find(
      (s) =>
        s.status === 'EXPIRED' || (isTrialSubscriptionRecord(s) && isTrialExpiredNow(s)),
    ) ?? null;

  const fallbackProduct =
    DEFAULT_SAAS_PRODUCTS.find((p) => p.id === productId) ?? DEFAULT_SAAS_PRODUCTS[0];

  // Lock access whenever the user has an EXPIRED trial and no verified ACTIVE paid plan
  if (profile && !loadingSubs && !activePaidSub && !activeTrialSub && expiredSub) {
    const expiredAt = getTrialEndDate(expiredSub);
    return (
      <div className="min-h-screen bg-[#060B19] text-slate-100 px-6 py-12 flex items-center justify-center">
        <div className="w-full max-w-3xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Client Portal
            </Link>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-950/60 border border-rose-500/40 text-xs font-semibold text-rose-300">
              <Lock className="w-3.5 h-3.5" />
              Workspace Access Locked
            </span>
          </div>

          <div
            role="alert"
            className="rounded-2xl bg-[#091229] border border-rose-500/45 p-6 sm:p-8 shadow-[0_0_40px_-14px_rgba(244,63,94,0.35)] space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-rose-400" />
                </div>
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Expired — Upgrade Plan via AirTM
                  </h1>
                  <p className="text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Your 14-day free trial for{' '}
                    <strong className="text-white">{productName}</strong> ({expiredSub.planName})
                    expired on{' '}
                    <span className="font-mono text-rose-300">
                      {expiredAt.toLocaleDateString('en-US', { dateStyle: 'medium' })}
                    </span>
                    . Upgrade your plan via AirTM and submit your Transaction ID to unlock
                    full workspace access.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowUpgradeCheckout(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold btn-gold-glow rounded-xl whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-4 h-4" />
                Pay &amp; Submit AirTM Transaction ID
              </button>
            </div>

            {showUpgradeCheckout && (
              <div className="pt-4 border-t border-slate-800/80">
                <AirtmPaymentPanel
                  productId={expiredSub.productId}
                  productName={expiredSub.productName || productName}
                  appUrl={expiredSub.appUrl || fallbackProduct.appUrl}
                  planId={expiredSub.planId}
                  planName={expiredSub.planName}
                  billingCycle={expiredSub.billingCycle}
                  unitMonthlyPrice={expiredSub.amountUsd || fallbackProduct.startingPrice}
                  trialDays={0}
                  companyName={expiredSub.companyName}
                  forcePaidOnly
                  showCompanyField
                  compact
                  onSubmitted={() => void loadSubs()}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Active 14-day trial countdown bar when trial is still valid and not yet paid
  const daysLeft = activeTrialSub ? getTrialDaysLeft(activeTrialSub) : null;

  return (
    <div className="min-h-screen flex flex-col">
      {profile && !activePaidSub && activeTrialSub && daysLeft !== null && (
        <div className="bg-[#091229] border-b border-[#10B981]/35 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200 z-40">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 font-semibold">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left in your free trial
            </span>
            <span className="text-[#94A3B8]">
              {productName} · Trial ends{' '}
              <span className="font-mono text-white">
                {getTrialEndDate(activeTrialSub).toLocaleDateString('en-US', {
                  dateStyle: 'medium',
                })}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/dashboard"
              className="px-3 py-1.5 rounded-md border border-slate-700 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            >
              Client Portal
            </Link>
            <button
              type="button"
              onClick={() => setTrialModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-semibold btn-gold-glow whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Upgrade Plan via AirTM
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">{children}</div>

      {trialModalOpen && activeTrialSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Upgrade ${productName} via AirTM`}
        >
          <div className="w-full max-w-2xl glass-modal bg-[#060B19] text-slate-100 rounded-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Upgrade {productName} via AirTM
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Submit your AirTM payment confirmation to activate full access before your trial
                  expires.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                aria-label="Close upgrade modal"
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <AirtmPaymentPanel
                productId={activeTrialSub.productId}
                productName={activeTrialSub.productName || productName}
                appUrl={activeTrialSub.appUrl || fallbackProduct.appUrl}
                planId={activeTrialSub.planId}
                planName={activeTrialSub.planName}
                billingCycle={activeTrialSub.billingCycle}
                unitMonthlyPrice={activeTrialSub.amountUsd || fallbackProduct.startingPrice}
                trialDays={0}
                companyName={activeTrialSub.companyName}
                forcePaidOnly
                showCompanyField
                compact
                onSubmitted={() => {
                  void loadSubs();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
