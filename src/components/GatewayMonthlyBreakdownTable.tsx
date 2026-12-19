import { useMemo, useState } from 'react';
import { Table2 } from 'lucide-react';
import type { AirtmPaymentRequest } from '../types/domain';

type MonthRange = 6 | 12;
type GatewayFilter = 'ALL' | 'AIRTM' | 'BKASH' | 'NAGAD';

interface GatewayBucket {
  submitted: number;
  verified: number;
  pending: number;
  rejected: number;
  verifiedUsd: number;
  pendingUsd: number;
  rejectedUsd: number;
  conversionPct: number | null;
}

interface MonthlyRow {
  key: string;
  label: string;
  airtm: GatewayBucket;
  bkash: GatewayBucket;
  nagad: GatewayBucket;
  total: GatewayBucket;
  momDeltaPct: number | null;
  momNew: boolean;
}

interface GatewayMonthlyBreakdownTableProps {
  airtmPayments: AirtmPaymentRequest[];
}

function emptyBucket(): GatewayBucket {
  return {
    submitted: 0,
    verified: 0,
    pending: 0,
    rejected: 0,
    verifiedUsd: 0,
    pendingUsd: 0,
    rejectedUsd: 0,
    conversionPct: null,
  };
}

function finalizeBucket(bucket: GatewayBucket): GatewayBucket {
  const conversionPct =
    bucket.submitted > 0 ? Math.round((bucket.verified / bucket.submitted) * 1000) / 10 : null;
  return { ...bucket, conversionPct };
}

function addBuckets(a: GatewayBucket, b: GatewayBucket): GatewayBucket {
  return finalizeBucket({
    submitted: a.submitted + b.submitted,
    verified: a.verified + b.verified,
    pending: a.pending + b.pending,
    rejected: a.rejected + b.rejected,
    verifiedUsd: a.verifiedUsd + b.verifiedUsd,
    pendingUsd: a.pendingUsd + b.pendingUsd,
    rejectedUsd: a.rejectedUsd + b.rejectedUsd,
    conversionPct: null,
  });
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function conversionTone(pct: number | null): string {
  if (pct === null) return 'text-slate-500';
  if (pct >= 70) return 'text-[#10B981]';
  if (pct >= 40) return 'text-[#FBBF24]';
  return 'text-rose-400';
}

function getGatewayBucket(row: MonthlyRow, gw: Exclude<GatewayFilter, 'ALL'>): GatewayBucket {
  if (gw === 'BKASH') return row.bkash;
  if (gw === 'NAGAD') return row.nagad;
  return row.airtm;
}

function GatewayCell({
  bucket,
  accentClass,
}: {
  bucket: GatewayBucket;
  accentClass: string;
}) {
  if (bucket.submitted === 0) {
    return (
      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
        —
      </td>
    );
  }

  return (
    <td className="py-3.5 px-4 text-right align-top">
      <div className={`font-mono tabular-nums text-xs font-semibold ${accentClass}`}>
        {formatUsd(bucket.verifiedUsd)}
      </div>
      <div className="font-mono tabular-nums text-[11px] mt-0.5 flex items-center justify-end gap-1.5">
        <span className={`font-semibold ${conversionTone(bucket.conversionPct)}`}>
          {bucket.conversionPct !== null ? `${bucket.conversionPct.toFixed(1)}%` : '—'}
        </span>
        <span className="text-slate-500">
          ({bucket.verified}/{bucket.submitted})
        </span>
      </div>
      {bucket.pendingUsd > 0 && (
        <div className="font-mono tabular-nums text-[10px] text-amber-300/80 mt-0.5">
          +{formatUsd(bucket.pendingUsd)} pend
        </div>
      )}
    </td>
  );
}

export function GatewayMonthlyBreakdownTable({
  airtmPayments,
}: GatewayMonthlyBreakdownTableProps) {
  const [monthRange, setMonthRange] = useState<MonthRange>(6);
  const [gatewayFilter, setGatewayFilter] = useState<GatewayFilter>('ALL');
  const [hideEmpty, setHideEmpty] = useState(false);

  const { rows, totals, hasAnyRows } = useMemo(() => {
    const now = new Date();
    const anchorYear = now.getFullYear();
    const anchorMonth = now.getMonth();

    const list: MonthlyRow[] = [];
    const index = new Map<string, MonthlyRow>();

    for (let i = monthRange - 1; i >= 0; i -= 1) {
      const date = new Date(anchorYear, anchorMonth - i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const row: MonthlyRow = {
        key,
        label: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        airtm: emptyBucket(),
        bkash: emptyBucket(),
        nagad: emptyBucket(),
        total: emptyBucket(),
        momDeltaPct: null,
        momNew: false,
      };
      list.push(row);
      index.set(key, row);
    }

    for (const payment of airtmPayments) {
      const created =
        payment.createdAt instanceof Date ? payment.createdAt : new Date(payment.createdAt);
      if (Number.isNaN(created.getTime())) continue;
      const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      const row = index.get(key);
      if (!row) continue;

      const amount = Math.max(0, Number(payment.amountUsd) || 0);
      const gwBucket =
        payment.paymentMethod === 'BKASH'
          ? row.bkash
          : payment.paymentMethod === 'NAGAD'
            ? row.nagad
            : row.airtm;

      gwBucket.submitted += 1;
      row.total.submitted += 1;

      if (payment.status === 'VERIFIED') {
        gwBucket.verified += 1;
        gwBucket.verifiedUsd += amount;
        row.total.verified += 1;
        row.total.verifiedUsd += amount;
      } else if (payment.status === 'REJECTED') {
        gwBucket.rejected += 1;
        gwBucket.rejectedUsd += amount;
        row.total.rejected += 1;
        row.total.rejectedUsd += amount;
      } else {
        gwBucket.pending += 1;
        gwBucket.pendingUsd += amount;
        row.total.pending += 1;
        row.total.pendingUsd += amount;
      }
    }

    const finalizedList = list.map((row) => ({
      ...row,
      airtm: finalizeBucket(row.airtm),
      bkash: finalizeBucket(row.bkash),
      nagad: finalizeBucket(row.nagad),
      total: finalizeBucket(row.total),
    }));

    // Compute chronological MoM verified revenue deltas
    for (let i = 1; i < finalizedList.length; i += 1) {
      const prevUsd =
        gatewayFilter === 'ALL'
          ? finalizedList[i - 1].total.verifiedUsd
          : getGatewayBucket(finalizedList[i - 1], gatewayFilter).verifiedUsd;
      const currUsd =
        gatewayFilter === 'ALL'
          ? finalizedList[i].total.verifiedUsd
          : getGatewayBucket(finalizedList[i], gatewayFilter).verifiedUsd;

      if (prevUsd > 0) {
        finalizedList[i].momDeltaPct = Math.round(((currUsd - prevUsd) / prevUsd) * 1000) / 10;
      } else if (currUsd > 0) {
        finalizedList[i].momNew = true;
      }
    }

    const totalAirtm = finalizedList.reduce((acc, r) => addBuckets(acc, r.airtm), emptyBucket());
    const totalBkash = finalizedList.reduce((acc, r) => addBuckets(acc, r.bkash), emptyBucket());
    const totalNagad = finalizedList.reduce((acc, r) => addBuckets(acc, r.nagad), emptyBucket());
    const totalAll = finalizedList.reduce((acc, r) => addBuckets(acc, r.total), emptyBucket());

    const newestFirst = [...finalizedList].reverse();
    const visibleRows = hideEmpty
      ? newestFirst.filter((r) =>
          gatewayFilter === 'ALL'
            ? r.total.submitted > 0
            : getGatewayBucket(r, gatewayFilter).submitted > 0,
        )
      : newestFirst;

    const hasAnyRows = finalizedList.some((r) =>
      gatewayFilter === 'ALL'
        ? r.total.submitted > 0
        : getGatewayBucket(r, gatewayFilter).submitted > 0,
    );

    return {
      rows: visibleRows,
      totals: {
        airtm: totalAirtm,
        bkash: totalBkash,
        nagad: totalNagad,
        total: totalAll,
      },
      hasAnyRows,
    };
  }, [airtmPayments, monthRange, gatewayFilter, hideEmpty]);

  const singleTotals: GatewayBucket =
    gatewayFilter === 'BKASH'
      ? totals.bkash
      : gatewayFilter === 'NAGAD'
        ? totals.nagad
        : gatewayFilter === 'AIRTM'
          ? totals.airtm
          : totals.total;

  return (
    <div className="glass-card rounded-xl overflow-hidden">
      {/* Header & Controls */}
      <div className="p-5 sm:p-6 border-b border-slate-800/80 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-semibold text-white">
              Monthly Conversion Rates &amp; Revenue Breakdown
            </h3>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Verified USD revenue, approval conversion rate (verified ÷ submitted), and pending pipeline per month across AirTM, bKash, and Nagad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Gateway Filter */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#060B19]/80 border border-slate-800"
            role="group"
            aria-label="Filter breakdown table by payment gateway"
          >
            {(
              [
                { id: 'ALL', label: 'All Gateways' },
                { id: 'AIRTM', label: 'AirTM' },
                { id: 'BKASH', label: 'bKash' },
                { id: 'NAGAD', label: 'Nagad' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGatewayFilter(opt.id)}
                aria-pressed={gatewayFilter === opt.id}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  gatewayFilter === opt.id
                    ? opt.id === 'AIRTM'
                      ? 'bg-[#10B981]/15 text-[#10B981]'
                      : opt.id === 'BKASH'
                        ? 'bg-pink-400/15 text-pink-400'
                        : opt.id === 'NAGAD'
                          ? 'bg-[#FBBF24]/15 text-[#FBBF24]'
                          : 'bg-slate-800 text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Range Switch */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#060B19]/80 border border-slate-800"
            role="group"
            aria-label="Select breakdown month range"
          >
            {([6, 12] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonthRange(m)}
                aria-pressed={monthRange === m}
                className={`px-2.5 py-1.5 text-[11px] font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                  monthRange === m
                    ? 'bg-[#FBBF24]/15 text-[#FBBF24]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {m}M
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHideEmpty((prev) => !prev)}
            aria-pressed={hideEmpty}
            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
              hideEmpty
                ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                : 'bg-[#060B19]/70 border-slate-800 text-[#94A3B8] hover:text-white'
            }`}
          >
            {hideEmpty ? 'Active Months Only' : 'Show All Months'}
          </button>
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        {gatewayFilter === 'ALL' ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8] bg-[#060B19]/40">
                <th className="py-3 px-5 font-medium whitespace-nowrap">Month</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-[#10B981]" />
                    AirTM USD
                  </span>
                  <div className="text-[10px] font-normal text-slate-500">Revenue · Conv %</div>
                </th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-pink-400" />
                    bKash Wallet
                  </span>
                  <div className="text-[10px] font-normal text-slate-500">Revenue · Conv %</div>
                </th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm bg-[#FBBF24]" />
                    Nagad Wallet
                  </span>
                  <div className="text-[10px] font-normal text-slate-500">Revenue · Conv %</div>
                </th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  Verified Total
                  <div className="text-[10px] font-normal text-slate-500">Pending pipeline</div>
                </th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  Overall Conv %
                  <div className="text-[10px] font-normal text-slate-500">Verified / Total</div>
                </th>
                <th className="py-3 px-5 font-medium text-right whitespace-nowrap">MoM Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {!hasAnyRows && hideEmpty ? (
                <tr>
                  <td colSpan={7} className="py-8 px-5 text-center text-[#94A3B8]">
                    No payment submissions recorded in the last {monthRange} months yet.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.key} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-5 font-mono font-medium text-white whitespace-nowrap align-top">
                      {row.label}
                    </td>
                    <GatewayCell bucket={row.airtm} accentClass="text-[#10B981]" />
                    <GatewayCell bucket={row.bkash} accentClass="text-pink-400" />
                    <GatewayCell bucket={row.nagad} accentClass="text-[#FBBF24]" />
                    <td className="py-3.5 px-4 text-right align-top">
                      <div className="font-mono tabular-nums text-xs font-bold text-white">
                        {formatUsd(row.total.verifiedUsd)}
                      </div>
                      {row.total.pendingUsd > 0 && (
                        <div className="font-mono tabular-nums text-[10px] text-amber-300/85 mt-0.5">
                          +{formatUsd(row.total.pendingUsd)} pending
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right align-top font-mono tabular-nums">
                      <div className={`font-semibold ${conversionTone(row.total.conversionPct)}`}>
                        {row.total.conversionPct !== null
                          ? `${row.total.conversionPct.toFixed(1)}%`
                          : '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {row.total.verified}/{row.total.submitted} tx
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right align-top font-mono tabular-nums whitespace-nowrap">
                      {row.momDeltaPct !== null ? (
                        <span
                          className={
                            row.momDeltaPct > 0
                              ? 'text-[#10B981] font-semibold'
                              : row.momDeltaPct < 0
                                ? 'text-rose-400 font-semibold'
                                : 'text-slate-400'
                          }
                        >
                          {row.momDeltaPct > 0 ? '+' : ''}
                          {row.momDeltaPct.toFixed(1)}%
                        </span>
                      ) : row.momNew ? (
                        <span className="text-[#10B981] font-semibold">New</span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-700/80 bg-[#060B19]/75 text-xs">
                <td className="py-3.5 px-5 font-display font-semibold text-white whitespace-nowrap">
                  {monthRange}M Total
                </td>
                <GatewayCell bucket={totals.airtm} accentClass="text-[#10B981]" />
                <GatewayCell bucket={totals.bkash} accentClass="text-pink-400" />
                <GatewayCell bucket={totals.nagad} accentClass="text-[#FBBF24]" />
                <td className="py-3.5 px-4 text-right align-top">
                  <div className="font-mono tabular-nums font-bold text-white">
                    {formatUsd(totals.total.verifiedUsd)}
                  </div>
                  {totals.total.pendingUsd > 0 && (
                    <div className="font-mono tabular-nums text-[10px] text-amber-300/85 mt-0.5">
                      +{formatUsd(totals.total.pendingUsd)} pending
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-4 text-right align-top font-mono tabular-nums">
                  <div className={`font-bold ${conversionTone(totals.total.conversionPct)}`}>
                    {totals.total.conversionPct !== null
                      ? `${totals.total.conversionPct.toFixed(1)}%`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {totals.total.verified}/{totals.total.submitted} tx
                  </div>
                </td>
                <td className="py-3.5 px-5 text-right align-top font-mono tabular-nums text-[11px] text-[#94A3B8]">
                  {totals.total.rejected > 0 ? `${totals.total.rejected} rej` : '0 rej'}
                </td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8] bg-[#060B19]/40">
                <th className="py-3 px-5 font-medium whitespace-nowrap">Month</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Submitted</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Verified</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Pending</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Rejected</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Conv Rate</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Verified USD</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Pending USD</th>
                <th className="py-3 px-5 font-medium text-right whitespace-nowrap">MoM Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono tabular-nums">
              {!hasAnyRows && hideEmpty ? (
                <tr>
                  <td colSpan={9} className="py-8 px-5 text-center font-sans text-[#94A3B8]">
                    No {gatewayFilter === 'AIRTM' ? 'AirTM' : gatewayFilter === 'BKASH' ? 'bKash' : 'Nagad'}{' '}
                    payments recorded in the last {monthRange} months yet.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const b = getGatewayBucket(row, gatewayFilter);
                  return (
                    <tr key={row.key} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-medium text-white whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-300">{b.submitted}</td>
                      <td className="py-3.5 px-4 text-right text-[#10B981] font-semibold">
                        {b.verified}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#FBBF24]">{b.pending}</td>
                      <td className="py-3.5 px-4 text-right text-rose-400">{b.rejected}</td>
                      <td className={`py-3.5 px-4 text-right font-semibold ${conversionTone(b.conversionPct)}`}>
                        {b.conversionPct !== null ? `${b.conversionPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-white">
                        {formatUsd(b.verifiedUsd)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-amber-300/85">
                        {formatUsd(b.pendingUsd)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {row.momDeltaPct !== null ? (
                          <span
                            className={
                              row.momDeltaPct > 0
                                ? 'text-[#10B981] font-semibold'
                                : row.momDeltaPct < 0
                                  ? 'text-rose-400 font-semibold'
                                  : 'text-slate-400'
                            }
                          >
                            {row.momDeltaPct > 0 ? '+' : ''}
                            {row.momDeltaPct.toFixed(1)}%
                          </span>
                        ) : row.momNew ? (
                          <span className="text-[#10B981] font-semibold">New</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-700/80 bg-[#060B19]/75 text-xs font-mono tabular-nums">
                <td className="py-3.5 px-5 font-display font-semibold text-white whitespace-nowrap">
                  {monthRange}M Total
                </td>
                <td className="py-3.5 px-4 text-right text-white font-semibold">
                  {singleTotals.submitted}
                </td>
                <td className="py-3.5 px-4 text-right text-[#10B981] font-bold">
                  {singleTotals.verified}
                </td>
                <td className="py-3.5 px-4 text-right text-[#FBBF24] font-semibold">
                  {singleTotals.pending}
                </td>
                <td className="py-3.5 px-4 text-right text-rose-400 font-semibold">
                  {singleTotals.rejected}
                </td>
                <td className={`py-3.5 px-4 text-right font-bold ${conversionTone(singleTotals.conversionPct)}`}>
                  {singleTotals.conversionPct !== null
                    ? `${singleTotals.conversionPct.toFixed(1)}%`
                    : '—'}
                </td>
                <td className="py-3.5 px-4 text-right font-bold text-white">
                  {formatUsd(singleTotals.verifiedUsd)}
                </td>
                <td className="py-3.5 px-4 text-right text-amber-300/85 font-semibold">
                  {formatUsd(singleTotals.pendingUsd)}
                </td>
                <td className="py-3.5 px-5 text-right text-[#94A3B8]">—</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* Concise legend */}
      {!hasAnyRows && !hideEmpty && (
        <div className="px-5 py-3 border-t border-slate-800/70 text-[11px] text-[#94A3B8]">
          No payment submissions found in this {monthRange}-month window yet. Rows update automatically as clients submit AirTM, bKash, or Nagad payments.
        </div>
      )}
    </div>
  );
}
