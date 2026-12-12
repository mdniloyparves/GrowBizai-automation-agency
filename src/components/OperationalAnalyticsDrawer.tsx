import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';

type IntervalPreset = 'TODAY' | '7D' | '30D' | '1Y';
type ActiveRangeMode = IntervalPreset | 'CUSTOM';
type SystemScope = 'ALL' | 'AGENTS' | 'WHATSAPP' | 'SAAS';

interface OperationalAnalyticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onBookConsultation: () => void;
  onExploreProducts: () => void;
}

interface TrendPoint {
  label: string;
  leadsHandled: number;
  automatedPct: number;
  conversionPct: number;
  medianSeconds: number;
}

interface PipelineRow {
  id: string;
  scope: Exclude<SystemScope, 'ALL'>;
  channel: string;
  mechanism: string;
  monthlyVolume: number;
  medianReply: string;
  automationShare: number;
  conversionLift: string;
  statusLabel: string;
}

const SCOPE_OPTIONS: Array<{ id: SystemScope; label: string }> = [
  { id: 'ALL', label: 'All Systems' },
  { id: 'AGENTS', label: 'AI Sales Agents' },
  { id: 'WHATSAPP', label: 'WhatsApp Pipelines' },
  { id: 'SAAS', label: 'SaaS Operations' },
];

const INTERVAL_OPTIONS: Array<{
  id: IntervalPreset;
  label: string;
  days: number;
}> = [
  { id: 'TODAY', label: 'Today', days: 1 },
  { id: '7D', label: '7D', days: 7 },
  { id: '30D', label: '30D', days: 30 },
  { id: '1Y', label: '1Y', days: 365 },
];

const PIPELINE_ROWS: PipelineRow[] = [
  {
    id: 'wa-inbound',
    scope: 'WHATSAPP',
    channel: 'WhatsApp Business Qualification',
    mechanism: 'Meta Lead Ads → AI triage → Calendar booking',
    monthlyVolume: 1840,
    medianReply: '9.2s',
    automationShare: 86,
    conversionLift: '+142%',
    statusLabel: 'Active SLA',
  },
  {
    id: 'web-agent',
    scope: 'AGENTS',
    channel: '24/7 Website AI Sales Agent',
    mechanism: 'Pricing grounding + voice/text lead capture',
    monthlyVolume: 1420,
    medianReply: '11.4s',
    automationShare: 82,
    conversionLift: '+118%',
    statusLabel: 'Active SLA',
  },
  {
    id: 'crm-sync',
    scope: 'WHATSAPP',
    channel: 'CRM & Follow-Up Orchestration',
    mechanism: 'Bi-directional HubSpot / Pipedrive / Firestore sync',
    monthlyVolume: 2150,
    medianReply: '14.1s',
    automationShare: 89,
    conversionLift: '+74%',
    statusLabel: 'Active SLA',
  },
  {
    id: 'saas-triage',
    scope: 'SAAS',
    channel: 'Vertical SaaS Intake & Billing',
    mechanism: 'MediCore HMS & FlowSync automated onboarding',
    monthlyVolume: 960,
    medianReply: '12.8s',
    automationShare: 78,
    conversionLift: '+91%',
    statusLabel: 'Active SLA',
  },
  {
    id: 'backoffice-ocr',
    scope: 'SAAS',
    channel: 'Invoice & Document Extraction',
    mechanism: 'Server-side webhook parsing → ERP ledger',
    monthlyVolume: 1180,
    medianReply: '4.6s',
    automationShare: 84,
    conversionLift: '110 hrs/mo saved',
    statusLabel: 'Active SLA',
  },
];

const TREND_SERIES: Record<IntervalPreset, TrendPoint[]> = {
  TODAY: [
    { label: '00:00', leadsHandled: 12, automatedPct: 79, conversionPct: 24.2, medianSeconds: 11.8 },
    { label: '04:00', leadsHandled: 18, automatedPct: 81, conversionPct: 25.5, medianSeconds: 11.1 },
    { label: '08:00', leadsHandled: 44, automatedPct: 83, conversionPct: 27.9, medianSeconds: 10.6 },
    { label: '12:00', leadsHandled: 62, automatedPct: 84, conversionPct: 29.4, medianSeconds: 10.1 },
    { label: '16:00', leadsHandled: 54, automatedPct: 83, conversionPct: 28.8, medianSeconds: 10.4 },
    { label: 'Now', leadsHandled: 39, automatedPct: 85, conversionPct: 30.1, medianSeconds: 9.8 },
  ],
  '7D': [
    { label: 'Day 1', leadsHandled: 128, automatedPct: 77, conversionPct: 24.8, medianSeconds: 12.9 },
    { label: 'Day 2', leadsHandled: 142, automatedPct: 79, conversionPct: 25.7, medianSeconds: 12.4 },
    { label: 'Day 3', leadsHandled: 156, automatedPct: 80, conversionPct: 26.6, medianSeconds: 12.1 },
    { label: 'Day 4', leadsHandled: 164, automatedPct: 81, conversionPct: 27.4, medianSeconds: 11.7 },
    { label: 'Day 5', leadsHandled: 171, automatedPct: 82, conversionPct: 28.1, medianSeconds: 11.4 },
    { label: 'Day 6', leadsHandled: 149, automatedPct: 82, conversionPct: 28.4, medianSeconds: 11.2 },
    { label: 'Day 7', leadsHandled: 178, automatedPct: 84, conversionPct: 29.3, medianSeconds: 10.7 },
  ],
  '30D': [
    { label: 'Wk 1', leadsHandled: 310, automatedPct: 74, conversionPct: 21.4, medianSeconds: 14.8 },
    { label: 'Wk 2', leadsHandled: 358, automatedPct: 78, conversionPct: 24.1, medianSeconds: 13.1 },
    { label: 'Wk 3', leadsHandled: 405, automatedPct: 80, conversionPct: 26.8, medianSeconds: 12.0 },
    { label: 'Wk 4', leadsHandled: 462, automatedPct: 82, conversionPct: 28.6, medianSeconds: 11.4 },
  ],
  '1Y': [
    { label: 'Q1', leadsHandled: 3420, automatedPct: 72, conversionPct: 19.2, medianSeconds: 15.2 },
    { label: 'Q2', leadsHandled: 4380, automatedPct: 77, conversionPct: 23.8, medianSeconds: 13.4 },
    { label: 'Q3', leadsHandled: 5290, automatedPct: 80, conversionPct: 26.9, medianSeconds: 12.1 },
    { label: 'Q4', leadsHandled: 6410, automatedPct: 83, conversionPct: 29.4, medianSeconds: 10.9 },
  ],
};

function toLocalDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(ymd: string): Date | null {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function addLocalDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

function getPresetDateRange(preset: IntervalPreset, anchor: Date): { start: string; end: string } {
  const end = toLocalDateStr(anchor);
  if (preset === 'TODAY') return { start: end, end };
  if (preset === '7D') return { start: toLocalDateStr(addLocalDays(anchor, -6)), end };
  if (preset === '30D') return { start: toLocalDateStr(addLocalDays(anchor, -29)), end };
  return { start: toLocalDateStr(addLocalDays(anchor, -364)), end };
}

function formatShortDisplayDate(ymd: string): string {
  const parsed = parseLocalDate(ymd);
  if (!parsed) return ymd;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatLiveTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function OperationalAnalyticsDrawer({
  isOpen,
  onClose,
  onBookConsultation,
  onExploreProducts,
}: OperationalAnalyticsDrawerProps) {
  const todayAnchor = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => toLocalDateStr(todayAnchor), [todayAnchor]);
  const initialRange = useMemo(() => getPresetDateRange('30D', todayAnchor), [todayAnchor]);

  const [expanded, setExpanded] = useState(false);
  const [rangeMode, setRangeMode] = useState<ActiveRangeMode>('30D');
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [scope, setScope] = useState<SystemScope>('ALL');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Real-time stream state
  const [isLive, setIsLive] = useState(true);
  const [liveTick, setLiveTick] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());

  // Interactive ROI & workload calculator
  const [monthlyLeads, setMonthlyLeads] = useState(450);
  const [manualReplyMins, setManualReplyMins] = useState(45);
  const [avgDealUsd, setAvgDealUsd] = useState(480);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isLive) return;
    const intervalId = window.setInterval(() => {
      setLiveTick((prev) => prev + 1);
      setLastUpdatedAt(new Date());
    }, 4000);
    return () => window.clearInterval(intervalId);
  }, [isOpen, isLive]);

  const handleSelectInterval = (preset: IntervalPreset) => {
    const { start, end } = getPresetDateRange(preset, new Date());
    setRangeMode(preset);
    setStartDate(start);
    setEndDate(end);
    setHoveredIdx(null);
    setLastUpdatedAt(new Date());
  };

  const handleStartDateChange = (nextStart: string) => {
    if (!nextStart) return;
    const clampedStart = nextStart > todayStr ? todayStr : nextStart;
    setStartDate(clampedStart);
    if (clampedStart > endDate) {
      setEndDate(clampedStart);
    }
    setRangeMode('CUSTOM');
    setHoveredIdx(null);
  };

  const handleEndDateChange = (nextEnd: string) => {
    if (!nextEnd) return;
    const clampedEnd = nextEnd > todayStr ? todayStr : nextEnd;
    setEndDate(clampedEnd);
    if (clampedEnd < startDate) {
      setStartDate(clampedEnd);
    }
    setRangeMode('CUSTOM');
    setHoveredIdx(null);
  };

  const handleManualRefresh = () => {
    setLiveTick((prev) => prev + 1);
    setLastUpdatedAt(new Date());
  };

  const selectedDaysCount = useMemo(() => {
    const startParsed = parseLocalDate(startDate);
    const endParsed = parseLocalDate(endDate);
    if (!startParsed || !endParsed) return 30;
    const diffMs = Math.max(0, endParsed.getTime() - startParsed.getTime());
    return Math.max(1, Math.round(diffMs / 86_400_000) + 1);
  }, [startDate, endDate]);

  const filteredRows = useMemo(() => {
    if (scope === 'ALL') return PIPELINE_ROWS;
    return PIPELINE_ROWS.filter((row) => row.scope === scope);
  }, [scope]);

  const scopeFactor = useMemo(() => {
    if (scope === 'AGENTS') return 0.86;
    if (scope === 'WHATSAPP') return 1.08;
    if (scope === 'SAAS') return 0.94;
    return 1;
  }, [scope]);

  const liveDeltaInteractions = useMemo(() => {
    if (endDate < todayStr) return 0;
    return (liveTick % 12) * 2;
  }, [endDate, todayStr, liveTick]);

  const chartPoints = useMemo(() => {
    let base: TrendPoint[];

    if (rangeMode !== 'CUSTOM') {
      base = TREND_SERIES[rangeMode];
    } else if (selectedDaysCount === 1) {
      base = TREND_SERIES.TODAY;
    } else if (selectedDaysCount <= 14) {
      const startParsed = parseLocalDate(startDate) ?? todayAnchor;
      const pointCount = Math.min(7, selectedDaysCount);
      const step = Math.max(1, Math.floor((selectedDaysCount - 1) / Math.max(1, pointCount - 1)));
      base = Array.from({ length: pointCount }, (_, idx) => {
        const d = addLocalDays(startParsed, Math.min(selectedDaysCount - 1, idx * step));
        const template = TREND_SERIES['7D'][idx % TREND_SERIES['7D'].length];
        return {
          ...template,
          label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        };
      });
    } else if (selectedDaysCount <= 90) {
      const buckets = 4;
      const scale = selectedDaysCount / 30;
      base = TREND_SERIES['30D'].map((pt, idx) => ({
        ...pt,
        label: `Period ${idx + 1}`,
        leadsHandled: Math.max(10, Math.round((pt.leadsHandled * scale) / (buckets / 4))),
      }));
    } else {
      const scale = selectedDaysCount / 365;
      base = TREND_SERIES['1Y'].map((pt) => ({
        ...pt,
        leadsHandled: Math.max(40, Math.round(pt.leadsHandled * scale)),
      }));
    }

    return base.map((pt, idx) => {
      const isLast = idx === base.length - 1;
      const liveConvOffset = isLast && endDate === todayStr ? ((liveTick % 5) - 2) * 0.1 : 0;
      const liveLatencyOffset = isLast && endDate === todayStr ? ((liveTick % 3) - 1) * 0.1 : 0;
      return {
        ...pt,
        leadsHandled: Math.max(
          1,
          Math.round(pt.leadsHandled * scopeFactor) + (isLast ? liveDeltaInteractions : 0),
        ),
        conversionPct: Number(
          Math.max(
            15,
            Math.min(34.5, pt.conversionPct * (scope === 'WHATSAPP' ? 1.06 : 1) + liveConvOffset),
          ).toFixed(1),
        ),
        medianSeconds: Number(Math.max(4.5, pt.medianSeconds + liveLatencyOffset).toFixed(1)),
      };
    });
  }, [
    rangeMode,
    selectedDaysCount,
    startDate,
    endDate,
    todayStr,
    todayAnchor,
    scope,
    scopeFactor,
    liveTick,
    liveDeltaInteractions,
  ]);

  const intervalVolumeFactor = selectedDaysCount / 30;

  const rangeBadgeLabel = useMemo(() => {
    if (rangeMode === 'TODAY') return 'Today';
    if (rangeMode === '7D') return '7D';
    if (rangeMode === '30D') return '30D';
    if (rangeMode === '1Y') return '1Y';
    return `${selectedDaysCount}d Custom`;
  }, [rangeMode, selectedDaysCount]);

  const summaryKpis = useMemo(() => {
    const avgAuto =
      filteredRows.reduce((acc, r) => acc + r.automationShare, 0) /
      Math.max(1, filteredRows.length);
    const totalVolume =
      Math.round(
        filteredRows.reduce((acc, r) => acc + r.monthlyVolume, 0) * intervalVolumeFactor,
      ) + liveDeltaInteractions;
    const latest = chartPoints[chartPoints.length - 1];
    return {
      medianLatency: latest ? `${latest.medianSeconds.toFixed(1)}s` : '11.4s',
      workloadAutomated: `${avgAuto.toFixed(1)}%`,
      conversionRate: latest ? `${latest.conversionPct.toFixed(1)}%` : '28.6%',
      totalHandled: totalVolume.toLocaleString(),
    };
  }, [filteredRows, intervalVolumeFactor, liveDeltaInteractions, chartPoints]);

  const roiProjection = useMemo(() => {
    // 80% of repetitive qualification/follow-up minutes saved (~12 mins handling per lead)
    const manualHoursPerMonth = (monthlyLeads * 12) / 60;
    const hoursSaved = Math.round(manualHoursPerMonth * 0.81);
    const speedLiftFactor = manualReplyMins >= 30 ? 0.12 : manualReplyMins >= 15 ? 0.08 : 0.05;
    const recoveredDeals = Math.max(1, Math.round(monthlyLeads * speedLiftFactor * 0.28));
    const recoveredRevenueUsd = recoveredDeals * avgDealUsd;
    return {
      hoursSaved,
      recoveredDeals,
      recoveredRevenueUsd,
    };
  }, [monthlyLeads, manualReplyMins, avgDealUsd]);

  if (!isOpen) return null;

  // SVG chart geometry
  const chartW = 560;
  const chartH = 156;
  const padX = 28;
  const padY = 18;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;
  const minConv = 15;
  const maxConv = 35;

  const svgCoords = chartPoints.map((pt, idx) => {
    const x =
      chartPoints.length === 1
        ? padX + plotW / 2
        : padX + (idx / (chartPoints.length - 1)) * plotW;
    const clamped = Math.max(minConv, Math.min(maxConv, pt.conversionPct));
    const y = padY + plotH - ((clamped - minConv) / (maxConv - minConv)) * plotH;
    return { x, y, pt };
  });

  const linePath = svgCoords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    svgCoords.length > 0
      ? `${linePath} L ${svgCoords[svgCoords.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${svgCoords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const activePoint =
    hoveredIdx !== null && svgCoords[hoveredIdx]
      ? svgCoords[hoveredIdx]
      : svgCoords[svgCoords.length - 1];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analytics-drawer-title"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className={`relative h-full w-full bg-[#060B19] text-slate-100 border-l border-slate-800 shadow-2xl flex flex-col transition-[max-width] duration-200 ease-out ${
          expanded ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800 shrink-0 bg-[#060B19]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#10B981] font-medium">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Operational Telemetry</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#94A3B8]">
                {formatShortDisplayDate(startDate)}
                {startDate !== endDate ? ` – ${formatShortDisplayDate(endDate)}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {isLive ? `Live · ${formatLiveTime(lastUpdatedAt)}` : `Paused · ${formatLiveTime(lastUpdatedAt)}`}
              </span>
            </div>
            <h2
              id="analytics-drawer-title"
              className="font-display text-lg sm:text-xl font-bold text-white tracking-tight truncate mt-0.5"
            >
              Lead Conversion, Reply Latency &amp; Workload Metrics
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Compact drawer width' : 'Expand drawer width'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
            >
              {expanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  Compact
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  Expand
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close analytics drawer"
              className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          {/* Interactive Controls: Scope, Real-Time Interval Presets, Date Range Selector & Live Stream */}
          <div className="space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#091229] border border-slate-800 rounded-lg w-fit"
                role="group"
                aria-label="Filter metrics by system scope"
              >
                {SCOPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      scope === opt.id
                        ? 'bg-[#10B981] text-[#060B19] font-semibold'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1 p-1 bg-[#091229] border border-slate-800 rounded-lg w-fit"
                  role="group"
                  aria-label="Real-time interval presets"
                >
                  {INTERVAL_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectInterval(opt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        rangeMode === opt.id
                          ? 'bg-[#FBBF24] text-[#060B19] font-semibold'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsLive((prev) => !prev)}
                  aria-pressed={isLive}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isLive
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/20'
                      : 'bg-[#091229] border-slate-800 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {isLive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isLive ? 'Live Stream' : 'Resume Live'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleManualRefresh}
                  aria-label="Refresh metrics now"
                  className="p-2 text-[#94A3B8] hover:text-white bg-[#091229] border border-slate-800 rounded-lg transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Date Range Selector Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 bg-[#091229]/75 border border-slate-800 rounded-lg">
              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <Calendar className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                <span className="font-medium text-slate-200">Date Range</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {selectedDaysCount} {selectedDaysCount === 1 ? 'day' : 'days'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="analytics-start-date" className="text-[11px] text-[#94A3B8]">
                  From
                </label>
                <input
                  id="analytics-start-date"
                  type="date"
                  value={startDate}
                  max={todayStr}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#060B19] border border-slate-700 rounded-md focus:outline-none focus:border-[#10B981] [color-scheme:dark]"
                />
                <span className="text-xs text-slate-500" aria-hidden="true">
                  to
                </span>
                <label htmlFor="analytics-end-date" className="text-[11px] text-[#94A3B8]">
                  To
                </label>
                <input
                  id="analytics-end-date"
                  type="date"
                  value={endDate}
                  min={startDate}
                  max={todayStr}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#060B19] border border-slate-700 rounded-md focus:outline-none focus:border-[#10B981] [color-scheme:dark]"
                />
                {rangeMode === 'CUSTOM' && (
                  <button
                    type="button"
                    onClick={() => handleSelectInterval('30D')}
                    className="px-2.5 py-1 text-xs font-medium text-[#FBBF24] hover:text-white transition-colors whitespace-nowrap"
                  >
                    Reset to 30D
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Core Operational KPIs (flat hairline grid, tabular numerals) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800 bg-[#091229]/65">
            <div className="p-4">
              <p className="text-xs text-[#94A3B8]">Median First Reply</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#10B981] mt-1">
                {summaryKpis.medianLatency}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">vs 42m manual baseline</p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#94A3B8]">Workload Automated</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                {summaryKpis.workloadAutomated}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Zero manual copy-paste</p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#94A3B8]">Lead-to-Booking Rate</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#FBBF24] mt-1">
                {summaryKpis.conversionRate}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Qualified &amp; scheduled</p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#94A3B8]">Interactions ({rangeBadgeLabel})</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                {summaryKpis.totalHandled}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">99.94% delivery uptime</p>
            </div>
          </div>

          {/* Conversion Trend Chart */}
          <section className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#10B981]" />
                  Lead Conversion &amp; Automation Velocity ({rangeBadgeLabel})
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Hover or focus any period marker to inspect throughput and response latency.
                </p>
              </div>
              {activePoint && (
                <div className="text-xs font-mono tabular-nums text-slate-200 flex flex-wrap items-center gap-3">
                  <span className="text-[#FCD34D] font-semibold">{activePoint.pt.label}</span>
                  <span>{activePoint.pt.conversionPct}% booked</span>
                  <span className="text-[#10B981]">{activePoint.pt.medianSeconds}s reply</span>
                  <span>{activePoint.pt.leadsHandled.toLocaleString()} leads</span>
                </div>
              )}
            </div>

            <div className="border border-slate-800 rounded-xl bg-[#091229]/50 p-4">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Lead conversion rate trend across selected date range and interval"
              >
                <defs>
                  <linearGradient id="gbConversionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {[20, 25, 30].map((tick) => {
                  const y = padY + plotH - ((tick - minConv) / (maxConv - minConv)) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={chartW - padX}
                        y2={y}
                        stroke="#1E293B"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={4}
                        y={y + 4}
                        fill="#64748B"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#gbConversionGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {svgCoords.map((coord, idx) => {
                  const isActive =
                    hoveredIdx === idx ||
                    (hoveredIdx === null && idx === svgCoords.length - 1);
                  return (
                    <g
                      key={coord.pt.label}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <circle
                        cx={coord.x}
                        cy={coord.y}
                        r={isActive ? 6 : 4}
                        fill={isActive ? '#FBBF24' : '#10B981'}
                        stroke="#060B19"
                        strokeWidth="2"
                      />
                      <text
                        x={coord.x}
                        y={chartH - 2}
                        textAnchor="middle"
                        fill={isActive ? '#F8FAFC' : '#94A3B8'}
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {coord.pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Operational Pipeline Table */}
          <section className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FBBF24]" />
                Channel &amp; Workflow Performance Matrix
              </h3>
              <span className="text-xs text-[#94A3B8]">
                Showing {filteredRows.length} active pipelines · {rangeBadgeLabel}
              </span>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#091229]/45">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-medium text-[#94A3B8] bg-[#060B19]/70">
                      <th className="py-2.5 px-4">Pipeline</th>
                      <th className="py-2.5 px-3 text-right">Volume ({rangeBadgeLabel})</th>
                      <th className="py-2.5 px-3 text-right">Reply Time</th>
                      <th className="py-2.5 px-3 text-right">Automated</th>
                      <th className="py-2.5 px-4 text-right">Outcome Lift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-xs">
                    {filteredRows.map((row, rowIdx) => {
                      const scaledVolume =
                        Math.max(1, Math.round(row.monthlyVolume * intervalVolumeFactor)) +
                        (rowIdx === 0 ? liveDeltaInteractions : 0);
                      return (
                        <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-medium text-white">{row.channel}</p>
                            <p className="text-[11px] text-[#94A3B8] mt-0.5">{row.mechanism}</p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                            {scaledVolume.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#10B981]">
                            {row.medianReply}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-white">
                            {row.automationShare}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#FBBF24] whitespace-nowrap">
                            {row.conversionLift}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Interactive Workload & ROI Estimator */}
          <section className="space-y-4 pt-2 border-t border-slate-800/80">
            <div>
              <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
                Interactive Workload &amp; Revenue Recovery Estimator
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Adjust your monthly lead flow and current response time to model 80% workload
                reduction.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 border border-slate-800 rounded-xl p-4 bg-[#091229]/55">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="roi-leads" className="text-slate-200 font-medium">
                    Monthly Inbound Leads
                  </label>
                  <span className="font-mono tabular-nums text-[#FBBF24] font-semibold">
                    {monthlyLeads.toLocaleString()}
                  </span>
                </div>
                <input
                  id="roi-leads"
                  type="range"
                  min={50}
                  max={3000}
                  step={50}
                  value={monthlyLeads}
                  onChange={(e) => setMonthlyLeads(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="roi-latency" className="text-slate-200 font-medium">
                    Current Manual Reply
                  </label>
                  <span className="font-mono tabular-nums text-[#FBBF24] font-semibold">
                    {manualReplyMins} min
                  </span>
                </div>
                <input
                  id="roi-latency"
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={manualReplyMins}
                  onChange={(e) => setManualReplyMins(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="roi-deal" className="text-slate-200 font-medium">
                    Avg Customer Value
                  </label>
                  <span className="font-mono tabular-nums text-[#FBBF24] font-semibold">
                    ${avgDealUsd.toLocaleString()}
                  </span>
                </div>
                <input
                  id="roi-deal"
                  type="range"
                  min={100}
                  max={3000}
                  step={20}
                  value={avgDealUsd}
                  onChange={(e) => setAvgDealUsd(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-[#10B981]/30 rounded-xl p-4 bg-[#10B981]/[0.06]">
              <div>
                <p className="text-xs text-[#94A3B8]">Team Hours Saved / Month</p>
                <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                  {roiProjection.hoursSaved} hrs/mo
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Recovered Closed Deals</p>
                <p className="font-mono tabular-nums text-xl font-bold text-[#10B981] mt-0.5">
                  +{roiProjection.recoveredDeals} deals/mo
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Est. Pipeline Lift / Month</p>
                <p className="font-mono tabular-nums text-xl font-bold text-[#FBBF24] mt-0.5">
                  +${roiProjection.recoveredRevenueUsd.toLocaleString()} USD
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-[#060B19] shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onExploreProducts();
            }}
            className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
          >
            Explore 16 SaaS Products
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onBookConsultation();
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
          >
            Book AI Architecture Audit
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}
