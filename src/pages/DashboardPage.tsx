import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Shield,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { AirtmPaymentPanel } from '../components/AirtmPaymentPanel';
import { ProductDemoModal } from '../components/ProductDemoModal';
import { SavedRoiComparisonSection } from '../components/SavedRoiComparisonSection';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_SAAS_PRODUCTS } from '../data/catalogDefaults';
import {
  cancelOwnSubscription,
  deleteRoiReport,
  fetchUserRoiReports,
  fetchUserSubscriptions,
  getOrCreateUserAIQuota,
  getTrialDaysLeft,
  getTrialEndDate,
  isTrialExpiredNow,
  isTrialSubscriptionRecord,
  updateRoiReport,
  updateUserCompanyProfile,
} from '../services/firestoreService';
import type {
  RoiReportRecord,
  SaasProduct,
  SubscriptionRecord,
  UserAIQuota,
} from '../types/domain';

function StatusDisplay({ sub }: { sub: SubscriptionRecord }) {
  if (sub.status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Active
      </span>
    );
  }
  if (sub.status === 'TRIAL_ACTIVE' || sub.status === 'TRIAL') {
    const daysLeft = getTrialDaysLeft(sub);
    return (
      <div className="space-y-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          14-Day Trial Active
        </span>
        <p className="text-[11px] font-medium text-cyan-200/90 whitespace-nowrap">
          {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left in trial
        </p>
      </div>
    );
  }
  if (sub.status === 'EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
        <Lock className="w-3.5 h-3.5 shrink-0" />
        Expired
      </span>
    );
  }
  if (sub.status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B]">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Pending Approval
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8]">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      Cancelled
    </span>
  );
}

export function DashboardPage() {
  const { profile, isAdmin, signOut, refreshProfile } = useAuth();
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [roiReports, setRoiReports] = useState<RoiReportRecord[]>([]);
  const [aiQuota, setAiQuota] = useState<UserAIQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [demoProduct, setDemoProduct] = useState<SaasProduct | null>(null);
  const [upgradeSub, setUpgradeSub] = useState<SubscriptionRecord | null>(null);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [company, setCompany] = useState(profile?.company ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const loadSubscriptions = async (userProfile: NonNullable<typeof profile>) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [items, quota, savedReports] = await Promise.all([
        fetchUserSubscriptions(userProfile.uid),
        getOrCreateUserAIQuota(userProfile),
        fetchUserRoiReports(userProfile.uid).catch(() => []),
      ]);
      setSubscriptions(items);
      setAiQuota(quota);
      setRoiReports(savedReports);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load your subscriptions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setCompany(profile.company ?? '');
      void loadSubscriptions(profile);
    }
  }, [profile]);

  const handleUpdateRoiReport = async (
    reportId: string,
    updates: { title?: string; notes?: string },
  ) => {
    await updateRoiReport(reportId, updates);
    if (profile) {
      const refreshed = await fetchUserRoiReports(profile.uid).catch(() => roiReports);
      setRoiReports(refreshed);
    }
  };

  const handleDeleteRoiReport = async (reportId: string) => {
    await deleteRoiReport(reportId);
    setRoiReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      await updateUserCompanyProfile(profile.uid, displayName, company);
      await refreshProfile();
      setProfileSaved(true);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelSubscription = async (subId: string) => {
    await cancelOwnSubscription(subId);
    if (profile) {
      await loadSubscriptions(profile);
    }
  };

  const activeProductIds = new Set(
    subscriptions.filter((s) => s.status === 'ACTIVE').map((s) => s.productId),
  );

  const activeOrValidTrialSubs = subscriptions.filter(
    (s) => s.status === 'ACTIVE' || (isTrialSubscriptionRecord(s) && !isTrialExpiredNow(s)),
  );
  const activeCount = activeOrValidTrialSubs.length;
  const pendingCount = subscriptions.filter((s) => s.status === 'PENDING').length;

  const expiredSubs = subscriptions.filter(
    (s) => s.status === 'EXPIRED' && !activeProductIds.has(s.productId),
  );
  const activeTrialSubs = subscriptions.filter(
    (s) => isTrialSubscriptionRecord(s) && !isTrialExpiredNow(s) && !activeProductIds.has(s.productId),
  );

  const aiAssistantExpiredSub =
    expiredSubs.find((s) => s.productId === 'personal-ai-assistant') ?? null;

  const nextRenewal = [...activeOrValidTrialSubs].sort((a, b) => {
    const aDate = isTrialSubscriptionRecord(a) ? getTrialEndDate(a) : a.validUntil;
    const bDate = isTrialSubscriptionRecord(b) ? getTrialEndDate(b) : b.validUntil;
    return aDate.getTime() - bDate.getTime();
  })[0];

  const nextRenewalDate = nextRenewal
    ? isTrialSubscriptionRecord(nextRenewal)
      ? getTrialEndDate(nextRenewal)
      : nextRenewal.validUntil
    : null;

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-slate-800/70">
        <div>
          <p className="text-xs font-medium text-cyan-300 mb-1">Client Portal</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Welcome, <span className="text-metallic">{profile?.displayName}</span>
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {profile?.email} · Account Role: {isAdmin ? 'Super Admin' : 'Client'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              Open Super Admin Console
            </Link>
          )}
          <Link
            to="/ai-assistant"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            Open AI Assistant
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
          >
            Browse Products
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/pricing"
            className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
          >
            Add SaaS Plan
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Expired Trial Lock & Upgrade Banner */}
      {expiredSubs.length > 0 && (
        <div
          role="alert"
          className="rounded-xl bg-rose-950/35 border border-rose-500/45 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_0_32px_-12px_rgba(244,63,94,0.35)]"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Expired — Upgrade Plan via AirTM
              </h2>
              <p className="text-xs sm:text-sm text-rose-100/85 mt-1 leading-relaxed">
                Your 14-day free trial has ended for{' '}
                <strong className="text-white">
                  {expiredSubs.map((s) => s.productName).join(', ')}
                </strong>
                . Product dashboard access is locked until you upgrade via AirTM and submit your
                Transaction ID for verification.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setUpgradeSub(expiredSubs[0])}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
          >
            <CreditCard className="w-4 h-4" />
            Pay &amp; Submit AirTM Transaction ID
          </button>
        </div>
      )}

      {/* Active Free Trial Countdown Banner */}
      {activeTrialSubs.length > 0 && (
        <div className="rounded-xl bg-[#091229] border border-cyan-500/35 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {getTrialDaysLeft(activeTrialSubs[0])}{' '}
              {getTrialDaysLeft(activeTrialSubs[0]) === 1 ? 'day' : 'days'} left in your free trial
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-xs text-[#94A3B8]">
              {activeTrialSubs[0].productName} ({activeTrialSubs[0].planName}) · Ends{' '}
              <span className="font-mono text-white">
                {getTrialEndDate(activeTrialSubs[0]).toLocaleDateString('en-US', {
                  dateStyle: 'medium',
                })}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setUpgradeSub(activeTrialSubs[0])}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Upgrade Plan via AirTM
          </button>
        </div>
      )}

      {/* Personal AI Assistant SaaS Card */}
      <div className="glass-card rounded-xl p-6 border border-[#10B981]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-[#10B981]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                Personal AI Assistant Workspace
              </h2>
              {aiQuota && (
                <span className="text-xs font-semibold text-[#FBBF24]">
                  · {aiQuota.plan_tier} Tier
                </span>
              )}
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              {aiAssistantExpiredSub
                ? 'Your 14-day free trial for Personal AI Assistant has expired. Upgrade via AirTM to unlock.'
                : aiQuota
                  ? aiQuota.is_enabled
                    ? `Monthly Quota: ${aiQuota.messages_used} / ${aiQuota.monthly_limit} messages used · Access Active`
                    : 'AI Assistant access is currently paused by your workspace administrator.'
                  : 'Launch streaming AI assistants with custom instructions and knowledge bases.'}
            </p>
          </div>
        </div>
        {aiAssistantExpiredSub ? (
          <button
            type="button"
            onClick={() => setUpgradeSub(aiAssistantExpiredSub)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            Expired — Upgrade Plan via AirTM
          </button>
        ) : (
          <Link
            to="/ai-assistant"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0"
          >
            Launch Workspace
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="glass-card glass-card-hover rounded-xl p-6">
          <p className="text-xs text-[#94A3B8]">Active &amp; Trial Workspaces</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-white mt-2">
            {activeCount}
          </p>
        </div>
        <div className="glass-card glass-card-hover rounded-xl p-6">
          <p className="text-xs text-[#94A3B8]">Pending Activation</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-white mt-2">
            {pendingCount}
          </p>
        </div>
        <div className="glass-card glass-card-hover rounded-xl p-6">
          <p className="text-xs text-[#94A3B8]">Next Renewal / Trial Expiry</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-white mt-3">
            {nextRenewalDate ? nextRenewalDate.toLocaleDateString('en-US', { dateStyle: 'medium' }) : '—'}
          </p>
        </div>
      </div>

      {/* Subscriptions List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            Your SaaS Subscriptions &amp; Launch Links
          </h2>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-24 glass-card rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="glass-card rounded-xl p-10 text-center">
            <h3 className="font-display text-base font-semibold text-white">
              No SaaS Subscriptions Found
            </h3>
            <p className="mt-2 text-sm text-[#94A3B8] max-w-md mx-auto">
              Start a 14-day free trial on MediCore HMS, FlowSync CRM, LexVault AI, or select an
              Agency Retainer to provision your workspace.
            </p>
            <Link
              to="/pricing"
              className="inline-block mt-5 px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg"
            >
              Browse Pricing &amp; Plans
            </Link>
          </div>
        ) : (
          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3.5 px-5 font-medium">Product</th>
                    <th className="py-3.5 px-5 font-medium">Plan &amp; Cadence</th>
                    <th className="py-3.5 px-5 font-medium text-right">Rate</th>
                    <th className="py-3.5 px-5 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium">Valid / Trial Ends</th>
                    <th className="py-3.5 px-5 font-medium text-right">Workspace Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {subscriptions.map((sub) => {
                    const isTrialSub = isTrialSubscriptionRecord(sub);
                    const isExpired = sub.status === 'EXPIRED' && !activeProductIds.has(sub.productId);
                    const canLaunch =
                      sub.status === 'ACTIVE' || (isTrialSub && !isTrialExpiredNow(sub));
                    const expiryDate = isTrialSub ? getTrialEndDate(sub) : sub.validUntil;

                    return (
                      <tr key={sub.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-medium text-white">{sub.productName}</p>
                          {sub.companyName && (
                            <p className="text-xs text-[#94A3B8] mt-0.5">{sub.companyName}</p>
                          )}
                        </td>
                        <td className="py-4 px-5 text-slate-300">
                          <div>
                            {sub.planName} ·{' '}
                            {sub.billingCycle === 'LIFETIME'
                              ? 'Lifetime'
                              : sub.billingCycle === 'YEARLY'
                                ? 'Yearly'
                                : 'Monthly'}
                          </div>
                          {(sub.paymentMethod === 'AIRTM' ||
                            sub.paymentMethod === 'BKASH' ||
                            sub.paymentMethod === 'NAGAD') &&
                            sub.airtmTransactionId && (
                              <div className="text-[11px] font-mono text-[#FCD34D] mt-0.5">
                                {sub.paymentMethod === 'BKASH'
                                  ? 'bKash'
                                  : sub.paymentMethod === 'NAGAD'
                                    ? 'Nagad'
                                    : 'AirTM'}{' '}
                                Tx: {sub.airtmTransactionId}
                              </div>
                            )}
                        </td>
                        <td className="py-4 px-5 text-right font-mono tabular-nums text-white">
                          {sub.billingCycle === 'LIFETIME'
                            ? `$${sub.amountUsd} once`
                            : `$${sub.amountUsd}/mo`}
                        </td>
                        <td className="py-4 px-5">
                          <StatusDisplay sub={sub} />
                        </td>
                        <td className="py-4 px-5 font-mono tabular-nums text-xs text-slate-300">
                          {sub.billingCycle === 'LIFETIME'
                            ? 'Lifetime Access'
                            : expiryDate.toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {canLaunch &&
                              (sub.appUrl.startsWith('/') ? (
                                <Link
                                  to={sub.appUrl}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold btn-primary-glow rounded-md whitespace-nowrap"
                                >
                                  Launch Workspace
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const matched =
                                      DEFAULT_SAAS_PRODUCTS.find((p) => p.id === sub.productId) ??
                                      DEFAULT_SAAS_PRODUCTS[0];
                                    setDemoProduct({ ...matched, name: sub.productName });
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold btn-primary-glow rounded-md whitespace-nowrap"
                                >
                                  Launch App
                                  <LayoutDashboard className="w-3.5 h-3.5" />
                                </button>
                              ))}
                            {isExpired && (
                              <button
                                type="button"
                                onClick={() => setUpgradeSub(sub)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold btn-gold-glow rounded-md whitespace-nowrap"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                Upgrade Plan via AirTM
                              </button>
                            )}
                            {!isExpired && isTrialSub && !activeProductIds.has(sub.productId) && (
                              <button
                                type="button"
                                onClick={() => setUpgradeSub(sub)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#FCD34D] border border-[#FBBF24]/40 hover:bg-[#FBBF24]/10 rounded-md transition-colors whitespace-nowrap"
                              >
                                Upgrade via AirTM
                              </button>
                            )}
                            {sub.status !== 'CANCELLED' && sub.status !== 'EXPIRED' && (
                              <button
                                type="button"
                                onClick={() => void handleCancelSubscription(sub.id)}
                                className="px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-rose-300 border border-slate-700/80 hover:border-rose-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Saved ROI Scenarios & Comparison */}
      <SavedRoiComparisonSection
        reports={roiReports}
        loading={loading}
        onUpdate={handleUpdateRoiReport}
        onDelete={handleDeleteRoiReport}
      />

      {/* Organization Profile Form */}
      <section className="pt-8 border-t border-slate-800/70">
        <div className="max-w-xl glass-card rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Organization Profile
          </h2>
          <p className="text-xs text-[#94A3B8] mb-5">
            Update the contact name and company displayed on your invoices and workspaces.
          </p>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="prof-company" className="block text-xs font-medium text-slate-300 mb-1.5">
                Company / Organization
              </label>
              <input
                id="prof-company"
                type="text"
                maxLength={140}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Your company name"
                className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {profileSaved ? (
                <span className="text-xs text-[#10B981]">Profile saved</span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <ProductDemoModal product={demoProduct} onClose={() => setDemoProduct(null)} />

      {/* Direct AirTM Upgrade Modal */}
      {upgradeSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-airtm-modal-title"
        >
          <div className="w-full max-w-2xl glass-modal bg-[#060B19] text-slate-100 rounded-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 shrink-0">
              <div>
                <h2
                  id="upgrade-airtm-modal-title"
                  className="font-display text-lg font-semibold text-white"
                >
                  Upgrade {upgradeSub.productName} (AirTM / bKash / Nagad)
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Send your subscription amount via AirTM, bKash, or Nagad and submit your
                  Transaction ID to activate your plan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpgradeSub(null)}
                aria-label="Close upgrade modal"
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <AirtmPaymentPanel
                productId={upgradeSub.productId}
                productName={upgradeSub.productName}
                appUrl={upgradeSub.appUrl}
                planId={upgradeSub.planId}
                planName={upgradeSub.planName}
                billingCycle={upgradeSub.billingCycle}
                unitMonthlyPrice={upgradeSub.amountUsd}
                trialDays={0}
                companyName={upgradeSub.companyName}
                forcePaidOnly
                showCompanyField
                compact
                onSubmitted={() => {
                  if (profile) {
                    void loadSubscriptions(profile);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

