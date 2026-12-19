import { jsPDF } from 'jspdf';
import type { CrmAnalyticsResponse, CrmStatusResponse } from '../services/crmSyncService';
import type {
  AgencyLead,
  AirtmPaymentRequest,
  CrmSyncLogRecord,
  SubscriptionRecord,
} from '../types/domain';

export interface AdminAnalyticsExportInput {
  subscriptions: SubscriptionRecord[];
  airtmPayments: AirtmPaymentRequest[];
  leads: AgencyLead[];
  crmSyncLogs: CrmSyncLogRecord[];
  crmAnalytics: CrmAnalyticsResponse | null;
  crmStatus: CrmStatusResponse | null;
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function formatShortDate(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  // Mitigate CSV formula injection in spreadsheet apps (Excel/Sheets)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(filename: string, rows: Array<Array<unknown>>): void {
  const content = rows.map((row) => row.map(csvSafeCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function computeAnalyticsSummary(input: AdminAnalyticsExportInput) {
  const activeSubs = input.subscriptions.filter((s) => s.status === 'ACTIVE');
  const trialSubs = input.subscriptions.filter(
    (s) => s.status === 'TRIAL' || s.status === 'TRIAL_ACTIVE',
  );
  const expiredSubs = input.subscriptions.filter((s) => s.status === 'EXPIRED');
  const pendingSubs = input.subscriptions.filter((s) => s.status === 'PENDING');

  const mrr = activeSubs
    .filter((s) => s.billingCycle !== 'LIFETIME')
    .reduce((sum, s) => sum + (Number(s.amountUsd) || 0), 0);
  const arr = mrr * 12;

  const verifiedPayments = input.airtmPayments.filter((p) => p.status === 'VERIFIED');
  const pendingPayments = input.airtmPayments.filter((p) => p.status === 'PENDING_VERIFICATION');
  const verifiedTotalUsd = verifiedPayments.reduce((sum, p) => sum + (Number(p.amountUsd) || 0), 0);
  const pendingTotalUsd = pendingPayments.reduce((sum, p) => sum + (Number(p.amountUsd) || 0), 0);

  const gatewayTotals: Record<'AIRTM' | 'BKASH' | 'NAGAD', { verified: number; pending: number; count: number }> = {
    AIRTM: { verified: 0, pending: 0, count: 0 },
    BKASH: { verified: 0, pending: 0, count: 0 },
    NAGAD: { verified: 0, pending: 0, count: 0 },
  };

  for (const payment of input.airtmPayments) {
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

  const funnelDenom = activeSubs.length + trialSubs.length + expiredSubs.length;
  const paidConversionPct = funnelDenom > 0 ? Math.round((activeSubs.length / funnelDenom) * 100) : 0;

  // Combine CRM logs with server audit events
  const logMap = new Map<string, CrmSyncLogRecord>();
  for (const log of input.crmSyncLogs) {
    logMap.set(log.id, log);
  }
  if (input.crmAnalytics?.recentEvents) {
    for (const ev of input.crmAnalytics.recentEvents) {
      if (!logMap.has(ev.syncId)) {
        logMap.set(ev.syncId, {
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
  const combinedLogs = Array.from(logMap.values()).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );

  let hubspotSynced = 0;
  let salesforceSynced = 0;
  let roiPipelineMonthly = 0;
  for (const log of combinedLogs) {
    if (log.hubspotStatus === 'synced') hubspotSynced += 1;
    if (log.salesforceStatus === 'synced') salesforceSynced += 1;
    if (typeof log.projectedNetMonthlySavings === 'number' && log.projectedNetMonthlySavings > 0) {
      roiPipelineMonthly += log.projectedNetMonthlySavings;
    }
  }
  roiPipelineMonthly = Math.max(
    roiPipelineMonthly,
    input.crmAnalytics?.projectedMonthlyPipelineUsd ?? 0,
  );

  // Build 12-month gateway series (excluding REJECTED)
  const now = new Date();
  const monthlySeries: Array<{
    key: string;
    label: string;
    airtm: number;
    bkash: number;
    nagad: number;
    total: number;
    txCount: number;
  }> = [];
  const monthMap = new Map<string, (typeof monthlySeries)[number]>();
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const entry = {
      key,
      label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      airtm: 0,
      bkash: 0,
      nagad: 0,
      total: 0,
      txCount: 0,
    };
    monthlySeries.push(entry);
    monthMap.set(key, entry);
  }
  for (const payment of input.airtmPayments) {
    if (payment.status === 'REJECTED') continue;
    const d = payment.createdAt instanceof Date ? payment.createdAt : new Date(payment.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthMap.get(key);
    if (!bucket) continue;
    const amount = Math.max(0, Number(payment.amountUsd) || 0);
    if (payment.paymentMethod === 'BKASH') bucket.bkash += amount;
    else if (payment.paymentMethod === 'NAGAD') bucket.nagad += amount;
    else bucket.airtm += amount;
    bucket.total += amount;
    bucket.txCount += 1;
  }

  return {
    activeCount: activeSubs.length,
    trialCount: trialSubs.length,
    expiredCount: expiredSubs.length,
    pendingCount: pendingSubs.length,
    mrr,
    arr,
    verifiedCount: verifiedPayments.length,
    pendingPaymentsCount: pendingPayments.length,
    verifiedTotalUsd,
    pendingTotalUsd,
    gatewayTotals,
    paidConversionPct,
    combinedLogs,
    hubspotSynced,
    salesforceSynced,
    roiPipelineMonthly,
    monthlySeries,
  };
}

function truncateText(value: string | undefined, maxLen: number): string {
  const str = (value ?? '').trim();
  if (!str) return '—';
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

export function exportAdminAnalyticsCsv(input: AdminAnalyticsExportInput): string {
  const summary = computeAnalyticsSummary(input);
  const filename = `GrowBizAI-Admin-Analytics-${getDateStamp()}.csv`;

  const rows: Array<Array<unknown>> = [
    ['GrowBizAI Admin Analytics Report', `Generated ${new Date().toISOString()}`],
    [],
    ['EXECUTIVE KPI SUMMARY', 'VALUE'],
    ['Active Recurring MRR (USD)', summary.mrr],
    ['ARR Run-Rate (USD)', summary.arr],
    ['Active Paid Subscriptions', summary.activeCount],
    ['Active Trials', summary.trialCount],
    ['Pending Subscriptions', summary.pendingCount],
    ['Expired Subscriptions', summary.expiredCount],
    ['Paid Conversion (%)', summary.paidConversionPct],
    ['Verified Gateway Volume (USD)', summary.verifiedTotalUsd],
    ['Verified Payments Count', summary.verifiedCount],
    ['Pending Gateway Volume (USD)', summary.pendingTotalUsd],
    ['Pending Payments Count', summary.pendingPaymentsCount],
    ['ROI-Qualified Monthly Pipeline (USD)', summary.roiPipelineMonthly],
    ['HubSpot Synced Count', summary.hubspotSynced],
    ['Salesforce Synced Count', summary.salesforceSynced],
    ['Total Agency Leads', input.leads.length],
    [],
    ['GATEWAY SETTLEMENT BREAKDOWN', 'Transactions', 'Verified (USD)', 'Pending (USD)', 'Combined (USD)'],
    [
      'AirTM USD',
      summary.gatewayTotals.AIRTM.count,
      summary.gatewayTotals.AIRTM.verified,
      summary.gatewayTotals.AIRTM.pending,
      summary.gatewayTotals.AIRTM.verified + summary.gatewayTotals.AIRTM.pending,
    ],
    [
      'bKash Wallet',
      summary.gatewayTotals.BKASH.count,
      summary.gatewayTotals.BKASH.verified,
      summary.gatewayTotals.BKASH.pending,
      summary.gatewayTotals.BKASH.verified + summary.gatewayTotals.BKASH.pending,
    ],
    [
      'Nagad Wallet',
      summary.gatewayTotals.NAGAD.count,
      summary.gatewayTotals.NAGAD.verified,
      summary.gatewayTotals.NAGAD.pending,
      summary.gatewayTotals.NAGAD.verified + summary.gatewayTotals.NAGAD.pending,
    ],
    [],
    ['MONTHLY GATEWAY REVENUE (EXCL. REJECTED)', 'AirTM (USD)', 'bKash (USD)', 'Nagad (USD)', 'Total (USD)', 'Transactions'],
    ...summary.monthlySeries.map((m) => [m.label, m.airtm, m.bkash, m.nagad, m.total, m.txCount]),
    [],
    ['CRM SYNC AUDIT LOG', 'Contact Email', 'Company', 'Source', 'Service Interest', 'HubSpot Status', 'Salesforce Status', 'Net ROI/Mo (USD)'],
    ...summary.combinedLogs.map((log) => [
      log.createdAt.toISOString(),
      log.contactEmail,
      log.company ?? '',
      log.source,
      log.serviceInterest,
      log.hubspotStatus,
      log.salesforceStatus,
      typeof log.projectedNetMonthlySavings === 'number' ? log.projectedNetMonthlySavings : '',
    ]),
  ];

  triggerCsvDownload(filename, rows);
  return filename;
}

export function exportAdminAnalyticsPdf(input: AdminAnalyticsExportInput): string {
  const summary = computeAnalyticsSummary(input);
  const filename = `GrowBizAI-Admin-Analytics-${getDateStamp()}.pdf`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2; // 180mm

  const drawHeader = (subtitle: string) => {
    doc.setFillColor(6, 11, 25);
    doc.rect(0, 0, pageWidth, 34, 'F');
    doc.setFillColor(251, 191, 36);
    doc.rect(0, 34, pageWidth, 1.3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('GrowBizAI', marginX, 15);

    doc.setTextColor(16, 185, 129);
    doc.setFontSize(10);
    doc.text(subtitle, marginX, 23);

    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(
      `Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`,
      pageWidth - marginX,
      15,
      { align: 'right' },
    );
    doc.text(
      `${input.subscriptions.length} Subscriptions · ${input.airtmPayments.length} Payments · ${input.leads.length} Leads`,
      pageWidth - marginX,
      23,
      { align: 'right' },
    );
  };

  drawHeader('Admin Revenue & CRM Analytics Report');

  // KPI Grid (2x2 cards)
  let y = 44;
  const kpiW = (contentWidth - 6) / 2;
  const kpiH = 22;
  const kpis = [
    {
      label: 'ACTIVE RECURRING MRR',
      value: `${formatUsd(summary.mrr)} /mo`,
      sub: `ARR Run-Rate: ${formatUsd(summary.arr)}/yr`,
      accent: [180, 83, 9] as const,
    },
    {
      label: 'VERIFIED GATEWAY VOLUME',
      value: formatUsd(summary.verifiedTotalUsd),
      sub: `${summary.verifiedCount} verified · ${formatUsd(summary.pendingTotalUsd)} pending`,
      accent: [5, 150, 105] as const,
    },
    {
      label: 'PAID CONVERSION FUNNEL',
      value: `${summary.paidConversionPct}%`,
      sub: `${summary.activeCount} paid · ${summary.trialCount} trial · ${summary.expiredCount} expired`,
      accent: [14, 116, 144] as const,
    },
    {
      label: 'ROI-QUALIFIED PIPELINE',
      value: `${formatUsd(summary.roiPipelineMonthly)} /mo`,
      sub: `${summary.combinedLogs.length} CRM syncs · HubSpot ${summary.hubspotSynced} / SF ${summary.salesforceSynced}`,
      accent: [180, 83, 9] as const,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = marginX + col * (kpiW + 6);
    const cy = y + row * (kpiH + 5);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cy, kpiW, kpiH, 2.5, 2.5, 'FD');

    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(kpi.label, x + 5, cy + 6.5);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14.5);
    doc.text(kpi.value, x + 5, cy + 13.5);

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text(kpi.sub, x + 5, cy + 18.8);
  });

  // Gateway Settlement Breakdown Section
  y = 100;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Settlement Breakdown by Payment Gateway', marginX, y);
  y += 5;

  const gateways: Array<{
    key: 'AIRTM' | 'BKASH' | 'NAGAD';
    label: string;
    color: [number, number, number];
  }> = [
    { key: 'AIRTM', label: 'AirTM USD', color: [16, 185, 129] },
    { key: 'BKASH', label: 'bKash Wallet', color: [244, 114, 182] },
    { key: 'NAGAD', label: 'Nagad Wallet', color: [245, 158, 11] },
  ];
  const maxGw = Math.max(
    1,
    ...gateways.map((g) => summary.gatewayTotals[g.key].verified + summary.gatewayTotals[g.key].pending),
  );

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, 34, 2, 2, 'FD');

  gateways.forEach((gw, i) => {
    const rowY = y + 8 + i * 10;
    const stats = summary.gatewayTotals[gw.key];
    const total = stats.verified + stats.pending;
    const barMaxW = 72;
    const barW = total > 0 ? Math.max(2, (total / maxGw) * barMaxW) : 0;

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`${gw.label} (${stats.count} tx)`, marginX + 5, rowY);

    doc.setFillColor(226, 232, 240);
    doc.roundedRect(marginX + 52, rowY - 3, barMaxW, 3.6, 1, 1, 'F');
    if (barW > 0) {
      doc.setFillColor(gw.color[0], gw.color[1], gw.color[2]);
      doc.roundedRect(marginX + 52, rowY - 3, barW, 3.6, 1, 1, 'F');
    }

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `${formatUsd(stats.verified)} verified  |  ${formatUsd(stats.pending)} pending`,
      pageWidth - marginX - 5,
      rowY,
      { align: 'right' },
    );
  });

  // Last 6 Months Revenue Growth Table
  y += 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Monthly Gateway Revenue Growth (Last 6 Months)', marginX, y);
  y += 4;

  const recent6 = summary.monthlySeries.slice(-6);
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, y, contentWidth, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.8);
  doc.text('Month', marginX + 4, y + 5.1);
  doc.text('AirTM', marginX + 58, y + 5.1, { align: 'right' });
  doc.text('bKash', marginX + 88, y + 5.1, { align: 'right' });
  doc.text('Nagad', marginX + 118, y + 5.1, { align: 'right' });
  doc.text('Total USD', marginX + 150, y + 5.1, { align: 'right' });
  doc.text('Tx', pageWidth - marginX - 4, y + 5.1, { align: 'right' });
  y += 7.5;

  doc.setFont('helvetica', 'normal');
  recent6.forEach((m, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.rect(marginX, y, contentWidth, 7, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 7, pageWidth - marginX, y + 7);

    doc.setTextColor(30, 41, 59);
    doc.text(m.label, marginX + 4, y + 4.8);
    doc.text(formatUsd(m.airtm), marginX + 58, y + 4.8, { align: 'right' });
    doc.text(formatUsd(m.bkash), marginX + 88, y + 4.8, { align: 'right' });
    doc.text(formatUsd(m.nagad), marginX + 118, y + 4.8, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatUsd(m.total), marginX + 150, y + 4.8, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(String(m.txCount), pageWidth - marginX - 4, y + 4.8, { align: 'right' });
    y += 7;
  });

  // CRM Sync Health & Recent Logs
  y += 11;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CRM Sync Health & Latest Audit Logs', marginX, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const hsLabel = input.crmStatus?.hubspot.configured ? 'Live REST' : 'Unconfigured';
  const sfLabel = input.crmStatus?.salesforce.configured ? `Live ${input.crmStatus.salesforce.mode}` : 'Unconfigured';
  doc.text(
    `HubSpot: ${hsLabel} (${summary.hubspotSynced} synced)   ·   Salesforce: ${sfLabel} (${summary.salesforceSynced} synced)`,
    marginX,
    y + 3,
  );
  y += 7;

  const logsToShow = summary.combinedLogs.slice(0, 14);
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, y, contentWidth, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.text('Date', marginX + 3, y + 4.8);
  doc.text('Contact', marginX + 28, y + 4.8);
  doc.text('Source', marginX + 82, y + 4.8);
  doc.text('HubSpot', marginX + 114, y + 4.8);
  doc.text('Salesforce', marginX + 138, y + 4.8);
  doc.text('ROI / Mo', pageWidth - marginX - 3, y + 4.8, { align: 'right' });
  y += 7;

  if (logsToShow.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('No CRM sync events recorded yet.', marginX + 4, y + 6);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    logsToShow.forEach((log, idx) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        drawHeader('Admin Revenue & CRM Analytics Report (cont.)');
        y = 44;
      }
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.rect(marginX, y, contentWidth, 6.5, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + 6.5, pageWidth - marginX, y + 6.5);

      doc.setTextColor(51, 65, 85);
      doc.text(formatShortDate(log.createdAt), marginX + 3, y + 4.4);
      doc.text(truncateText(log.contactEmail, 30), marginX + 28, y + 4.4);
      doc.text(log.source, marginX + 82, y + 4.4);
      doc.text(log.hubspotStatus, marginX + 114, y + 4.4);
      doc.text(log.salesforceStatus, marginX + 138, y + 4.4);
      doc.text(
        typeof log.projectedNetMonthlySavings === 'number'
          ? formatUsd(log.projectedNetMonthlySavings)
          : '—',
        pageWidth - marginX - 3,
        y + 4.4,
        { align: 'right' },
      );
      y += 6.5;
    });
  }

  // Footer page numbering
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('GrowBizAI Super Admin Executive Report — Confidential', marginX, pageHeight - 8);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });
  }

  doc.save(filename);
  return filename;
}

export function exportSubscriptionsCsv(
  subscriptions: SubscriptionRecord[],
  filterLabel = 'All',
): string {
  const safeFilter = filterLabel.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `GrowBizAI-Subscriptions-${safeFilter}-${getDateStamp()}.csv`;

  const rows: Array<Array<unknown>> = [
    [
      'Subscription ID',
      'Client Name',
      'Client Email',
      'Organization',
      'Website URL',
      'Product',
      'Plan',
      'Billing Cycle',
      'Amount (USD)',
      'Status',
      'Payment Method',
      'Sender Account',
      'Transaction ID',
      'Valid Until',
      'Created At',
    ],
    ...subscriptions.map((sub) => [
      sub.id,
      sub.userName,
      sub.userEmail,
      sub.companyName ?? '',
      sub.websiteUrl ?? '',
      sub.productName,
      sub.planName,
      sub.billingCycle,
      Number(sub.amountUsd) || 0,
      sub.status,
      sub.paymentMethod ?? '',
      sub.senderAccount || sub.clientAirtmEmail || '',
      sub.airtmTransactionId ?? '',
      sub.validUntil instanceof Date && !Number.isNaN(sub.validUntil.getTime())
        ? sub.validUntil.toISOString().slice(0, 10)
        : '',
      sub.createdAt instanceof Date && !Number.isNaN(sub.createdAt.getTime())
        ? sub.createdAt.toISOString().slice(0, 10)
        : '',
    ]),
  ];

  triggerCsvDownload(filename, rows);
  return filename;
}

export function exportSubscriptionsPdf(
  subscriptions: SubscriptionRecord[],
  filterLabel = 'All',
): string {
  const safeFilter = filterLabel.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `GrowBizAI-Subscriptions-${safeFilter}-${getDateStamp()}.pdf`;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 273mm

  const activePaid = subscriptions.filter((s) => s.status === 'ACTIVE');
  const trials = subscriptions.filter((s) => s.status === 'TRIAL' || s.status === 'TRIAL_ACTIVE');
  const pending = subscriptions.filter((s) => s.status === 'PENDING');
  const mrr = activePaid
    .filter((s) => s.billingCycle !== 'LIFETIME')
    .reduce((sum, s) => sum + (Number(s.amountUsd) || 0), 0);

  const drawHeader = (isContinuation = false) => {
    doc.setFillColor(6, 11, 25);
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setFillColor(251, 191, 36);
    doc.rect(0, 26, pageWidth, 1.2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('GrowBizAI', marginX, 11.5);

    doc.setTextColor(16, 185, 129);
    doc.setFontSize(9.5);
    doc.text(
      isContinuation ? 'Subscriptions Report (continued)' : 'Client Subscriptions & Licensing Report',
      marginX,
      19,
    );

    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Filter: ${filterLabel}   ·   Generated ${formatShortDate(new Date())}`,
      pageWidth - marginX,
      11.5,
      { align: 'right' },
    );
    doc.text(
      `${subscriptions.length} rows  |  Active: ${activePaid.length}  |  MRR: ${formatUsd(mrr)}/mo  |  Trials: ${trials.length}  |  Pending: ${pending.length}`,
      pageWidth - marginX,
      19,
      { align: 'right' },
    );
  };

  const cols = [
    { label: 'Client & Org', x: marginX + 2, w: 50 },
    { label: 'Website URL', x: marginX + 54, w: 46 },
    { label: 'Product / Plan', x: marginX + 102, w: 50 },
    { label: 'Cycle', x: marginX + 154, w: 18 },
    { label: 'Amount', x: marginX + 188, w: 16, align: 'right' as const },
    { label: 'Method / TrxID', x: marginX + 192, w: 36 },
    { label: 'Status', x: marginX + 230, w: 22 },
    { label: 'Valid Until', x: pageWidth - marginX - 2, w: 22, align: 'right' as const },
  ];

  const drawTableHeader = (yPos: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(marginX, yPos, contentWidth, 7.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    for (const c of cols) {
      doc.text(c.label, c.x, yPos + 5.1, c.align ? { align: c.align } : undefined);
    }
    return yPos + 7.5;
  };

  drawHeader(false);
  let y = drawTableHeader(34);

  if (subscriptions.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('No subscriptions match the current filter.', marginX + 4, y + 9);
  } else {
    doc.setFont('helvetica', 'normal');
    subscriptions.forEach((sub, idx) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        drawHeader(true);
        y = drawTableHeader(34);
      }
      const rowH = 9.5;
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.rect(marginX, y, contentWidth, rowH, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + rowH, pageWidth - marginX, y + rowH);

      // Client & Org
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(truncateText(sub.userName, 26), cols[0].x, y + 4);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(6.6);
      doc.text(
        truncateText(sub.companyName ? `${sub.userEmail} · ${sub.companyName}` : sub.userEmail, 34),
        cols[0].x,
        y + 7.6,
      );

      // Website URL
      doc.setTextColor(5, 150, 105);
      doc.setFontSize(6.6);
      doc.text(truncateText(sub.websiteUrl, 30), cols[1].x, y + 5.6);

      // Product / Plan
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.text(truncateText(sub.productName, 28), cols[2].x, y + 4);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(6.6);
      doc.text(truncateText(sub.planName, 30), cols[2].x, y + 7.6);

      // Cycle & Amount
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(6.8);
      doc.text(sub.billingCycle, cols[3].x, y + 5.6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatUsd(Number(sub.amountUsd) || 0), cols[4].x, y + 5.6, { align: 'right' });

      // Method / TrxID
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(6.6);
      const methodLabel = sub.paymentMethod ?? '—';
      doc.text(truncateText(methodLabel, 18), cols[5].x, y + 4);
      doc.setTextColor(100, 116, 139);
      doc.text(truncateText(sub.airtmTransactionId, 20), cols[5].x, y + 7.6);

      // Status
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      if (sub.status === 'ACTIVE') doc.setTextColor(5, 150, 105);
      else if (sub.status === 'PENDING') doc.setTextColor(180, 83, 9);
      else if (sub.status === 'CANCELLED' || sub.status === 'EXPIRED') doc.setTextColor(190, 18, 60);
      else doc.setTextColor(14, 116, 144);
      doc.text(sub.status, cols[6].x, y + 5.6);

      // Valid Until
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(6.8);
      doc.text(formatShortDate(sub.validUntil), cols[7].x, y + 5.6, { align: 'right' });

      y += rowH;
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text('GrowBizAI Super Admin Subscriptions Export — Confidential', marginX, pageHeight - 7);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 7, { align: 'right' });
  }

  doc.save(filename);
  return filename;
}
