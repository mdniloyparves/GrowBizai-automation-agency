import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  DollarSign,
  FileDown,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  exportAdminAnalyticsCsv,
  exportAdminAnalyticsPdf,
} from '../utils/adminReportExports';
import type { CrmAnalyticsResponse, CrmStatusResponse } from '../services/crmSyncService';
import { ClientActivityTimeline } from './ClientActivityTimeline';
import { GatewayMonthlyBreakdownTable } from './GatewayMonthlyBreakdownTable';
import { GatewayRevenueChart } from './GatewayRevenueChart';
import { WorkflowPerformanceDashboard } from './WorkflowPerformanceDashboard';
import type {
  AgencyLead,
  AirtmPaymentRequest,
  CrmSyncLogRecord,
  CrmSyncSource,
  SubscriptionRecord,
} from '../types/domain';

interface AdminAnalyticsPanelProps {
  subscriptions: SubscriptionRecord[];
  airtmPayments: AirtmPaymentRequest[];
  leads: AgencyLead[];
  crmSyncLogs: CrmSyncLogRecord[];
  crmAnalytics: CrmAnalyticsResponse | null;
  crmStatus: CrmStatusResponse | null;
  onRefresh: () => void;
  refreshing: boolean;
  onNavigateTab?: (tab: 'subscriptions' | 'airtm-payments') => void;
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function formatSignedUsd(amount: number): string {
  const abs = Math.abs(Math.round(amount)).toLocaleString('en-US');
  return amount >= 0 ? `$${abs}` : `-$${abs}`;
}

export function AdminAnalyticsPanel({
  subscriptions,
  airtmPayments,
  leads,
  crmSyncLogs,
  crmAnalytics,
  crmStatus,
  onRefresh,
  refreshing,
  onNavigateTab,
}: AdminAnalyticsPanelProps) {
  const [sourceFilter, setSourceFilter] = useState<'ALL' | CrmSyncSource>('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExportAnalytics = (format: 'CSV' | 'PDF') => {
    const payload = {
      subscriptions,
      airtmPayments,
      leads,
      crmSyncLogs,
      crmAnalytics,
      crmStatus,
    };
    const filename =
      format === 'CSV'
        ? exportAdminAnalyticsCsv(payload)
        : exportAdminAnalyticsPdf(payload);
    setExportNotice(`Downloaded ${filename}`);
    window.setTimeout(() => setExportNotice(null), 4500);
  };

  const revenueStats = useMemo(() => {
    const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
    const trialSubs = subscriptions.filter(
      (s) => s.status === 'TRIAL' || s.status === 'TRIAL_ACTIVE',
    );
    const expiredSubs = subscriptions.filter((s) => s.status === 'EXPIRED');
    const mrr = activeSubs
      .filter((s) => s.billingCycle !== 'LIFETIME')
      .reduce((sum, s) => sum + (Number(s.amountUsd) || 0), 0);
    const arr = mrr * 12;

    const verifiedPayments = airtmPayments.filter((p) => p.status === 'VERIFIED');
    const pendingPayments = airtmPayments.filter((p) => p.status === 'PENDING_VERIFICATION');
    const verifiedTotalUsd = verifiedPayments.reduce((sum, p) => sum + (Number(p.amountUsd) || 0), 0);
    const pendingTotalUsd = pendingPayments.reduce((sum, p) => sum + (Number(p.amountUsd) || 0), 0);

    const gatewayTotals: Record<'AIRTM' | 'BKASH' | 'NAGAD', { verified: number; pending: number; count: number }> = {
      AIRTM: { verified: 0, pending: 0, count: 0 },
      BKASH: { verified: 0, pending: 0, count: 0 },
      NAGAD: { verified: 0, pending: 0, count: 0 },
    };

    for (const payment of airtmPayments) {
      const gw =
        payment.paymentMethod === 'BKASH' || payment.paymentMethod === 'NAGAD'
          ? payment.paymentMethod
          : 'AIRTM';
      gatewayTotals[gw].count += 1;
      if (payment.status === 'VERIFIED') {
        gatewayTotals[gw].verified += Number(payment.amountUsd) || 0;
      } else if (payment.status === 'PENDING_VERIFICATION') {
        gatewayTotals[gw].pending += Number(payment.amountUsd) || 0;
      }
    }

    const totalFunnelDenominator = activeSubs.length + trialSubs.length + expiredSubs.length;
    const paidConversionPct =
      totalFunnelDenominator > 0
        ? Math.round((activeSubs.length / totalFunnelDenominator) * 100)
        : 0;

    return {
      activeCount: activeSubs.length,
      trialCount: trialSubs.length,
      expiredCount: expiredSubs.length,
      mrr,
      arr,
      verifiedCount: verifiedPayments.length,
      pendingCount: pendingPayments.length,
      verifiedTotalUsd,
      pendingTotalUsd,
      gatewayTotals,
      paidConversionPct,
    };
  }, [subscriptions, airtmPayments]);

  const combinedLogs = useMemo(() => {
    const map = new Map<string, CrmSyncLogRecord>();
    for (const log of crmSyncLogs) {
      map.set(log.id, log);
    }
    if (crmAnalytics?.recentEvents) {
      for (const ev of crmAnalytics.recentEvents) {
        if (!map.has(ev.syncId)) {
          map.set(ev.syncId, {
            id: ev.syncId,
            source: ev.source,
            contactEmail: ev.maskedEmail,
            contactName: ev.maskedEmail,
            company: ev.company,
            serviceInterest: ev.serviceInterest,
            budgetRange: 'Server Audit',
            hubspotStatus: ev.hubspotStatus,
            salesforceStatus: ev.salesforceStatus,
            ...(typeof ev.projectedNetMonthlySavings === 'number'
              ? { projectedNetMonthlySavings: ev.projectedNetMonthlySavings }
              : {}),
            summaryMessage: `HubSpot: ${ev.hubspotStatus} · Salesforce: ${ev.salesforceStatus}`,
            createdAt: new Date(ev.syncedAt),
          });
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }, [crmSyncLogs, crmAnalytics]);

  const crmStats = useMemo(() => {
    let hubspotSynced = 0;
    let salesforceSynced = 0;
    let errorsCount = 0;
    let roiPipelineMonthly = 0;
    const bySource: Record<CrmSyncSource, number> = {
      roi_calculator: 0,
      consultation: 0,
      admin_sync: 0,
    };

    for (const log of combinedLogs) {
      bySource[log.source] += 1;
      if (log.hubspotStatus === 'synced') hubspotSynced += 1;
      if (log.salesforceStatus === 'synced') salesforceSynced += 1;
      if (log.hubspotStatus === 'error' || log.salesforceStatus === 'error') errorsCount += 1;
      if (typeof log.projectedNetMonthlySavings === 'number' && log.projectedNetMonthlySavings > 0) {
        roiPipelineMonthly += log.projectedNetMonthlySavings;
      }
    }

    const totalLogs = combinedLogs.length;
    const roiLeadsCount = leads.filter((l) =>
      l.serviceInterest.toLowerCase().includes('roi'),
    ).length;

    return {
      totalLogs,
      hubspotSynced,
      salesforceSynced,
      errorsCount,
      roiPipelineMonthly: Math.max(
        roiPipelineMonthly,
        crmAnalytics?.projectedMonthlyPipelineUsd ?? 0,
      ),
      bySource,
      roiLeadsCount,
    };
  }, [combinedLogs, crmAnalytics, leads]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return combinedLogs.filter((log) => {
      if (sourceFilter !== 'ALL' && log.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        log.contactEmail.toLowerCase().includes(q) ||
        log.contactName.toLowerCase().includes(q) ||
        (log.company ?? '').toLowerCase().includes(q) ||
        log.serviceInterest.toLowerCase().includes(q) ||
        log.summaryMessage.toLowerCase().includes(q)
      );
    });
  }, [combinedLogs, sourceFilter, logSearch]);

  const maxGatewayTotal = Math.max(
    1,
    ...(['AIRTM', 'BKASH', 'NAGAD'] as const).map(
      (gw) => revenueStats.gatewayTotals[gw].verified + revenueStats.gatewayTotals[gw].pending,
    ),
  );

  const renderStatusText = (status: CrmSyncLogRecord['hubspotStatus'], recordId?: string) => {
    if (status === 'synced') {
      return (
        <span className="text-[#10B981] font-medium font-mono">
          Synced{recordId ? ` (${recordId})` : ''}
        </span>
      );
    }
    if (status === 'error') {
      return <span className="text-rose-400 font-medium">Error</span>;
    }
    if (status === 'not_configured') {
      return <span className="text-[#FBBF24]">Unconfigured</span>;
    }
    return <span className="text-slate-500">Skipped</span>;
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Revenue &amp; CRM Sync Telemetry
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Live MRR, verified AirTM/bKash/Nagad settlements, trial funnel metrics, and HubSpot/Salesforce audit logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {exportNotice && (
            <span className="text-[11px] font-mono text-[#10B981] mr-1">
              {exportNotice}
            </span>
          )}
          <button
            type="button"
            onClick={() => handleExportAnalytics('CSV')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportAnalytics('PDF')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Analytics'}
          </button>
        </div>
      </div>

      {/* Top Revenue & Pipeline KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Active Recurring MRR</span>
            <DollarSign className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#FBBF24] mt-2">
            {formatUsd(revenueStats.mrr)}
            <span className="text-xs font-normal text-[#94A3B8] ml-1">/mo</span>
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">
            ARR Run-Rate: {formatUsd(revenueStats.arr)}/yr
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Verified Gateway Volume</span>
            <CreditCard className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#10B981] mt-2">
            {formatUsd(revenueStats.verifiedTotalUsd)}
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">
            {revenueStats.verifiedCount} verified · {formatUsd(revenueStats.pendingTotalUsd)} pending
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Paid Conversion Funnel</span>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {revenueStats.paidConversionPct}%
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">
            {revenueStats.activeCount} paid · {revenueStats.trialCount} trial · {revenueStats.expiredCount} expired
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>ROI-Qualified Pipeline</span>
            <Activity className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {formatUsd(crmStats.roiPipelineMonthly)}
            <span className="text-xs font-normal text-[#94A3B8] ml-1">/mo value</span>
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">
            {crmStats.totalLogs} CRM syncs · {crmStats.roiLeadsCount} ROI leads
          </p>
        </div>
      </div>

      {/* Monthly Gateway Revenue Growth (Recharts) */}
      <GatewayRevenueChart airtmPayments={airtmPayments} />

      {/* Monthly Conversion Rates & Revenue Breakdown Table */}
      <GatewayMonthlyBreakdownTable airtmPayments={airtmPayments} />

      {/* Gateway Breakdown & CRM Health Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Gateway Breakdown */}
        <div className="lg:col-span-6 glass-card rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#10B981]" />
              <h3 className="font-display text-sm font-semibold text-white">
                Settlement Breakdown by Gateway
              </h3>
            </div>
            <span className="text-xs font-mono text-[#94A3B8]">
              {airtmPayments.length} total submissions
            </span>
          </div>

          <div className="space-y-4">
            {(['AIRTM', 'BKASH', 'NAGAD'] as const).map((gw) => {
              const data = revenueStats.gatewayTotals[gw];
              const total = data.verified + data.pending;
              const widthPct = total > 0 ? Math.max(8, Math.round((total / maxGatewayTotal) * 100)) : 0;
              const label = gw === 'AIRTM' ? 'AirTM USD' : gw === 'BKASH' ? 'bKash Wallet' : 'Nagad Wallet';
              return (
                <div key={gw} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">
                      {label}{' '}
                      <span className="text-[#94A3B8] font-normal">({data.count} tx)</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      <span className="text-[#10B981] font-semibold">
                        {formatUsd(data.verified)}
                      </span>{' '}
                      verified · {formatUsd(data.pending)} pending
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        gw === 'AIRTM'
                          ? 'bg-[#10B981]'
                          : gw === 'BKASH'
                            ? 'bg-pink-400'
                            : 'bg-[#FBBF24]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CRM Connectors & Source Distribution */}
        <div className="lg:col-span-6 glass-card rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#FBBF24]" />
              <h3 className="font-display text-sm font-semibold text-white">
                CRM Sync Health &amp; Sources
              </h3>
            </div>
            <span className="text-xs font-mono text-[#94A3B8]">
              {crmStats.errorsCount === 0
                ? '0 connector errors'
                : `${crmStats.errorsCount} sync alerts`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#060B19]/70 border border-slate-800/80 p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">HubSpot</span>
                <span
                  className={
                    crmStatus?.hubspot.configured
                      ? 'text-[#10B981] font-medium'
                      : 'text-[#FBBF24]'
                  }
                >
                  {crmStatus?.hubspot.configured ? 'Live REST' : 'Unconfigured'}
                </span>
              </div>
              <p className="font-mono text-lg font-bold text-white mt-2">
                {crmStats.hubspotSynced}
                <span className="text-[11px] font-normal text-[#94A3B8] ml-1.5">synced</span>
              </p>
            </div>

            <div className="rounded-lg bg-[#060B19]/70 border border-slate-800/80 p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Salesforce</span>
                <span
                  className={
                    crmStatus?.salesforce.configured
                      ? 'text-[#10B981] font-medium'
                      : 'text-[#FBBF24]'
                  }
                >
                  {crmStatus?.salesforce.configured
                    ? `Live ${crmStatus.salesforce.mode}`
                    : 'Unconfigured'}
                </span>
              </div>
              <p className="font-mono text-lg font-bold text-white mt-2">
                {crmStats.salesforceSynced}
                <span className="text-[11px] font-normal text-[#94A3B8] ml-1.5">synced</span>
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-[11px] text-[#94A3B8]">ROI Calculator</p>
              <p className="font-mono text-base font-bold text-[#10B981] mt-0.5">
                {crmStats.bySource.roi_calculator}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Consultation Form</p>
              <p className="font-mono text-base font-bold text-white mt-0.5">
                {crmStats.bySource.consultation}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Admin Push</p>
              <p className="font-mono text-base font-bold text-[#FBBF24] mt-0.5">
                {crmStats.bySource.admin_sync}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Client Activity Timeline Feed */}
      <ClientActivityTimeline
        subscriptions={subscriptions}
        airtmPayments={airtmPayments}
        onNavigateTab={onNavigateTab}
      />

      {/* CRM Sync Audit Log */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All Sources' },
                { id: 'roi_calculator', label: 'ROI Calculator' },
                { id: 'consultation', label: 'Consultation' },
                { id: 'admin_sync', label: 'Admin Sync' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  sourceFilter === opt.id
                    ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40'
                    : 'text-[#94A3B8] hover:text-white border border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Filter CRM sync logs..."
              className="w-full pl-9 pr-3.5 py-2 text-xs input-obsidian rounded-lg"
            />
          </div>
        </div>

        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Contact &amp; Company</th>
                  <th className="py-3 px-4 font-medium">Source / Scope</th>
                  <th className="py-3 px-4 font-medium">HubSpot</th>
                  <th className="py-3 px-4 font-medium">Salesforce</th>
                  <th className="py-3 px-4 font-medium text-right">Net ROI / Mo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[#94A3B8]">
                      No CRM sync events match the current filter. Sync a lead from the ROI Calculator, Consultation form, or Leads tab to inspect audit telemetry here.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-[#94A3B8] whitespace-nowrap">
                        {log.createdAt.toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">{log.contactEmail}</p>
                        {log.company && (
                          <p className="text-[11px] text-[#94A3B8]">{log.company}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        <p className="font-medium text-white">
                          {log.source === 'roi_calculator'
                            ? 'ROI Calculator'
                            : log.source === 'consultation'
                              ? 'Consultation'
                              : 'Admin Sync'}
                        </p>
                        <p className="text-[11px] text-[#94A3B8] truncate max-w-[220px]">
                          {log.serviceInterest}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {renderStatusText(log.hubspotStatus, log.hubspotRecordId)}
                      </td>
                      <td className="py-3.5 px-4">
                        {renderStatusText(log.salesforceStatus, log.salesforceRecordId)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                        {typeof log.projectedNetMonthlySavings === 'number' ? (
                          <span className="inline-flex items-center gap-1 text-[#FBBF24]">
                            <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                            {formatSignedUsd(log.projectedNetMonthlySavings)}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="pt-4 border-t border-slate-800/70">
        <WorkflowPerformanceDashboard variant="embedded" />
      </div>
    </section>
  );
}
