import { auth } from '../lib/firebase';
import { recordCrmSyncLog } from './firestoreService';
import type { RoiPlanId } from '../types/domain';

export type CrmTarget = 'hubspot' | 'salesforce';

export interface CrmProviderStatus {
  configured: boolean;
  mode: string;
}

export interface CrmStatusResponse {
  hubspot: CrmProviderStatus;
  salesforce: CrmProviderStatus;
}

export interface CrmTargetOutcome {
  status: 'synced' | 'not_configured' | 'error';
  recordId?: string;
  message: string;
}

export interface CrmSyncRequest {
  source: 'roi_calculator' | 'consultation' | 'admin_sync';
  targets: CrmTarget[];
  projectedNetMonthlySavings?: number;
  contact: {
    email: string;
    name?: string;
    company?: string;
    serviceInterest?: string;
    budgetRange?: string;
    message?: string;
  };
  roiSummary?: {
    presetLabel?: string;
    teamSize?: number;
    weeklyHoursPerPerson?: number;
    hourlyRate?: number;
    automationPct?: number;
    planId?: string;
  };
}

export interface CrmSyncResponse {
  syncId?: string;
  syncedAt: string;
  results: Partial<Record<CrmTarget, CrmTargetOutcome>>;
  crmPayloads: {
    hubspot: Record<string, string>;
    salesforce: Record<string, string>;
  };
}

export interface CrmAnalyticsEvent {
  syncId: string;
  syncedAt: string;
  source: 'roi_calculator' | 'consultation' | 'admin_sync';
  maskedEmail: string;
  company: string;
  serviceInterest: string;
  targets: CrmTarget[];
  hubspotStatus: 'synced' | 'not_configured' | 'error' | 'skipped';
  salesforceStatus: 'synced' | 'not_configured' | 'error' | 'skipped';
  projectedNetMonthlySavings: number | null;
}

export interface CrmAnalyticsResponse {
  generatedAt: string;
  providers: CrmStatusResponse;
  totalSyncs: number;
  byProvider: {
    hubspot: { synced: number; not_configured: number; error: number };
    salesforce: { synced: number; not_configured: number; error: number };
  };
  bySource: {
    roi_calculator: number;
    consultation: number;
    admin_sync: number;
  };
  projectedMonthlyPipelineUsd: number;
  recentEvents: CrmAnalyticsEvent[];
}

export interface RoiProjectionMonthPoint {
  month: number;
  monthLabel: string;
  cumulativeManualCost: number;
  cumulativeAutomatedCost: number;
  cumulativeGrossSavings: number;
  cumulativeNetSavings: number;
  monthlyNetSavings: number;
}

export interface RoiProjectionSeriesResponse {
  planId: RoiPlanId;
  planLabel: string;
  planMonthlyCost: number;
  manualMonthlyHours: number;
  manualMonthlyCost: number;
  hoursSavedMonthly: number;
  grossMonthlySavings: number;
  netMonthlySavings: number;
  annualNetSavings: number;
  paybackDays: number;
  breakEvenMonth: number | null;
  roiPercent: number;
  series: RoiProjectionMonthPoint[];
}

export async function fetchCrmStatus(): Promise<CrmStatusResponse> {
  try {
    const res = await fetch('/api/crm/status');
    if (!res.ok) {
      return {
        hubspot: { configured: false, mode: 'unconfigured' },
        salesforce: { configured: false, mode: 'unconfigured' },
      };
    }
    return (await res.json()) as CrmStatusResponse;
  } catch {
    return {
      hubspot: { configured: false, mode: 'unconfigured' },
      salesforce: { configured: false, mode: 'unconfigured' },
    };
  }
}

export async function fetchCrmAnalytics(): Promise<CrmAnalyticsResponse | null> {
  try {
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
    if (!token) return null;
    const res = await fetch('/api/crm/analytics', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as CrmAnalyticsResponse;
  } catch {
    return null;
  }
}

export async function fetchRoiProjectionSeries(params: {
  teamSize: number;
  weeklyHoursPerPerson: number;
  hourlyRate: number;
  automationPct: number;
  planId: RoiPlanId;
}): Promise<RoiProjectionSeriesResponse | null> {
  try {
    const res = await fetch('/api/roi/projection-series', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as RoiProjectionSeriesResponse;
  } catch {
    return null;
  }
}

export async function syncLeadToCrms(payload: CrmSyncRequest): Promise<CrmSyncResponse> {
  const res = await fetch('/api/crm/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as CrmSyncResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to sync lead to CRM.');
  }

  const summaryParts = [
    data.results.hubspot ? `HubSpot: ${data.results.hubspot.status}` : null,
    data.results.salesforce ? `Salesforce: ${data.results.salesforce.status}` : null,
  ].filter(Boolean);

  void recordCrmSyncLog({
    id: data.syncId,
    source: payload.source,
    contactEmail: payload.contact.email,
    contactName:
      payload.contact.name?.trim() ||
      payload.contact.email.split('@')[0] ||
      'Prospect',
    company: payload.contact.company,
    serviceInterest: payload.contact.serviceInterest || 'AI Automation',
    budgetRange: payload.contact.budgetRange || 'Custom Scope',
    hubspotStatus: data.results.hubspot?.status ?? 'skipped',
    salesforceStatus: data.results.salesforce?.status ?? 'skipped',
    hubspotRecordId: data.results.hubspot?.recordId,
    salesforceRecordId: data.results.salesforce?.recordId,
    projectedNetMonthlySavings: payload.projectedNetMonthlySavings,
    summaryMessage:
      summaryParts.join(' · ') || 'CRM sync request completed.',
  }).catch(() => undefined);

  return data;
}

function escapeCsvCell(rawValue: unknown): string {
  const str = String(rawValue ?? '');
  const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

export function downloadCrmExportCsv(
  filename: string,
  records: Array<{
    firstName: string;
    lastName: string;
    email: string;
    company: string;
    leadSource: string;
    status: string;
    serviceInterest: string;
    budgetRange: string;
    roiAndNotes: string;
    createdAt?: string;
  }>,
): void {
  const headers = [
    'First Name',
    'Last Name',
    'Email',
    'Company',
    'Lead Source',
    'Lead Status',
    'Service Interest',
    'Budget / Plan Tier',
    'ROI & Scope Description',
    'Created At',
  ];

  const csvRows = [
    headers.map(escapeCsvCell).join(','),
    ...records.map((rec) =>
      [
        rec.firstName,
        rec.lastName,
        rec.email,
        rec.company,
        rec.leadSource,
        rec.status,
        rec.serviceInterest,
        rec.budgetRange,
        rec.roiAndNotes,
        rec.createdAt ?? new Date().toISOString(),
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  const blob = new Blob([csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
