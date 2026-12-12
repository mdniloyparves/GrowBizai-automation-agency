import {
  INITIAL_LEADFLOW_STATE,
  LEADFLOW_STORAGE_KEY,
} from '../data/leadflowDefaults';
import type { LeadFlowWorkspaceState, LeadRecord } from '../types/leadflow';

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isValidHttpUrl(candidate) ? candidate : null;
}

export function loadLeadFlowState(): LeadFlowWorkspaceState {
  if (typeof window === 'undefined') return INITIAL_LEADFLOW_STATE;
  try {
    const raw = window.localStorage.getItem(LEADFLOW_STORAGE_KEY);
    if (!raw) return INITIAL_LEADFLOW_STATE;
    const parsed = JSON.parse(raw) as Partial<LeadFlowWorkspaceState>;
    return {
      activePlanId: parsed.activePlanId ?? INITIAL_LEADFLOW_STATE.activePlanId,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      leads: Array.isArray(parsed.leads) ? parsed.leads : INITIAL_LEADFLOW_STATE.leads,
      campaigns:
        Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0
          ? parsed.campaigns
          : INITIAL_LEADFLOW_STATE.campaigns,
      activeCampaignId:
        parsed.activeCampaignId ?? INITIAL_LEADFLOW_STATE.activeCampaignId,
      webhooks: {
        n8n_scraper_webhook: parsed.webhooks?.n8n_scraper_webhook ?? '',
        n8n_outreach_webhook: parsed.webhooks?.n8n_outreach_webhook ?? '',
      },
      usage: {
        leadsUsed: Number(parsed.usage?.leadsUsed ?? INITIAL_LEADFLOW_STATE.usage.leadsUsed),
        emailsGenerated: Number(
          parsed.usage?.emailsGenerated ?? INITIAL_LEADFLOW_STATE.usage.emailsGenerated,
        ),
        emailsSent: Number(parsed.usage?.emailsSent ?? INITIAL_LEADFLOW_STATE.usage.emailsSent),
      },
      activities: Array.isArray(parsed.activities)
        ? parsed.activities
        : INITIAL_LEADFLOW_STATE.activities,
    };
  } catch {
    return INITIAL_LEADFLOW_STATE;
  }
}

export function saveLeadFlowState(state: LeadFlowWorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEADFLOW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseLeadsCsv(csvText: string): LeadRecord[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findCol = (candidates: string[]): number =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const nameIdx = findCol(['name', 'fullname', 'contact']);
  const roleIdx = findCol(['role', 'title', 'jobtitle', 'position']);
  const companyIdx = findCol(['company', 'organization', 'business']);
  const websiteIdx = findCol(['website', 'url', 'domain']);
  const emailIdx = findCol(['email', 'mail']);
  const industryIdx = findCol(['industry', 'sector']);
  const locationIdx = findCol(['location', 'city', 'country']);

  const now = Date.now();
  const records: LeadRecord[] = [];

  for (let r = 1; r < lines.length; r += 1) {
    const cols = splitCsvRow(lines[r]);
    const name = (nameIdx >= 0 ? cols[nameIdx] : cols[0])?.trim() ?? '';
    const role = (roleIdx >= 0 ? cols[roleIdx] : cols[1])?.trim() ?? '';
    const company = (companyIdx >= 0 ? cols[companyIdx] : cols[2])?.trim() ?? '';
    const websiteRaw = (websiteIdx >= 0 ? cols[websiteIdx] : cols[3])?.trim() ?? '';
    const email = (emailIdx >= 0 ? cols[emailIdx] : cols[4])?.trim() ?? '';
    const industry = (industryIdx >= 0 ? cols[industryIdx] : '')?.trim() || 'B2B SaaS';
    const location = (locationIdx >= 0 ? cols[locationIdx] : '')?.trim() || 'Global';

    if (!name && !email && !company) continue;

    records.push({
      id: `lead-csv-${now}-${r}`,
      name: name || 'Prospect Contact',
      role: role || 'Decision Maker',
      company: company || 'Target Account',
      website: sanitizeExternalUrl(websiteRaw) ?? '',
      email,
      industry,
      location,
      status: 'New',
      createdAt: new Date(now + r).toISOString(),
    });
  }

  return records;
}

export async function generateLeadEmailViaServer(input: {
  offerPitch: string;
  tone: string;
  lead: LeadRecord;
}): Promise<{ icebreaker: string; subject: string; body: string }> {
  const response = await fetch('/api/leadflow/generate-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      offerPitch: input.offerPitch,
      tone: input.tone,
      lead: {
        name: input.lead.name,
        role: input.lead.role,
        company: input.lead.company,
        website: input.lead.website,
        industry: input.lead.industry,
        location: input.lead.location,
        email: input.lead.email,
      },
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    icebreaker?: string;
    subject?: string;
    body?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || `AI request failed (${response.status}).`);
  }

  return {
    icebreaker: String(payload.icebreaker ?? '').trim(),
    subject: String(payload.subject ?? '').trim(),
    body: String(payload.body ?? '').trim(),
  };
}

export async function triggerN8nScraperWebhook(
  webhookUrl: string,
  params: { industry: string; jobTitle: string; location: string; count: number },
): Promise<LeadRecord[]> {
  if (!isValidHttpUrl(webhookUrl)) {
    throw new Error('Enter a valid http:// or https:// n8n Lead Scraper Webhook URL in Settings.');
  }

  const response = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'leadflow_scrape_leads',
      source: 'LeadFlow AI by GrowBizAI',
      ...params,
      requestedAt: new Date().toISOString(),
    }),
  });

  if (!response.ok) {
    throw new Error(`n8n scraper webhook returned HTTP ${response.status}.`);
  }

  const data = (await response.json().catch(() => null)) as
    | unknown[]
    | { leads?: unknown[]; data?: unknown[] }
    | null;

  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.leads)
      ? data.leads
      : Array.isArray(data?.data)
        ? data.data
        : [];

  const now = Date.now();
  return list
    .map((raw, idx): LeadRecord | null => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      const name = String(item.name ?? item.fullName ?? '').trim();
      const company = String(item.company ?? item.organization ?? '').trim();
      const email = String(item.email ?? '').trim();
      if (!name && !company && !email) return null;

      return {
        id: `lead-n8n-${now}-${idx}`,
        name: name || 'Prospect Contact',
        role: String(item.role ?? item.jobTitle ?? params.jobTitle ?? 'Founder').trim(),
        company: company || 'B2B Account',
        website: sanitizeExternalUrl(String(item.website ?? item.url ?? '')) ?? '',
        email,
        industry: String(item.industry ?? params.industry ?? 'B2B').trim(),
        location: String(item.location ?? params.location ?? 'Global').trim(),
        status: 'New',
        createdAt: new Date(now + idx).toISOString(),
      };
    })
    .filter((x): x is LeadRecord => x !== null);
}

export async function triggerN8nOutreachWebhook(
  webhookUrl: string,
  payload: {
    campaignName: string;
    offerPitch: string;
    leads: Array<{
      id: string;
      name: string;
      role: string;
      company: string;
      email: string;
      website: string;
      icebreaker: string;
      subject: string;
      body: string;
    }>;
  },
): Promise<{ status: number }> {
  if (!isValidHttpUrl(webhookUrl)) {
    throw new Error('Enter a valid http:// or https:// n8n Email Outreach Webhook URL in Settings.');
  }

  const response = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'leadflow_send_outreach',
      source: 'LeadFlow AI by GrowBizAI',
      sentAt: new Date().toISOString(),
      ...payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`n8n outreach webhook returned HTTP ${response.status}.`);
  }

  return { status: response.status };
}

export async function testN8nWebhookConnection(
  webhookUrl: string,
  webhookType: 'scraper' | 'outreach',
): Promise<{ ok: boolean; status: number; latencyMs: number }> {
  if (!isValidHttpUrl(webhookUrl)) {
    throw new Error('Please enter a valid http:// or https:// webhook URL first.');
  }

  const start = performance.now();
  const response = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'leadflow_connection_test',
      webhookType,
      source: 'LeadFlow AI by GrowBizAI',
      timestamp: new Date().toISOString(),
    }),
  });
  const latencyMs = Math.round(performance.now() - start);

  if (!response.ok) {
    throw new Error(`Webhook responded with HTTP ${response.status} (${latencyMs}ms).`);
  }

  return { ok: true, status: response.status, latencyMs };
}
