import { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AirtmPaymentRequest } from '../types/domain';

type MonthWindow = 6 | 12;
type StatusScope = 'VERIFIED' | 'ALL_ACTIVE';
type ChartViewMode = 'STACKED' | 'TREND';

interface MonthlyGatewayDatum {
  key: string;
  monthLabel: string;
  fullLabel: string;
  airtm: number;
  bkash: number;
  nagad: number;
  airtmTx: number;
  bkashTx: number;
  nagadTx: number;
  total: number;
  txCount: number;
  momDeltaPct: number | null;
}

interface GatewayRevenueChartProps {
  airtmPayments: AirtmPaymentRequest[];
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function formatAxisUsd(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `$${Math.round(amount)}`;
}

interface TooltipPayloadItem {
  payload?: MonthlyGatewayDatum;
}

function RevenueTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#060B19]/95 px-3.5 py-2.5 shadow-xl text-xs min-w-[210px]">
      <div className="flex items-center justify-between gap-3 mb-2 pb-1.5 border-b border-slate-800">
        <span className="font-display font-semibold text-white">{row.fullLabel}</span>
        <span className="font-mono text-[11px] text-[#94A3B8]">
          {row.txCount} tx
        </span>
      </div>

      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-sm bg-[#10B981]" />
            AirTM
          </span>
          <span className="text-[#10B981] font-semibold">
            {formatUsd(row.airtm)}
            <span className="text-[10px] text-slate-500 font-normal ml-1">({row.airtmTx})</span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-sm bg-pink-400" />
            bKash
          </span>
          <span className="text-pink-400 font-semibold">
            {formatUsd(row.bkash)}
            <span className="text-[10px] text-slate-500 font-normal ml-1">({row.bkashTx})</span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-sm bg-[#FBBF24]" />
            Nagad
          </span>
          <span className="text-[#FBBF24] font-semibold">
            {formatUsd(row.nagad)}
            <span className="text-[10px] text-slate-500 font-normal ml-1">({row.nagadTx})</span>
          </span>
        </div>

        <div className="pt-1.5 mt-1.5 border-t border-slate-800 flex items-center justify-between gap-4">
          <span className="text-slate-200 font-sans font-medium">Monthly Total</span>
          <span className="text-white font-bold">{formatUsd(row.total)}</span>
        </div>

        {row.momDeltaPct !== null && (
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className="text-[#94A3B8] font-sans">MoM Growth</span>
            <span
              className={
                row.momDeltaPct > 0
                  ? 'text-[#10B981]'
                  : row.momDeltaPct < 0
                    ? 'text-rose-400'
                    : 'text-slate-400'
              }
            >
              {row.momDeltaPct > 0 ? '+' : ''}
              {row.momDeltaPct.toFixed(1)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function GatewayRevenueChart({ airtmPayments }: GatewayRevenueChartProps) {
  const [monthWindow, setMonthWindow] = useState<MonthWindow>(6);
  const [statusScope, setStatusScope] = useState<StatusScope>('ALL_ACTIVE');
  const [viewMode, setViewMode] = useState<ChartViewMode>('STACKED');

  const { chartData, windowStats } = useMemo(() => {
    const now = new Date();
    const anchorYear = now.getFullYear();
    const anchorMonth = now.getMonth();

    const buckets: MonthlyGatewayDatum[] = [];
    const bucketIndex = new Map<string, MonthlyGatewayDatum>();

    for (let i = monthWindow - 1; i >= 0; i -= 1) {
      const date = new Date(anchorYear, anchorMonth - i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const datum: MonthlyGatewayDatum = {
        key,
        monthLabel: date.toLocaleDateString('en-US', { month: 'short' }),
        fullLabel: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        airtm: 0,
        bkash: 0,
        nagad: 0,
        airtmTx: 0,
        bkashTx: 0,
        nagadTx: 0,
        total: 0,
        txCount: 0,
        momDeltaPct: null,
      };
      buckets.push(datum);
      bucketIndex.set(key, datum);
    }

    for (const payment of airtmPayments) {
      if (payment.status === 'REJECTED') continue;
      if (statusScope === 'VERIFIED' && payment.status !== 'VERIFIED') continue;

      const created = payment.createdAt instanceof Date ? payment.createdAt : new Date(payment.createdAt);
      if (Number.isNaN(created.getTime())) continue;

      const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      const target = bucketIndex.get(key);
      if (!target) continue;

      const amount = Math.max(0, Number(payment.amountUsd) || 0);
      if (payment.paymentMethod === 'BKASH') {
        target.bkash += amount;
        target.bkashTx += 1;
      } else if (payment.paymentMethod === 'NAGAD') {
        target.nagad += amount;
        target.nagadTx += 1;
      } else {
        target.airtm += amount;
        target.airtmTx += 1;
      }
      target.total += amount;
      target.txCount += 1;
    }

    for (let i = 1; i < buckets.length; i += 1) {
      const prev = buckets[i - 1].total;
      const curr = buckets[i].total;
      if (prev > 0) {
        buckets[i].momDeltaPct = Math.round(((curr - prev) / prev) * 1000) / 10;
      } else {
        buckets[i].momDeltaPct = null;
      }
    }

    const totalAirtm = buckets.reduce((s, b) => s + b.airtm, 0);
    const totalBkash = buckets.reduce((s, b) => s + b.bkash, 0);
    const totalNagad = buckets.reduce((s, b) => s + b.nagad, 0);
    const grandTotal = totalAirtm + totalBkash + totalNagad;
    const totalTx = buckets.reduce((s, b) => s + b.txCount, 0);

    const lastMonth = buckets[buckets.length - 1];
    const priorMonth = buckets.length > 1 ? buckets[buckets.length - 2] : undefined;
    const momLabel =
      lastMonth && priorMonth
        ? priorMonth.total > 0
          ? `${lastMonth.total >= priorMonth.total ? '+' : ''}${(
              ((lastMonth.total - priorMonth.total) / priorMonth.total) *
              100
            ).toFixed(1)}%`
          : lastMonth.total > 0
            ? 'New'
            : '—'
        : '—';

    const momPositive =
      lastMonth && priorMonth ? lastMonth.total >= priorMonth.total && lastMonth.total > 0 : false;
    const momNegative =
      lastMonth && priorMonth ? priorMonth.total > 0 && lastMonth.total < priorMonth.total : false;

    const shares = [
      { label: 'AirTM', amount: totalAirtm, color: 'text-[#10B981]' },
      { label: 'bKash', amount: totalBkash, color: 'text-pink-400' },
      { label: 'Nagad', amount: totalNagad, color: 'text-[#FBBF24]' },
    ].sort((a, b) => b.amount - a.amount);

    const topGateway =
      grandTotal > 0
        ? {
            label: shares[0].label,
            pct: Math.round((shares[0].amount / grandTotal) * 100),
            color: shares[0].color,
          }
        : null;

    return {
      chartData: buckets,
      windowStats: {
        grandTotal,
        totalAirtm,
        totalBkash,
        totalNagad,
        totalTx,
        momLabel,
        momPositive,
        momNegative,
        topGateway,
      },
    };
  }, [airtmPayments, monthWindow, statusScope]);

  const hasData = windowStats.grandTotal > 0;

  return (
    <div className="glass-card rounded-xl p-5 sm:p-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#10B981] shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-semibold text-white">
              Monthly Revenue Growth by Payment Gateway
            </h3>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Live {monthWindow}-month USD totals aggregated across AirTM, bKash, and Nagad submissions
            {statusScope === 'VERIFIED' ? ' (verified only)' : ' (verified + pending)'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Scope Switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#060B19]/80 border border-slate-800"
            role="group"
            aria-label="Filter revenue status"
          >
            {(
              [
                { id: 'ALL_ACTIVE', label: 'Verified + Pending' },
                { id: 'VERIFIED', label: 'Verified Only' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusScope(opt.id)}
                aria-pressed={statusScope === opt.id}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusScope === opt.id
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Window Range Switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#060B19]/80 border border-slate-800"
            role="group"
            aria-label="Select month range"
          >
            {([6, 12] as const).map((months) => (
              <button
                key={months}
                type="button"
                onClick={() => setMonthWindow(months)}
                aria-pressed={monthWindow === months}
                className={`px-2.5 py-1.5 text-[11px] font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                  monthWindow === months
                    ? 'bg-[#FBBF24]/15 text-[#FBBF24]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {months}M
              </button>
            ))}
          </div>

          {/* Chart Style Switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#060B19]/80 border border-slate-800"
            role="group"
            aria-label="Switch chart visualization"
          >
            <button
              type="button"
              onClick={() => setViewMode('STACKED')}
              aria-pressed={viewMode === 'STACKED'}
              title="Stacked monthly bars"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'STACKED'
                  ? 'bg-slate-800 text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Bars</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TREND')}
              aria-pressed={viewMode === 'TREND'}
              title="Monthly growth curves"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'TREND'
                  ? 'bg-slate-800 text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Trend</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-1 pb-2 border-b border-slate-800/80 text-xs">
        <div>
          <p className="text-[11px] text-[#94A3B8]">{monthWindow}M Total Volume</p>
          <p className="font-mono tabular-nums text-lg font-bold text-white mt-0.5">
            {formatUsd(windowStats.grandTotal)}
          </p>
        </div>

        <div>
          <p className="text-[11px] text-[#94A3B8]">Current vs Prior Month</p>
          <p
            className={`font-mono tabular-nums text-lg font-bold mt-0.5 ${
              windowStats.momPositive
                ? 'text-[#10B981]'
                : windowStats.momNegative
                  ? 'text-rose-400'
                  : 'text-slate-300'
            }`}
          >
            {windowStats.momLabel}
          </p>
        </div>

        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <span className="w-2 h-2 rounded-sm bg-[#10B981]" />
            AirTM USD
          </p>
          <p className="font-mono tabular-nums text-base font-bold text-[#10B981] mt-0.5">
            {formatUsd(windowStats.totalAirtm)}
          </p>
        </div>

        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <span className="w-2 h-2 rounded-sm bg-pink-400" />
            bKash Wallet
          </p>
          <p className="font-mono tabular-nums text-base font-bold text-pink-400 mt-0.5">
            {formatUsd(windowStats.totalBkash)}
          </p>
        </div>

        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <span className="w-2 h-2 rounded-sm bg-[#FBBF24]" />
            Nagad Wallet
          </p>
          <p className="font-mono tabular-nums text-base font-bold text-[#FBBF24] mt-0.5">
            {formatUsd(windowStats.totalNagad)}
          </p>
        </div>
      </div>

      {/* Recharts Visualization */}
      <div className="relative h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viewMode === 'STACKED' ? (
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -6, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatAxisUsd}
              />
              <Tooltip content={<RevenueTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }} />
              <Bar
                dataKey="airtm"
                name="AirTM"
                stackId="gateway"
                fill="#10B981"
                maxBarSize={42}
                isAnimationActive={false}
              />
              <Bar
                dataKey="bkash"
                name="bKash"
                stackId="gateway"
                fill="#F472B6"
                maxBarSize={42}
                isAnimationActive={false}
              />
              <Bar
                dataKey="nagad"
                name="Nagad"
                stackId="gateway"
                fill="#FBBF24"
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="total"
                name="Monthly Total"
                stroke="#E2E8F0"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={{ r: 3, fill: '#E2E8F0', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#FFFFFF' }}
                isAnimationActive={false}
              />
            </ComposedChart>
          ) : (
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -6, bottom: 4 }}
            >
              <defs>
                <linearGradient id="gw-airtm-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gw-bkash-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F472B6" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#F472B6" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gw-nagad-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#FBBF24" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatAxisUsd}
              />
              <Tooltip content={<RevenueTooltip />} />
              <Area
                type="monotone"
                dataKey="airtm"
                name="AirTM"
                stroke="#10B981"
                strokeWidth={2}
                fill="url(#gw-airtm-fill)"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="bkash"
                name="bKash"
                stroke="#F472B6"
                strokeWidth={2}
                fill="url(#gw-bkash-fill)"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="nagad"
                name="Nagad"
                stroke="#FBBF24"
                strokeWidth={2}
                fill="url(#gw-nagad-fill)"
                isAnimationActive={false}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>

        {!hasData && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-lg border border-slate-800/90 bg-[#060B19]/90 px-4 py-2.5 text-center text-xs text-[#94A3B8] max-w-sm">
              No {statusScope === 'VERIFIED' ? 'verified ' : ''}payment records in the last{' '}
              {monthWindow} months yet. Monthly revenue bars will appear here automatically as
              AirTM, bKash, and Nagad checkouts are submitted.
            </div>
          </div>
        )}
      </div>

      {/* Footer Legend & Leading Gateway Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] font-mono text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
            AirTM
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-pink-400" />
            bKash
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FBBF24]" />
            Nagad
          </span>
          {viewMode === 'STACKED' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-200" />
              Total
            </span>
          )}
        </div>

        <span>
          {windowStats.topGateway ? (
            <>
              Leading channel:{' '}
              <span className={`font-semibold ${windowStats.topGateway.color}`}>
                {windowStats.topGateway.label} ({windowStats.topGateway.pct}%)
              </span>{' '}
              · {windowStats.totalTx} tx
            </>
          ) : (
            '0 non-rejected transactions in window'
          )}
        </span>
      </div>
    </div>
  );
}
