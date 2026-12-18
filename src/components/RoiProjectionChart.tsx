import { useMemo, useState } from 'react';
import { BarChart3, CalendarClock, Clock, DollarSign } from 'lucide-react';
import type { RoiProjectionMonthPoint } from '../services/crmSyncService';

export type BenchmarkMetricView = 'expenses' | 'time';
export type BenchmarkScaleMode = 'cumulative' | 'monthly';

interface RoiProjectionChartProps {
  manualMonthlyCost: number;
  postAutomationMonthlyCost: number;
  grossMonthlySavings: number;
  netMonthlySavings: number;
  manualMonthlyHours: number;
  hoursSavedMonthly: number;
  planMonthlyCost: number;
  automationPct: number;
  paybackDays: number;
  planLabel: string;
  serverSeries?: RoiProjectionMonthPoint[] | null;
}

function formatCompactUsd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

function formatCompactHours(hours: number): string {
  const abs = Math.abs(hours);
  if (abs >= 1_000) return `${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k h`;
  return `${Math.round(abs).toLocaleString()} h`;
}

export function RoiProjectionChart({
  manualMonthlyCost,
  postAutomationMonthlyCost,
  grossMonthlySavings,
  netMonthlySavings,
  manualMonthlyHours,
  hoursSavedMonthly,
  planMonthlyCost,
  automationPct,
  paybackDays,
  planLabel,
  serverSeries,
}: RoiProjectionChartProps) {
  const [metricView, setMetricView] = useState<BenchmarkMetricView>('expenses');
  const [scaleMode, setScaleMode] = useState<BenchmarkScaleMode>('cumulative');
  const [activeMonthIndex, setActiveMonthIndex] = useState<number>(11);

  const remainingMonthlyHours = Math.max(0, manualMonthlyHours - hoursSavedMonthly);
  const remainingMonthlyLaborCost = Math.max(0, manualMonthlyCost - grossMonthlySavings);
  const expenseReductionPct =
    manualMonthlyCost > 0
      ? Math.round(((manualMonthlyCost - postAutomationMonthlyCost) / manualMonthlyCost) * 100)
      : 0;

  const localSeries = useMemo<RoiProjectionMonthPoint[]>(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      return {
        month,
        monthLabel: `M${month}`,
        cumulativeManualCost: manualMonthlyCost * month,
        cumulativeAutomatedCost: postAutomationMonthlyCost * month,
        cumulativeGrossSavings: grossMonthlySavings * month,
        cumulativeNetSavings: netMonthlySavings * month,
        monthlyNetSavings: netMonthlySavings,
      };
    });
  }, [manualMonthlyCost, postAutomationMonthlyCost, grossMonthlySavings, netMonthlySavings]);

  const costSeries =
    serverSeries &&
    serverSeries.length === 12 &&
    serverSeries[11]?.cumulativeNetSavings === netMonthlySavings * 12
      ? serverSeries
      : localSeries;

  const chartPoints = useMemo(() => {
    return costSeries.map((pt, idx) => {
      const factor = scaleMode === 'cumulative' ? pt.month : 1;
      const manualCost = scaleMode === 'cumulative' ? pt.cumulativeManualCost : manualMonthlyCost;
      const automatedCost =
        scaleMode === 'cumulative' ? pt.cumulativeAutomatedCost : postAutomationMonthlyCost;
      const netSavingsUsd =
        scaleMode === 'cumulative' ? pt.cumulativeNetSavings : netMonthlySavings;
      const manualHours = manualMonthlyHours * factor;
      const savedHours = hoursSavedMonthly * factor;
      const residualHours = remainingMonthlyHours * factor;

      return {
        index: idx,
        month: pt.month,
        monthLabel: pt.monthLabel,
        manualCost,
        automatedCost,
        remainingLaborCost: remainingMonthlyLaborCost * factor,
        platformCost: planMonthlyCost * factor,
        netSavingsUsd,
        manualHours,
        savedHours,
        residualHours,
        fteSaved: Number((savedHours / 160).toFixed(1)),
      };
    });
  }, [
    costSeries,
    scaleMode,
    manualMonthlyCost,
    postAutomationMonthlyCost,
    netMonthlySavings,
    manualMonthlyHours,
    hoursSavedMonthly,
    remainingMonthlyHours,
    remainingMonthlyLaborCost,
    planMonthlyCost,
  ]);

  const activePoint = chartPoints[Math.min(11, Math.max(0, activeMonthIndex))];

  // SVG Layout Dimensions
  const width = 760;
  const height = 248;
  const padLeft = 60;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / 12;
  const barW = Math.min(20, slotW * 0.32);
  const barGap = 3;

  const maxY = useMemo(() => {
    if (metricView === 'expenses') {
      const peak = Math.max(
        100,
        ...chartPoints.map((p) => Math.max(p.manualCost, p.automatedCost, p.netSavingsUsd)),
      );
      return Math.ceil((peak * 1.12) / 100) * 100;
    }
    const peakHrs = Math.max(
      10,
      ...chartPoints.map((p) => Math.max(p.manualHours, p.residualHours, p.savedHours)),
    );
    return Math.ceil((peakHrs * 1.12) / 10) * 10;
  }, [chartPoints, metricView]);

  const yAt = (val: number) => {
    const clamped = Math.max(0, Math.min(maxY, val));
    return padTop + plotH - (clamped / maxY) * plotH;
  };
  const barHeight = (val: number) => Math.max(2, padTop + plotH - yAt(val));

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxY * ratio));

  const netLinePath = chartPoints
    .map((pt) => {
      const cx = padLeft + pt.index * slotW + slotW / 2;
      const y =
        metricView === 'expenses'
          ? yAt(Math.max(0, pt.netSavingsUsd))
          : yAt(pt.savedHours);
      return `${pt.index === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const breakEvenLabel =
    netMonthlySavings <= 0
      ? 'Not reached at current settings'
      : paybackDays <= 30
        ? `Month 1 (${paybackDays} ${paybackDays === 1 ? 'day' : 'days'})`
        : `${Math.ceil(paybackDays / 30)} months (${paybackDays} days)`;

  const automatedShareRatio =
    manualMonthlyCost > 0
      ? Math.min(1, Math.max(0.04, postAutomationMonthlyCost / manualMonthlyCost))
      : 0.2;
  const remainingHoursRatio =
    manualMonthlyHours > 0
      ? Math.min(1, Math.max(0.04, remainingMonthlyHours / manualMonthlyHours))
      : 0.2;

  return (
    <div className="mt-8 pt-7 border-t border-slate-800/80 space-y-5">
      {/* Header + Interactive Metric / Scale Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
            <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Current vs. AI-Automated Benchmark Chart</span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Compare baseline manual workload against GrowBizAI ({planLabel}) · Hover or click any month to inspect exact deltas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Metric Switcher: Expenses ($) vs Time Savings (hrs) */}
          <div
            role="group"
            aria-label="Benchmark chart metric"
            className="inline-flex items-center p-1 rounded-lg bg-[#060B19]/80 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => setMetricView('expenses')}
              aria-pressed={metricView === 'expenses'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metricView === 'expenses'
                  ? 'bg-[#10B981]/15 text-[#10B981]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Operational Expenses</span>
            </button>
            <button
              type="button"
              onClick={() => setMetricView('time')}
              aria-pressed={metricView === 'time'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metricView === 'time'
                  ? 'bg-[#10B981]/15 text-[#10B981]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Time Savings</span>
            </button>
          </div>

          {/* Scale Switcher: 12-Month Cumulative vs Monthly Run-Rate */}
          <div
            role="group"
            aria-label="Benchmark time horizon"
            className="inline-flex items-center p-1 rounded-lg bg-[#060B19]/80 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => setScaleMode('cumulative')}
              aria-pressed={scaleMode === 'cumulative'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scaleMode === 'cumulative'
                  ? 'bg-[#FBBF24]/15 text-[#FBBF24]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              12-Mo Cumulative
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('monthly')}
              aria-pressed={scaleMode === 'monthly'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scaleMode === 'monthly'
                  ? 'bg-[#FBBF24]/15 text-[#FBBF24]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Monthly Rate
            </button>
          </div>
        </div>
      </div>

      {/* Synchronized Current vs. AI Summary Snapshot Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#060B19]/75 border border-slate-800/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white">Monthly Expense Benchmark</span>
            <span className="font-mono tabular-nums text-[#10B981] font-semibold">
              {expenseReductionPct >= 0 ? `-${expenseReductionPct}%` : `+${Math.abs(expenseReductionPct)}%`} cost
            </span>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span>Current Manual Spend</span>
              <span className="font-mono tabular-nums text-slate-200 font-medium">
                ${manualMonthlyCost.toLocaleString()}/mo
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
              <div className="h-full w-full rounded-full bg-slate-500/80" />
            </div>
            <div className="flex items-center justify-between text-[#10B981] pt-1">
              <span>AI-Automated (Labor + Plan)</span>
              <span className="font-mono tabular-nums font-semibold">
                ${postAutomationMonthlyCost.toLocaleString()}/mo
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full w-full rounded-full bg-[#10B981] origin-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ transform: `scaleX(${automatedShareRatio})` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#060B19]/75 border border-slate-800/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white">Monthly Time &amp; Workload Benchmark</span>
            <span className="font-mono tabular-nums text-[#FBBF24] font-semibold">
              {automationPct}% automated
            </span>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span>Current Manual Team Hours</span>
              <span className="font-mono tabular-nums text-slate-200 font-medium">
                {manualMonthlyHours.toLocaleString()} hrs/mo
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
              <div className="h-full w-full rounded-full bg-slate-500/80" />
            </div>
            <div className="flex items-center justify-between text-[#FBBF24] pt-1">
              <span>Human Oversight After AI ({hoursSavedMonthly.toLocaleString()} hrs saved)</span>
              <span className="font-mono tabular-nums font-semibold">
                {remainingMonthlyHours.toLocaleString()} hrs/mo
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full w-full rounded-full bg-[#FBBF24] origin-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ transform: `scaleX(${remainingHoursRatio})` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Hovered / Selected Month Inspector */}
      <div
        aria-live="polite"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl bg-[#060B19]/75 border border-slate-800/80 p-4"
      >
        <div>
          <p className="text-[11px] text-[#94A3B8]">
            Selected Horizon · {scaleMode === 'cumulative' ? 'Cumulative' : 'Monthly'}
          </p>
          <p className="font-mono tabular-nums text-sm font-semibold text-white mt-0.5">
            Month {activePoint.month} of 12
          </p>
          <p className="text-[11px] text-cyan-300 font-mono tabular-nums mt-0.5 inline-flex items-center gap-1">
            <CalendarClock className="w-3 h-3 shrink-0" aria-hidden="true" />
            Break-even: {breakEvenLabel}
          </p>
        </div>

        {metricView === 'expenses' ? (
          <>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Current Manual Expense</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-slate-200 mt-0.5">
                ${activePoint.manualCost.toLocaleString()}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                {activePoint.manualHours.toLocaleString()} hrs @ baseline
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">AI-Automated Total Cost</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-[#10B981] mt-0.5">
                ${activePoint.automatedCost.toLocaleString()}
              </p>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                ${activePoint.remainingLaborCost.toLocaleString()} labor + ${activePoint.platformCost.toLocaleString()} AI
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Net Expense Saved</p>
              <p
                className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
                  activePoint.netSavingsUsd >= 0 ? 'text-[#FBBF24]' : 'text-rose-400'
                }`}
              >
                {activePoint.netSavingsUsd >= 0 ? '+' : '-'}$
                {Math.abs(activePoint.netSavingsUsd).toLocaleString()}
              </p>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {activePoint.savedHours.toLocaleString()} manual hrs reclaimed
              </p>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Current Manual Hours</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-slate-200 mt-0.5">
                {activePoint.manualHours.toLocaleString()} hrs
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                100% manual execution
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Remaining Manual With AI</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-[#10B981] mt-0.5">
                {activePoint.residualHours.toLocaleString()} hrs
              </p>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                Human review &amp; edge cases
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Team Time Reclaimed</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#FBBF24] mt-0.5">
                {activePoint.savedHours.toLocaleString()} hrs
              </p>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {activePoint.fteSaved.toFixed(1)} FTE capacity freed
              </p>
            </div>
          </>
        )}
      </div>

      {/* Interactive Grouped Bar + Savings Trend SVG Chart */}
      <div className="rounded-xl bg-[#060B19]/75 border border-slate-800/80 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-2 text-[11px] font-medium">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" />
              {metricView === 'expenses' ? 'Current Manual Spend' : 'Current Manual Hours'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#10B981]">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981] inline-block" />
              {metricView === 'expenses' ? 'AI-Automated Expense' : 'Remaining Oversight Hours'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#FBBF24]">
              <span className="w-3 h-0.5 bg-[#FBBF24] inline-block" />
              {metricView === 'expenses' ? 'Net Cost Savings' : 'Hours Saved by AI'}
            </span>
          </div>
          <span className="text-slate-400 font-mono">
            {scaleMode === 'cumulative' ? '12-Month Trajectory' : 'Monthly Steady-State'}
          </span>
        </div>

        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={
              metricView === 'expenses'
                ? 'Interactive current versus AI-automated operational expenses benchmark chart'
                : 'Interactive current versus AI-automated time savings benchmark chart'
            }
            className="w-full h-auto overflow-visible select-none"
          >
            {/* Horizontal Gridlines & Y-Axis Labels */}
            {yTicks.map((tick) => {
              const y = yAt(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#1E293B"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#94A3B8"
                    fontSize="11"
                    className="font-mono"
                  >
                    {metricView === 'expenses'
                      ? formatCompactUsd(tick)
                      : formatCompactHours(tick)}
                  </text>
                </g>
              );
            })}

            {/* Active Column Highlight Band */}
            <rect
              x={padLeft + activeMonthIndex * slotW + 2}
              y={padTop}
              width={slotW - 4}
              height={plotH}
              rx={6}
              fill="#FBBF24"
              fillOpacity={0.07}
              stroke="#FBBF24"
              strokeOpacity={0.28}
              strokeWidth={1}
            />

            {/* Grouped Bars per Month */}
            {chartPoints.map((pt) => {
              const isSelected = pt.index === activeMonthIndex;
              const cx = padLeft + pt.index * slotW + slotW / 2;
              const manualVal = metricView === 'expenses' ? pt.manualCost : pt.manualHours;
              const aiVal = metricView === 'expenses' ? pt.automatedCost : pt.residualHours;

              const manualH = barHeight(manualVal);
              const aiH = barHeight(aiVal);
              const manualY = padTop + plotH - manualH;
              const aiY = padTop + plotH - aiH;

              return (
                <g key={pt.month}>
                  {/* Current Manual Bar */}
                  <rect
                    x={cx - barW - barGap / 2}
                    y={manualY}
                    width={barW}
                    height={manualH}
                    rx={3}
                    fill="#64748B"
                    fillOpacity={isSelected ? 0.95 : 0.65}
                  />
                  {/* AI-Automated Bar */}
                  <rect
                    x={cx + barGap / 2}
                    y={aiY}
                    width={barW}
                    height={aiH}
                    rx={3}
                    fill="#10B981"
                    fillOpacity={isSelected ? 1 : 0.78}
                  />
                </g>
              );
            })}

            {/* Net Savings / Hours Reclaimed Overlay Line */}
            <path
              d={netLinePath}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2.25"
              strokeLinejoin="round"
            />

            {chartPoints.map((pt) => {
              const isSelected = pt.index === activeMonthIndex;
              const cx = padLeft + pt.index * slotW + slotW / 2;
              const cy =
                metricView === 'expenses'
                  ? yAt(Math.max(0, pt.netSavingsUsd))
                  : yAt(pt.savedHours);
              return (
                <g key={`pt-${pt.month}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 5 : 3}
                    fill={isSelected ? '#FBBF24' : '#060B19'}
                    stroke="#FBBF24"
                    strokeWidth={2}
                  />
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fill={isSelected ? '#FBBF24' : '#94A3B8'}
                    fontSize="11"
                    fontWeight={isSelected ? '700' : '500'}
                    className="font-mono"
                  >
                    {pt.monthLabel}
                  </text>
                  {/* Transparent Full-Height Column Hit Target for Direct Hover & Click */}
                  <rect
                    x={padLeft + pt.index * slotW}
                    y={padTop}
                    width={slotW}
                    height={plotH + padBottom}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveMonthIndex(pt.index)}
                    onClick={() => setActiveMonthIndex(pt.index)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Keyboard-Accessible Month Selector Strip */}
        <div
          role="group"
          aria-label="Select month to benchmark"
          className="mt-2 grid grid-cols-6 sm:grid-cols-12 gap-1.5"
        >
          {chartPoints.map((pt) => {
            const isSelected = pt.index === activeMonthIndex;
            return (
              <button
                key={pt.month}
                type="button"
                onMouseEnter={() => setActiveMonthIndex(pt.index)}
                onFocus={() => setActiveMonthIndex(pt.index)}
                onClick={() => setActiveMonthIndex(pt.index)}
                aria-pressed={isSelected}
                className={`py-1.5 text-[11px] font-mono tabular-nums rounded-md border transition-colors ${
                  isSelected
                    ? 'bg-[#FBBF24]/15 border-[#FBBF24]/60 text-[#FBBF24] font-semibold'
                    : 'bg-[#091229]/60 border-slate-800/80 text-[#94A3B8] hover:text-white hover:border-slate-700'
                }`}
              >
                {pt.monthLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
