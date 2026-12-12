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
  syncedAt: string;
  results: Partial<Record<CrmTarget, CrmTargetOutcome>>;
  crmPayloads: {
    hubspot: Record<string, string>;
    salesforce: Record<string, string>;
  };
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
