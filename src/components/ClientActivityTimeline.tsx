import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Rocket,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import type { AirtmPaymentRequest, SubscriptionRecord } from '../types/domain';

export type ActivityEventKind =
  | 'subscription_approval'
  | 'trial_launch'
  | 'gateway_payment';

type ActivityFilter = 'ALL' | ActivityEventKind;
type GatewayFilter = 'ALL' | 'AIRTM' | 'BKASH' | 'NAGAD';
type TimeWindowFilter = '7D' | '30D' | '90D' | 'ALL';

interface ActivityItem {
  id: string;
  kind: ActivityEventKind;
  timestamp: Date;
  title: string;
  summary: string;
  clientName: string;
  clientEmail: string;
  companyName?: string;
  websiteUrl?: string;
  productName: string;
  planName: string;
  billingCycle?: string;
  amountUsd: number;
  statusLabel: string;
  statusTone: 'emerald' | 'cyan' | 'amber' | 'rose' | 'slate';
  gateway?: 'AIRTM' | 'BKASH' | 'NAGAD';
  transactionId?: string;
  senderAccount?: string;
  validUntil?: Date;
  trialStartDate?: Date;
  trialEndDate?: Date;
  adminNotes?: string;
  sourceTab: 'subscriptions' | 'airtm-payments';
  searchText: string;
}

interface ClientActivityTimelineProps {
  subscriptions: SubscriptionRecord[];
  airtmPayments: AirtmPaymentRequest[];
  onNavigateTab?: (tab: 'subscriptions' | 'airtm-payments') => void;
}

const DEFAULT_VISIBLE_COUNT = 15;

function sanitizeWebsiteUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getGatewayLabel(gw?: 'AIRTM' | 'BKASH' | 'NAGAD'): string {
  if (gw === 'BKASH') return 'bKash';
  if (gw === 'NAGAD') return 'Nagad';
  return 'AirTM';
}

function normalizeGateway(method?: string): 'AIRTM' | 'BKASH' | 'NAGAD' {
  if (method === 'BKASH') return 'BKASH';
  if (method === 'NAGAD') return 'NAGAD';
  return 'AIRTM';
}

function formatUsd(amount: number): string {
  return `$${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  if (diffSec < 60 && diffSec >= -60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) {
    return diffMin > 0 ? `${diffMin}m ago` : `In ${Math.abs(diffMin)}m`;
  }
  const diffHr = Math.round(diffMin / 60);
  if (Math.abs(diffHr) < 24) {
    return diffHr > 0 ? `${diffHr}h ago` : `In ${Math.abs(diffHr)}h`;
  }
  const diffDay = Math.round(diffHr / 24);
  if (Math.abs(diffDay) < 7) {
    return diffDay > 0 ? `${diffDay}d ago` : `In ${Math.abs(diffDay)}d`;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

function getDayGroupLabel(date: Date): string {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const itemStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((todayStart - itemStart) / (24 * 60 * 60 * 1000));
  if (dayDiff === 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

function formatTrialDaysRemaining(endDate?: Date): string | null {
  if (!endDate) return null;
  const ms = endDate.getTime() - Date.now();
  const days = Math.ceil(ms / (24 * 60 * 60 * 1000));
  if (days < 0) return `Ended ${Math.abs(days)}d ago`;
  if (days === 0) return 'Ends today';
  return `${days}d remaining`;
}

function getToneClasses(tone: ActivityItem['statusTone']): string {
  switch (tone) {
    case 'emerald':
      return 'text-[#10B981]';
    case 'cyan':
      return 'text-cyan-300';
    case 'amber':
      return 'text-[#FBBF24]';
    case 'rose':
      return 'text-rose-400';
    default:
      return 'text-slate-400';
  }
}

function getNodeBorderClasses(item: ActivityItem): string {
  if (item.kind === 'subscription_approval') {
    return 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]';
  }
  if (item.kind === 'trial_launch') {
    return 'border-cyan-400/50 bg-cyan-500/10 text-cyan-300';
  }
  if (item.statusTone === 'emerald') {
    return 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]';
  }
  if (item.statusTone === 'amber') {
    return 'border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#FBBF24]';
  }
  return 'border-rose-500/50 bg-rose-500/10 text-rose-400';
}

function renderEventIcon(item: ActivityItem) {
  if (item.kind === 'subscription_approval') {
    return <CheckCircle2 className="w-3.5 h-3.5" />;
  }
  if (item.kind === 'trial_launch') {
    return <Rocket className="w-3.5 h-3.5" />;
  }
  if (item.statusTone === 'amber') {
    return <Clock className="w-3.5 h-3.5" />;
  }
  if (item.statusTone === 'rose') {
    return <XCircle className="w-3.5 h-3.5" />;
  }
  return <CreditCard className="w-3.5 h-3.5" />;
}

export function ClientActivityTimeline({
  subscriptions,
  airtmPayments,
  onNavigateTab,
}: ClientActivityTimelineProps) {
  const [categoryFilter, setCategoryFilter] = useState<ActivityFilter>('ALL');
  const [gatewayFilter, setGatewayFilter] = useState<GatewayFilter>('ALL');
  const [timeWindow, setTimeWindow] = useState<TimeWindowFilter>('30D');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(DEFAULT_VISIBLE_COUNT);
  const [copiedTxId, setCopiedTxId] = useState<string | null>(null);

  const allActivities = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];

    for (const sub of subscriptions) {
      if (sub.status === 'ACTIVE') {
        const ts = sub.updatedAt instanceof Date && !Number.isNaN(sub.updatedAt.getTime())
          ? sub.updatedAt
          : sub.createdAt;
        const safeWebsite = sanitizeWebsiteUrl(sub.websiteUrl);
        items.push({
          id: `sub-active-${sub.id}`,
          kind: 'subscription_approval',
          timestamp: ts,
          title: `Subscription approved for ${sub.productName}`,
          summary: `${sub.planName} · ${sub.billingCycle} · ${formatUsd(sub.amountUsd)}`,
          clientName: sub.userName || sub.userEmail,
          clientEmail: sub.userEmail,
          companyName: sub.companyName,
          websiteUrl: safeWebsite ?? undefined,
          productName: sub.productName,
          planName: sub.planName,
          billingCycle: sub.billingCycle,
          amountUsd: Number(sub.amountUsd) || 0,
          statusLabel: 'Approved · Active',
          statusTone: 'emerald',
          validUntil: sub.validUntil,
          transactionId: sub.airtmTransactionId,
          senderAccount: sub.senderAccount || sub.clientAirtmEmail,
          gateway:
            sub.paymentMethod === 'BKASH' ||
            sub.paymentMethod === 'NAGAD' ||
            sub.paymentMethod === 'AIRTM'
              ? sub.paymentMethod
              : undefined,
          sourceTab: 'subscriptions',
          searchText: [
            sub.userName,
            sub.userEmail,
            sub.companyName,
            sub.websiteUrl,
            sub.productName,
            sub.planName,
            sub.billingCycle,
            sub.airtmTransactionId,
            'approved active subscription',
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase(),
        });
      } else if (sub.status === 'TRIAL' || sub.status === 'TRIAL_ACTIVE') {
        const ts =
          sub.trialStartDate instanceof Date && !Number.isNaN(sub.trialStartDate.getTime())
            ? sub.trialStartDate
            : sub.createdAt;
        const safeWebsite = sanitizeWebsiteUrl(sub.websiteUrl);
        const remaining = formatTrialDaysRemaining(sub.trialEndDate ?? sub.validUntil);
        items.push({
          id: `sub-trial-${sub.id}`,
          kind: 'trial_launch',
          timestamp: ts,
          title: `Product trial launched for ${sub.productName}`,
          summary: `${sub.planName}${remaining ? ` · ${remaining}` : ''}`,
          clientName: sub.userName || sub.userEmail,
          clientEmail: sub.userEmail,
          companyName: sub.companyName,
          websiteUrl: safeWebsite ?? undefined,
          productName: sub.productName,
          planName: sub.planName,
          billingCycle: sub.billingCycle,
          amountUsd: 0,
          statusLabel: 'Active Trial',
          statusTone: 'cyan',
          trialStartDate: sub.trialStartDate ?? sub.createdAt,
          trialEndDate: sub.trialEndDate ?? sub.validUntil,
          validUntil: sub.validUntil,
          sourceTab: 'subscriptions',
          searchText: [
            sub.userName,
            sub.userEmail,
            sub.companyName,
            sub.websiteUrl,
            sub.productName,
            sub.planName,
            'trial launched active free trial',
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase(),
        });
      }
    }

    for (const payment of airtmPayments) {
      const gw = normalizeGateway(payment.paymentMethod);
      const gwLabel = getGatewayLabel(gw);
      const ts =
        payment.status === 'PENDING_VERIFICATION'
          ? payment.createdAt
          : payment.updatedAt instanceof Date && !Number.isNaN(payment.updatedAt.getTime())
            ? payment.updatedAt
            : payment.createdAt;
      const safeWebsite = sanitizeWebsiteUrl(payment.websiteUrl);
      const statusMeta: { label: string; tone: ActivityItem['statusTone'] } =
        payment.status === 'VERIFIED'
          ? { label: 'Verified', tone: 'emerald' }
          : payment.status === 'PENDING_VERIFICATION'
            ? { label: 'Pending Review', tone: 'amber' }
            : { label: 'Rejected', tone: 'rose' };

      items.push({
        id: `pay-${payment.id}`,
        kind: 'gateway_payment',
        timestamp: ts,
        title: `${gwLabel} payment ${statusMeta.label.toLowerCase()}`,
        summary: `${payment.productName} · ${payment.planName} · ${formatUsd(payment.amountUsd)}`,
        clientName: payment.userName || payment.userEmail,
        clientEmail: payment.userEmail,
        companyName: payment.companyName,
        websiteUrl: safeWebsite ?? undefined,
        productName: payment.productName,
        planName: payment.planName,
        billingCycle: payment.billingCycle,
        amountUsd: Number(payment.amountUsd) || 0,
        statusLabel: `${gwLabel} · ${statusMeta.label}`,
        statusTone: statusMeta.tone,
        gateway: gw,
        transactionId: payment.transactionId,
        senderAccount: payment.senderAccount || payment.clientAirtmEmail,
        adminNotes: payment.adminNotes,
        sourceTab: 'airtm-payments',
        searchText: [
          payment.userName,
          payment.userEmail,
          payment.companyName,
          payment.websiteUrl,
          payment.productName,
          payment.planName,
          payment.transactionId,
          payment.senderAccount,
          payment.clientAirtmEmail,
          gwLabel,
          payment.status,
          'payment gateway transaction',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
      });
    }

    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [subscriptions, airtmPayments]);

  const timeFilteredActivities = useMemo(() => {
    if (timeWindow === 'ALL') return allActivities;
    const days = timeWindow === '7D' ? 7 : timeWindow === '30D' ? 30 : 90;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return allActivities.filter((item) => item.timestamp.getTime() >= cutoff);
  }, [allActivities, timeWindow]);

  const counts = useMemo(() => {
    let approvals = 0;
    let trials = 0;
    let payments = 0;
    let verifiedVolume = 0;
    let pendingPayments = 0;

    for (const item of timeFilteredActivities) {
      if (item.kind === 'subscription_approval') approvals += 1;
      else if (item.kind === 'trial_launch') trials += 1;
      else if (item.kind === 'gateway_payment') {
        payments += 1;
        if (item.statusTone === 'emerald') verifiedVolume += item.amountUsd;
        if (item.statusTone === 'amber') pendingPayments += 1;
      }
    }

    return {
      total: timeFilteredActivities.length,
      approvals,
      trials,
      payments,
      verifiedVolume,
      pendingPayments,
    };
  }, [timeFilteredActivities]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeFilteredActivities.filter((item) => {
      if (categoryFilter !== 'ALL' && item.kind !== categoryFilter) return false;
      if (
        gatewayFilter !== 'ALL' &&
        (item.kind !== 'gateway_payment' || item.gateway !== gatewayFilter)
      ) {
        return false;
      }
      if (q && !item.searchText.includes(q)) return false;
      return true;
    });
  }, [timeFilteredActivities, categoryFilter, gatewayFilter, searchQuery]);

  const visibleActivities = useMemo(
    () => filteredActivities.slice(0, visibleCount),
    [filteredActivities, visibleCount],
  );

  const groupedActivities = useMemo(() => {
    const groups: Array<{ label: string; items: ActivityItem[] }> = [];
    for (const item of visibleActivities) {
      const label = getDayGroupLabel(item.timestamp);
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.label !== label) {
        groups.push({ label, items: [item] });
      } else {
        lastGroup.items.push(item);
      }
    }
    return groups;
  }, [visibleActivities]);

  const resetFilters = () => {
    setCategoryFilter('ALL');
    setGatewayFilter('ALL');
    setTimeWindow('ALL');
    setSearchQuery('');
    setVisibleCount(DEFAULT_VISIBLE_COUNT);
  };

  const handleCopyTxId = async (txId: string) => {
    try {
      await navigator.clipboard.writeText(txId);
      setCopiedTxId(txId);
      window.setTimeout(() => setCopiedTxId((prev) => (prev === txId ? null : prev)), 2000);
    } catch {
      // Ignore clipboard permission errors in restricted iframe contexts
    }
  };

  const hasActiveFilters =
    categoryFilter !== 'ALL' ||
    gatewayFilter !== 'ALL' ||
    timeWindow !== '30D' ||
    searchQuery.trim().length > 0;

  return (
    <div id="client-activity-timeline" className="glass-card rounded-xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Client Activity Timeline
          </h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Chronological stream of subscription approvals, active product trial launches, and AirTM, bKash, or Nagad transactions.
          </p>
        </div>

        {/* Window Summary Metrics (unboxed typographic row) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#94A3B8] shrink-0">
          <span className="text-[#10B981] font-semibold">{counts.approvals} approved</span>
          <span aria-hidden="true">·</span>
          <span className="text-cyan-300 font-semibold">{counts.trials} active trials</span>
          <span aria-hidden="true">·</span>
          <span className="text-white font-semibold">{formatUsd(counts.verifiedVolume)} verified</span>
          {counts.pendingPayments > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#FBBF24] font-semibold">
                {counts.pendingPayments} pending
              </span>
            </>
          )}
        </div>
      </div>

      {/* Interactive Filter Controls */}
      <div className="flex flex-col gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Category Segmented Buttons */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#050C1D]/80 border border-slate-800/80 w-fit">
            {(
              [
                { id: 'ALL', label: `All Activity (${counts.total})` },
                { id: 'subscription_approval', label: `Approvals (${counts.approvals})` },
                { id: 'trial_launch', label: `Trials (${counts.trials})` },
                { id: 'gateway_payment', label: `Payments (${counts.payments})` },
              ] as const
            ).map((tab) => {
              const isActive = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(tab.id);
                    if (tab.id !== 'ALL' && tab.id !== 'gateway_payment') {
                      setGatewayFilter('ALL');
                    }
                    setVisibleCount(DEFAULT_VISIBLE_COUNT);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#10B981]/15 text-[#10B981]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search & Time Window */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-[#050C1D]/80 border border-slate-800/80 w-fit">
              {(['7D', '30D', '90D', 'ALL'] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => {
                    setTimeWindow(win);
                    setVisibleCount(DEFAULT_VISIBLE_COUNT);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    timeWindow === win
                      ? 'bg-slate-800 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {win === 'ALL' ? 'All Time' : win}
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(DEFAULT_VISIBLE_COUNT);
                }}
                placeholder="Search client, product, TrxID..."
                className="w-full pl-8 pr-8 py-1.5 text-xs input-obsidian rounded-lg"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Gateway Sub-Filter when viewing All or Payments */}
        {(categoryFilter === 'ALL' || categoryFilter === 'gateway_payment') && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[#94A3B8] mr-1">Gateway:</span>
              {(
                [
                  { id: 'ALL', label: 'All Gateways' },
                  { id: 'AIRTM', label: 'AirTM' },
                  { id: 'BKASH', label: 'bKash' },
                  { id: 'NAGAD', label: 'Nagad' },
                ] as const
              ).map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => {
                    setGatewayFilter(gw.id);
                    setVisibleCount(DEFAULT_VISIBLE_COUNT);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    gatewayFilter === gw.id
                      ? 'bg-slate-800 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {gw.label}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] text-cyan-300 hover:text-white transition-colors whitespace-nowrap"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Chronological Timeline List */}
      {groupedActivities.length === 0 ? (
        <div className="py-12 px-4 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">
            No client activity matches your current filters.
          </p>
          <p className="text-xs text-[#94A3B8]">
            {allActivities.length === 0
              ? 'Subscription approvals, active trials, and gateway transactions will appear here as clients subscribe.'
              : 'Try expanding the time range or clearing your search term.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center px-3.5 py-1.5 text-xs font-medium btn-secondary-glass rounded-lg"
            >
              Show All Activity
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedActivities.map((group) => (
            <div key={group.label} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
                  {group.label}
                </span>
                <span className="h-px flex-1 bg-slate-800/80" aria-hidden="true" />
                <span className="text-[11px] font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                  {group.items.length} {group.items.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              <div className="relative space-y-1">
                {/* Subtle vertical timeline rail */}
                <div
                  className="absolute left-[13px] top-3 bottom-3 w-px bg-slate-800/90"
                  aria-hidden="true"
                />

                {group.items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  return (
                    <div key={item.id} className="relative pl-10">
                      {/* Rail node */}
                      <div
                        className={`absolute left-0 top-3 w-7 h-7 rounded-full border flex items-center justify-center bg-[#050C1D] ${getNodeBorderClasses(
                          item,
                        )}`}
                        aria-hidden="true"
                      >
                        {renderEventIcon(item)}
                      </div>

                      <div
                        className={`rounded-lg transition-colors ${
                          isExpanded ? 'bg-[#050C1D]/90' : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          aria-expanded={isExpanded}
                          className="w-full text-left py-2.5 px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/70 rounded-lg"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-sm font-medium text-white">
                                {item.title}
                              </span>
                              <span aria-hidden="true" className="text-slate-600 text-xs">
                                ·
                              </span>
                              <span className={`text-xs font-medium ${getToneClasses(item.statusTone)}`}>
                                {item.statusLabel}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#94A3B8]">
                              <span className="text-slate-300">{item.clientName}</span>
                              {item.companyName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.companyName}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[260px]">{item.planName}</span>
                              {item.transactionId && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-slate-300">
                                    {item.transactionId}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                            <div className="text-left sm:text-right">
                              <p className="font-mono tabular-nums text-xs font-semibold text-white">
                                {item.kind === 'trial_launch' ? 'Free Trial' : formatUsd(item.amountUsd)}
                              </p>
                              <p
                                className="font-mono tabular-nums text-[11px] text-[#94A3B8]"
                                title={item.timestamp.toLocaleString()}
                              >
                                {formatRelativeTime(item.timestamp)}
                              </p>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
                            )}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="px-3 pb-3.5 pt-2 border-t border-slate-800/70 space-y-3 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              <div>
                                <p className="text-[11px] text-[#94A3B8]">Client Email</p>
                                <p className="text-slate-200 font-mono break-all mt-0.5">
                                  {item.clientEmail}
                                </p>
                              </div>

                              <div>
                                <p className="text-[11px] text-[#94A3B8]">Recorded At</p>
                                <p className="text-slate-200 font-mono tabular-nums mt-0.5">
                                  {item.timestamp.toLocaleString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>

                              {item.gateway && (
                                <div>
                                  <p className="text-[11px] text-[#94A3B8]">Payment Gateway</p>
                                  <p className="text-slate-200 mt-0.5">
                                    {getGatewayLabel(item.gateway)}
                                    {item.billingCycle ? ` · ${item.billingCycle}` : ''}
                                  </p>
                                </div>
                              )}

                              {item.senderAccount && (
                                <div>
                                  <p className="text-[11px] text-[#94A3B8]">Sender Account</p>
                                  <p className="text-slate-200 font-mono break-all mt-0.5">
                                    {item.senderAccount}
                                  </p>
                                </div>
                              )}

                              {item.validUntil && item.kind === 'subscription_approval' && (
                                <div>
                                  <p className="text-[11px] text-[#94A3B8]">Valid Until</p>
                                  <p className="text-slate-200 font-mono tabular-nums mt-0.5">
                                    {item.validUntil.toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}
                                  </p>
                                </div>
                              )}

                              {item.trialEndDate && item.kind === 'trial_launch' && (
                                <div>
                                  <p className="text-[11px] text-[#94A3B8]">Trial Window End</p>
                                  <p className="text-cyan-300 font-mono tabular-nums mt-0.5">
                                    {item.trialEndDate.toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}
                                    {formatTrialDaysRemaining(item.trialEndDate)
                                      ? ` (${formatTrialDaysRemaining(item.trialEndDate)})`
                                      : ''}
                                  </p>
                                </div>
                              )}

                              {item.websiteUrl && (
                                <div>
                                  <p className="text-[11px] text-[#94A3B8]">Client Website</p>
                                  <a
                                    href={item.websiteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-mono break-all mt-0.5"
                                  >
                                    <span className="truncate max-w-[200px]">
                                      {item.websiteUrl.replace(/^https?:\/\//i, '')}
                                    </span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                </div>
                              )}

                              {item.adminNotes && (
                                <div className="sm:col-span-2">
                                  <p className="text-[11px] text-[#94A3B8]">Verification Note</p>
                                  <p className="text-slate-300 mt-0.5">{item.adminNotes}</p>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                              <div className="flex items-center gap-2">
                                {item.transactionId && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyTxId(item.transactionId!)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-md border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
                                  >
                                    {copiedTxId === item.transactionId ? (
                                      <>
                                        <Check className="w-3 h-3 text-[#10B981]" />
                                        Copied TrxID
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        Copy TrxID
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>

                              {onNavigateTab && (
                                <button
                                  type="button"
                                  onClick={() => onNavigateTab(item.sourceTab)}
                                  className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-[#10B981] hover:text-emerald-300 transition-colors whitespace-nowrap"
                                >
                                  {item.sourceTab === 'subscriptions'
                                    ? 'Open Subscriptions'
                                    : 'Review Payment Ledger'}
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredActivities.length > visibleCount && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + DEFAULT_VISIBLE_COUNT)}
                className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
              >
                Load More Activity ({filteredActivities.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
