import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { MOTION_EASE } from './MotionGraphics';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  CreditCard,
  Database,
  Download,
  FileText,
  Folder,
  Globe,
  Inbox,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  Package,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Users,
  Video,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { AirtmPaymentPanel } from './AirtmPaymentPanel';
import { useAuth } from '../context/AuthContext';
import {
  getProductDemoBlueprint,
  type DemoControlToggle,
  type DemoIconName,
  type DemoSimulatorResult,
  type DemoTableRow,
} from '../data/productDemoBlueprints';
import {
  fetchUserSubscriptions,
  getTrialDaysLeft,
  getTrialEndDate,
  isTrialExpiredNow,
  isTrialSubscriptionRecord,
} from '../services/firestoreService';
import type { SaasProduct, SubscriptionRecord } from '../types/domain';

interface ProductDemoModalProps {
  product: SaasProduct | null;
  onClose: () => void;
  onSubscribe?: (product: SaasProduct) => void;
}

const ICON_MAP: Record<DemoIconName, LucideIcon> = {
  activity: Activity,
  barChart: BarChart3,
  bot: Bot,
  briefcase: Briefcase,
  calendar: Calendar,
  checkSquare: CheckSquare,
  creditCard: CreditCard,
  database: Database,
  fileText: FileText,
  folder: Folder,
  globe: Globe,
  inbox: Inbox,
  layers: Layers,
  lock: Lock,
  mail: Mail,
  message: MessageSquare,
  package: Package,
  phone: Phone,
  search: Search,
  shield: Shield,
  sparkles: Sparkles,
  users: Users,
  video: Video,
  zap: Zap,
};

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function getStatusBadgeClasses(status: string, statuses: string[]): string {
  const index = statuses.indexOf(status);
  if (index === 0) {
    return 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30';
  }
  if (index === 1) {
    return 'text-[#FBBF24] bg-[#FBBF24]/10 border-[#FBBF24]/30';
  }
  return 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30';
}

export function ProductDemoModal({
  product,
  onClose,
  onSubscribe,
}: ProductDemoModalProps) {
  const navigate = useNavigate();
  const { profile } = useAuth();

  const blueprint = useMemo(
    () => (product ? getProductDemoBlueprint(product) : null),
    [product],
  );

  const [activeTabId, setActiveTabId] = useState<string>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [rows, setRows] = useState<DemoTableRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newPrimary, setNewPrimary] = useState('');
  const [newSecondary, setNewSecondary] = useState('');
  const [newMetric, setNewMetric] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [quickAddError, setQuickAddError] = useState<string | null>(null);

  const [simulatorInput, setSimulatorInput] = useState('');
  const [simulatorResult, setSimulatorResult] = useState<DemoSimulatorResult | null>(null);

  const [toggles, setToggles] = useState<DemoControlToggle[]>([]);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [productSubs, setProductSubs] = useState<SubscriptionRecord[]>([]);
  const [showExpiredUpgrade, setShowExpiredUpgrade] = useState(false);

  useEffect(() => {
    if (!product || !profile) {
      setProductSubs([]);
      setShowExpiredUpgrade(false);
      return;
    }
    let cancelled = false;
    fetchUserSubscriptions(profile.uid)
      .then((subs) => {
        if (!cancelled) {
          setProductSubs(subs.filter((s) => s.productId === product.id));
        }
      })
      .catch(() => {
        if (!cancelled) setProductSubs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [product, profile]);

  useEffect(() => {
    if (!product || !blueprint) return;
    setActiveTabId(blueprint.navTabs[0].id);
    setMobileNavOpen(false);
    setRows(blueprint.initialRows);
    setSearchQuery('');
    setStatusFilter('ALL');
    setSelectedRowId(blueprint.initialRows[0]?.id ?? null);
    setQuickAddOpen(false);
    setNewPrimary('');
    setNewSecondary('');
    setNewMetric(blueprint.quickAdd.metricDefault);
    setNewStatus(blueprint.quickAdd.defaultStatus);
    setQuickAddError(null);
    setSimulatorInput(blueprint.simulator.defaultInput);
    setSimulatorResult(blueprint.simulator.run(blueprint.simulator.defaultInput));
    setToggles(blueprint.automationsTab.toggles);
    setActionToast(null);
  }, [product, blueprint]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  useEffect(() => {
    if (!actionToast) return;
    const timer = window.setTimeout(() => setActionToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [actionToast]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesStatus = statusFilter === 'ALL' || row.status === statusFilter;
      const matchesQuery =
        !q ||
        row.primary.toLowerCase().includes(q) ||
        row.secondary.toLowerCase().includes(q) ||
        row.metric.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [rows, searchQuery, statusFilter]);

  if (!product || !blueprint) return null;

  const activePaidSub = productSubs.find((s) => s.status === 'ACTIVE') ?? null;
  const activeTrialSub =
    productSubs.find((s) => isTrialSubscriptionRecord(s) && !isTrialExpiredNow(s)) ?? null;
  const expiredSub =
    productSubs.find(
      (s) => s.status === 'EXPIRED' || (isTrialSubscriptionRecord(s) && isTrialExpiredNow(s)),
    ) ?? null;
  const isLockedExpired = Boolean(profile && !activePaidSub && !activeTrialSub && expiredSub);
  const trialDaysLeft = activeTrialSub ? getTrialDaysLeft(activeTrialSub) : null;

  const activeTab =
    blueprint.navTabs.find((tab) => tab.id === activeTabId) ?? blueprint.navTabs[0];
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null;

  const handleStartTrial = () => {
    onClose();
    navigate(`/pricing?product=${product.id}#product-plans`);
  };

  const handleRowAction = (rowId: string) => {
    let updatedTitle = '';
    let updatedStatus = '';
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        updatedTitle = row.primary;
        updatedStatus = row.nextStatus;
        const currentIndex = blueprint.statuses.indexOf(row.nextStatus);
        const upcomingNext =
          currentIndex >= 0
            ? blueprint.statuses[(currentIndex + 1) % blueprint.statuses.length]
            : blueprint.statuses[0];
        return {
          ...row,
          status: row.nextStatus,
          nextStatus: upcomingNext,
        };
      }),
    );
    setSelectedRowId(rowId);
    if (updatedTitle) {
      setActionToast(`Updated "${updatedTitle}" to ${updatedStatus}.`);
    }
  };

  const handleAddSampleRow = (event: FormEvent) => {
    event.preventDefault();
    const trimmedPrimary = newPrimary.trim();
    const trimmedSecondary = newSecondary.trim();
    if (!trimmedPrimary) {
      setQuickAddError(`Please enter ${blueprint.quickAdd.primaryLabel.toLowerCase()}.`);
      return;
    }

    const chosenStatus = newStatus || blueprint.quickAdd.defaultStatus;
    const statusIdx = blueprint.statuses.indexOf(chosenStatus);
    const nextStatus =
      statusIdx >= 0
        ? blueprint.statuses[(statusIdx + 1) % blueprint.statuses.length]
        : blueprint.statuses[0];

    const created: DemoTableRow = {
      id: `${product.id}-custom-${Date.now()}`,
      primary: trimmedPrimary,
      secondary: trimmedSecondary || blueprint.quickAdd.secondaryPlaceholder,
      metric: newMetric.trim() || blueprint.quickAdd.metricDefault,
      status: chosenStatus,
      detailSummary: `Interactive demo record created in ${product.name} workspace. Status set to ${chosenStatus}; click "${blueprint.initialRows[0]?.actionLabel ?? 'Advance'}" to test live state transitions.`,
      actionLabel: blueprint.initialRows[0]?.actionLabel ?? 'Advance',
      nextStatus,
    };

    setRows((prev) => [created, ...prev]);
    setSelectedRowId(created.id);
    setStatusFilter('ALL');
    setSearchQuery('');
    setQuickAddOpen(false);
    setNewPrimary('');
    setNewSecondary('');
    setNewMetric(blueprint.quickAdd.metricDefault);
    setNewStatus(blueprint.quickAdd.defaultStatus);
    setQuickAddError(null);
    setActionToast(`Added "${created.primary}" to ${product.name} workspace.`);
  };

  const handleExportCsv = () => {
    const header = blueprint.columns.map(escapeCsvCell).join(',');
    const body = filteredRows
      .map((r) =>
        [r.primary, r.secondary, r.metric, r.status].map(escapeCsvCell).join(','),
      )
      .join('\n');
    const csv = `${header}\n${body}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${product.id}-demo-export.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setActionToast(`Exported ${filteredRows.length} workspace rows to CSV.`);
  };

  const handleRunSimulator = (inputOverride?: string) => {
    const nextText = (inputOverride ?? simulatorInput).trim();
    const effective = nextText || blueprint.simulator.defaultInput;
    setSimulatorInput(effective);
    setSimulatorResult(blueprint.simulator.run(effective));
  };

  const handleToggleAutomation = (toggleId: string) => {
    setToggles((prev) =>
      prev.map((item) => (item.id === toggleId ? { ...item, enabled: !item.enabled } : item)),
    );
  };

  const statusCounts = blueprint.statuses.map((st) => ({
    status: st,
    count: rows.filter((r) => r.status === st).length,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: MOTION_EASE }}
      className="fixed inset-0 z-50 bg-[#060B19] text-slate-100 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interactive-demo-title"
    >
      {/* Top Bar */}
      <header className="h-16 px-4 sm:px-6 border-b border-slate-800/90 bg-[#091229]/95 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label="Toggle workspace navigation"
            className="md:hidden p-2 rounded-lg border border-slate-800 bg-[#060B19] text-slate-300 hover:text-white shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Close Demo / Back to GrowBizAI</span>
          </button>

          <div className="hidden sm:block h-6 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <div className="hidden sm:block min-w-0">
            <h2
              id="interactive-demo-title"
              className="font-display text-sm sm:text-base font-semibold text-white truncate"
            >
              {product.name}
            </h2>
            <p className="text-xs text-[#94A3B8] truncate hidden lg:block">
              {blueprint.workspaceLabel} · {product.category}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isLockedExpired && trialDaysLeft !== null && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {trialDaysLeft} {trialDaysLeft === 1 ? 'day' : 'days'} left in trial
            </span>
          )}
          <button
            type="button"
            onClick={
              isLockedExpired
                ? () => setShowExpiredUpgrade(true)
                : handleStartTrial
            }
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
          >
            <span>
              {isLockedExpired
                ? 'Upgrade Plan via AirTM'
                : activeTrialSub || expiredSub
                  ? 'Upgrade Plan via AirTM'
                  : 'Start 14-Day Free Trial'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </header>

      {/* Main Workspace Container or Expired Trial Lock Screen */}
      {isLockedExpired && expiredSub ? (
        <div className="flex-1 overflow-y-auto px-6 py-12 flex items-center justify-center">
          <div className="w-full max-w-3xl rounded-2xl bg-[#091229] border border-rose-500/45 p-6 sm:p-8 shadow-[0_0_40px_-14px_rgba(244,63,94,0.35)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-rose-400" />
                </div>
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Expired — Upgrade Plan via AirTM
                  </h2>
                  <p className="text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Your 14-day free trial for{' '}
                    <strong className="text-white">{product.name}</strong> ({expiredSub.planName})
                    expired on{' '}
                    <span className="font-mono text-rose-300">
                      {getTrialEndDate(expiredSub).toLocaleDateString('en-US', {
                        dateStyle: 'medium',
                      })}
                    </span>
                    . Access is locked until you pay via AirTM and submit your Transaction ID.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowExpiredUpgrade(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold btn-gold-glow rounded-xl whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-4 h-4" />
                Pay &amp; Submit AirTM Transaction ID
              </button>
            </div>

            {showExpiredUpgrade && profile && (
              <div className="pt-4 border-t border-slate-800/80">
                <AirtmPaymentPanel
                  productId={expiredSub.productId}
                  productName={expiredSub.productName || product.name}
                  appUrl={expiredSub.appUrl || product.appUrl}
                  planId={expiredSub.planId}
                  planName={expiredSub.planName}
                  billingCycle={expiredSub.billingCycle}
                  unitMonthlyPrice={expiredSub.amountUsd || product.startingPrice}
                  trialDays={0}
                  companyName={expiredSub.companyName}
                  forcePaidOnly
                  showCompanyField
                  compact
                  onSubmitted={() => {
                    void fetchUserSubscriptions(profile.uid).then((subs) =>
                      setProductSubs(subs.filter((s) => s.productId === product.id)),
                    );
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Mobile Sidebar Backdrop */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 top-16 z-30 bg-black/60 md:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        {/* Sidebar Navigation */}
        <aside
          className={`${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          } fixed md:static top-16 bottom-0 left-0 z-40 w-64 shrink-0 border-r border-slate-800/90 bg-[#080F23] flex flex-col transition-transform duration-200`}
        >
          <div className="p-4 border-b border-slate-800/80">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#10B981]">
              Interactive Sandbox
            </p>
            <p className="font-display text-sm font-semibold text-white mt-1 truncate">
              {product.name}
            </p>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">{blueprint.accountLabel}</p>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Demo workspace sections">
            {blueprint.navTabs.map((tab) => {
              const Icon = ICON_MAP[tab.icon] ?? Layers;
              const isActive = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTabId(tab.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-xs font-medium transition-colors border ${
                    isActive
                      ? 'bg-[#10B981]/12 text-white border-[#10B981]/35'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03] border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#10B981]' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-800/80 bg-[#060B19]/70 space-y-3">
            <div>
              <p className="text-[11px] text-[#94A3B8]">Starting Plan</p>
              <p className="font-mono tabular-nums text-base font-bold text-[#FBBF24] mt-0.5">
                ${product.startingPrice}/mo USD
              </p>
              <p className="text-[11px] text-[#10B981] mt-0.5">14-Day Free Trial Included</p>
            </div>
            <button
              type="button"
              onClick={handleStartTrial}
              className="w-full py-2 px-3 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
            >
              View Plans &amp; Subscribe
            </button>
            {onSubscribe && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSubscribe(product);
                }}
                className="w-full py-2 px-3 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                Quick Subscribe Checkout
              </button>
            )}
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          {/* Workspace Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#10B981]">
                {product.name} · {blueprint.workspaceLabel}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                {activeTab.label}
              </h1>
              <p className="text-sm text-[#94A3B8] mt-1">{activeTab.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTabId('overview');
                  setQuickAddOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {blueprint.quickAdd.buttonLabel}
              </button>
            </div>
          </div>

          {actionToast && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/35 text-xs text-[#10B981]"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {actionToast}
              </span>
              <button
                type="button"
                onClick={() => setActionToast(null)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {blueprint.kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-800/90 bg-[#091229]/85 p-4"
              >
                <p className="text-xs text-[#94A3B8]">{kpi.label}</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
                  {kpi.value}
                </p>
                <p
                  className={`font-mono tabular-nums text-xs mt-1 ${
                    kpi.tone === 'emerald'
                      ? 'text-[#10B981]'
                      : kpi.tone === 'amber'
                        ? 'text-[#FBBF24]'
                        : 'text-slate-400'
                  }`}
                >
                  {kpi.delta}
                </p>
              </div>
            ))}
          </div>

          {/* Tab 1: Overview Table & Interactive Records */}
          {activeTab.id === 'overview' && (
            <div className="space-y-5">
              {quickAddOpen && (
                <form
                  onSubmit={handleAddSampleRow}
                  className="rounded-xl border border-[#10B981]/35 bg-[#091229]/95 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        {blueprint.quickAdd.buttonLabel}
                      </h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        Add a live sample entry to test filtering, inspection, and workflow status transitions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickAddOpen(false)}
                      aria-label="Cancel adding sample entry"
                      className="p-1.5 text-slate-400 hover:text-white rounded-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        {blueprint.quickAdd.primaryLabel}
                      </label>
                      <input
                        type="text"
                        value={newPrimary}
                        onChange={(e) => {
                          setNewPrimary(e.target.value);
                          setQuickAddError(null);
                        }}
                        placeholder={blueprint.quickAdd.primaryPlaceholder}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#060B19] border border-slate-700 text-white focus:outline-none focus:border-[#10B981]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        {blueprint.quickAdd.secondaryLabel}
                      </label>
                      <input
                        type="text"
                        value={newSecondary}
                        onChange={(e) => setNewSecondary(e.target.value)}
                        placeholder={blueprint.quickAdd.secondaryPlaceholder}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#060B19] border border-slate-700 text-white focus:outline-none focus:border-[#10B981]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        {blueprint.quickAdd.metricLabel}
                      </label>
                      <input
                        type="text"
                        value={newMetric}
                        onChange={(e) => setNewMetric(e.target.value)}
                        placeholder={blueprint.quickAdd.metricDefault}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#060B19] border border-slate-700 text-white font-mono focus:outline-none focus:border-[#10B981]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Initial Status</label>
                      <select
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#060B19] border border-slate-700 text-white focus:outline-none focus:border-[#10B981]"
                      >
                        {blueprint.statuses.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {quickAddError && (
                    <p className="text-xs text-rose-400">{quickAddError}</p>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickAddOpen(false)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
                    >
                      Add to Workspace
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Status Filter Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Filter ${blueprint.tableTitle.toLowerCase()}...`}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-[#091229] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#10B981]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      statusFilter === 'ALL'
                        ? 'bg-[#10B981]/15 border-[#10B981]/50 text-white'
                        : 'bg-[#091229] border-slate-800 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    All <span className="font-mono tabular-nums ml-1 text-slate-400">{rows.length}</span>
                  </button>
                  {statusCounts.map(({ status, count }) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                        statusFilter === status
                          ? 'bg-[#10B981]/15 border-[#10B981]/50 text-white'
                          : 'bg-[#091229] border-slate-800 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {status}{' '}
                      <span className="font-mono tabular-nums ml-1 text-slate-400">{count}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive Data Table */}
              <div className="rounded-xl border border-slate-800/90 bg-[#091229]/85 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
                  <h2 className="font-display text-sm font-semibold text-white">
                    {blueprint.tableTitle}
                  </h2>
                  <span className="font-mono tabular-nums text-xs text-[#94A3B8]">
                    Showing {filteredRows.length} of {rows.length}
                  </span>
                </div>

                {filteredRows.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm text-[#94A3B8]">
                      No matching records in {blueprint.tableTitle.toLowerCase()}.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('ALL');
                      }}
                      className="px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-[#94A3B8] bg-[#060B19]/60">
                          <th className="py-3 px-5 font-medium">{blueprint.columns[0]}</th>
                          <th className="py-3 px-5 font-medium">{blueprint.columns[1]}</th>
                          <th className="py-3 px-5 font-medium">{blueprint.columns[2]}</th>
                          <th className="py-3 px-5 font-medium">{blueprint.columns[3]}</th>
                          <th className="py-3 px-5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-xs sm:text-sm">
                        {filteredRows.map((row) => {
                          const isSelected = row.id === selectedRowId;
                          return (
                            <tr
                              key={row.id}
                              onClick={() => setSelectedRowId(row.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#10B981]/10'
                                  : 'hover:bg-white/[0.02]'
                              }`}
                            >
                              <td className="py-3.5 px-5 font-medium text-white">
                                {row.primary}
                              </td>
                              <td className="py-3.5 px-5 text-slate-300">{row.secondary}</td>
                              <td className="py-3.5 px-5 font-mono tabular-nums text-slate-200">
                                {row.metric}
                              </td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${getStatusBadgeClasses(
                                    row.status,
                                    blueprint.statuses,
                                  )}`}
                                >
                                  {row.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRowAction(row.id);
                                  }}
                                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#060B19] hover:border-[#10B981] text-slate-200 hover:text-white transition-colors whitespace-nowrap"
                                >
                                  {row.actionLabel}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Selected Record Detail Inspector */}
              {selectedRow && (
                <div className="rounded-xl border border-slate-800/90 bg-[#091229]/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-medium uppercase tracking-wider text-[#10B981]">
                        Selected Record Details
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="font-mono tabular-nums text-xs text-[#FBBF24]">
                        {selectedRow.metric}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {selectedRow.primary} — {selectedRow.secondary}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed max-w-3xl">
                      {selectedRow.detailSummary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRowAction(selectedRow.id)}
                      className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                    >
                      {selectedRow.actionLabel} ({selectedRow.nextStatus})
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Interactive Simulator / Tool */}
          {activeTab.id === 'simulator' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-xl border border-slate-800/90 bg-[#091229]/85 p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {blueprint.simulator.title}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    {blueprint.simulator.description}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                    Sample Presets
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {blueprint.simulator.presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleRunSimulator(preset)}
                        className={`px-3 py-1.5 text-xs rounded-lg border text-left transition-colors ${
                          simulatorInput === preset
                            ? 'bg-[#10B981]/15 border-[#10B981]/50 text-white'
                            : 'bg-[#060B19] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="demo-simulator-input"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    {blueprint.simulator.inputLabel}
                  </label>
                  <textarea
                    id="demo-simulator-input"
                    rows={4}
                    value={simulatorInput}
                    onChange={(e) => setSimulatorInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-lg bg-[#060B19] border border-slate-700 text-white focus:outline-none focus:border-[#10B981] resize-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRunSimulator()}
                  className="w-full py-2.5 px-4 text-xs sm:text-sm font-semibold btn-primary-glow rounded-lg"
                >
                  {blueprint.simulator.actionLabel}
                </button>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-[#091229]/85 p-5 sm:p-6 space-y-5">
                {simulatorResult && (
                  <>
                    <div className="border-b border-slate-800/80 pb-4">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#10B981]">
                        Live Simulation Output
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white mt-1">
                        {simulatorResult.headline}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
                        {simulatorResult.summary}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {simulatorResult.metrics.map((m) => (
                        <div
                          key={m.label}
                          className="rounded-lg border border-slate-800 bg-[#060B19]/90 p-3.5"
                        >
                          <p className="text-[11px] text-[#94A3B8]">{m.label}</p>
                          <p className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#FBBF24] mt-1">
                            {m.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div>
                      <p className="text-xs font-medium text-slate-300 mb-2.5">
                        Generated Actions &amp; Highlights
                      </p>
                      <ul className="space-y-2.5">
                        {simulatorResult.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 rounded-lg border border-slate-800/80 bg-[#060B19]/60 px-3.5 py-2.5"
                          >
                            <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Operational Analytics Breakdown */}
          {activeTab.id === 'analytics' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-[#091229]/85 p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {blueprint.analyticsTab.title}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {blueprint.analyticsTab.subtitle}
                  </p>
                </div>

                <div className="space-y-4">
                  {blueprint.analyticsTab.breakdowns.map((item) => (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="text-slate-200 font-medium">{item.label}</span>
                        <span className="font-mono tabular-nums text-[#FBBF24]">
                          {item.value} ({item.percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#10B981]"
                          style={{ width: `${Math.min(100, Math.max(4, item.percent))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-800/90 bg-[#091229]/85 p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Live Workspace Status Mix
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Reflects live additions and status changes made in the Overview table.
                  </p>
                </div>

                <div className="space-y-3">
                  {statusCounts.map(({ status, count }) => {
                    const pct = rows.length > 0 ? Math.round((count / rows.length) * 100) : 0;
                    return (
                      <div
                        key={status}
                        className="rounded-lg border border-slate-800 bg-[#060B19]/75 p-3.5 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-xs font-medium text-white">{status}</p>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5">
                            Active queue segment
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono tabular-nums text-base font-bold text-white">
                            {count}
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-[#10B981]">
                            {pct}%
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Automation Rules & Switches */}
          {activeTab.id === 'automations' && (
            <div className="rounded-xl border border-slate-800/90 bg-[#091229]/85 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {blueprint.automationsTab.title}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {blueprint.automationsTab.subtitle}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#10B981]">
                  {toggles.filter((t) => t.enabled).length} of {toggles.length} active
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {toggles.map((toggle) => (
                  <div
                    key={toggle.id}
                    className="rounded-xl border border-slate-800 bg-[#060B19]/80 p-4 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{toggle.title}</h3>
                        <span
                          className={`text-[11px] font-medium ${
                            toggle.enabled ? 'text-[#10B981]' : 'text-slate-400'
                          }`}
                        >
                          {toggle.enabled ? 'Enabled' : 'Paused'}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        {toggle.description}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-[#FBBF24] pt-1">
                        {toggle.meta}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={toggle.enabled}
                      aria-label={`Toggle ${toggle.title}`}
                      onClick={() => handleToggleAutomation(toggle.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                        toggle.enabled
                          ? 'bg-[#10B981] border-[#10B981]'
                          : 'bg-slate-800 border-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          toggle.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
      )}
    </motion.div>
  );
}
