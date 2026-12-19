import { auth } from '../lib/firebase';
import type {
  WebhookDeliveryRecord,
  WebhookEndpointRecord,
  WebhookEventType,
} from '../types/domain';

export interface WebhookEventMetadata {
  id: WebhookEventType;
  label: string;
  category: 'Subscription Status' | 'SaaS Purchases' | 'Leads & CRM Sync';
  description: string;
}

export interface CrmWebhookPreset {
  id: 'hubspot' | 'salesforce' | 'pipedrive' | 'automation';
  label: string;
  defaultName: string;
  urlPlaceholder: string;
  description: string;
  events: WebhookEventType[];
}

export const CRM_WEBHOOK_PRESETS: CrmWebhookPreset[] = [
  {
    id: 'hubspot',
    label: 'HubSpot',
    defaultName: 'HubSpot Subscription Sync',
    urlPlaceholder: 'https://api.hubapi.com/automation/v4/webhook-triggers/your-trigger-id',
    description: 'Updates HubSpot contact lifecycle stage and deal status on subscription changes.',
    events: [
      'subscription.activated',
      'subscription.cancelled',
      'subscription.expired',
      'subscription.status_changed',
      'lead.crm_synced',
    ],
  },
  {
    id: 'salesforce',
    label: 'Salesforce',
    defaultName: 'Salesforce Flow Webhook',
    urlPlaceholder: 'https://your-org.my.salesforce.com/services/apexrest/growbiz/subscriptions',
    description: 'Streams signed subscription activation, renewal, and churn updates to Salesforce.',
    events: [
      'subscription.activated',
      'subscription.cancelled',
      'subscription.expired',
      'subscription.status_changed',
      'lead.crm_synced',
    ],
  },
  {
    id: 'pipedrive',
    label: 'Pipedrive',
    defaultName: 'Pipedrive Revenue Sync',
    urlPlaceholder: 'https://hooks.pipedrive.com/v1/incoming/your-webhook-token',
    description: 'Notifies Pipedrive pipelines when client SaaS plans activate, extend, or cancel.',
    events: [
      'subscription.activated',
      'subscription.cancelled',
      'subscription.status_changed',
      'saas.purchase.verified',
      'lead.crm_synced',
    ],
  },
  {
    id: 'automation',
    label: 'Zapier / Make / n8n',
    defaultName: 'CRM Automation Catch Hook',
    urlPlaceholder: 'https://hooks.zapier.com/hooks/catch/your-account/your-hook-id/',
    description: 'Catch-hook relay for Zapier, Make.com, or n8n workflows connected to any CRM.',
    events: [
      'subscription.activated',
      'subscription.cancelled',
      'subscription.expired',
      'subscription.status_changed',
      'saas.purchase.submitted',
      'saas.purchase.verified',
    ],
  },
];

export const WEBHOOK_EVENT_CATALOG: WebhookEventMetadata[] = [
  {
    id: 'subscription.activated',
    label: 'Subscription Activated',
    category: 'Subscription Status',
    description:
      'Fires in real time when an admin activates a subscription or verifies a client payment, unlocking SaaS access.',
  },
  {
    id: 'subscription.cancelled',
    label: 'Subscription Cancelled',
    category: 'Subscription Status',
    description:
      'Fires immediately when an admin cancels a client subscription so CRMs can update churn & retention pipelines.',
  },
  {
    id: 'subscription.expired',
    label: 'Subscription Expired',
    category: 'Subscription Status',
    description:
      'Fires when a subscription reaches its expiration boundary without renewal for automated CRM win-back flows.',
  },
  {
    id: 'subscription.status_changed',
    label: 'Subscription Status Changed',
    category: 'Subscription Status',
    description:
      'Fires on every subscription lifecycle transition (activation, validity extension, cancellation, or expiry) with previous & new status.',
  },
  {
    id: 'saas.purchase.submitted',
    label: 'SaaS Purchase Submitted',
    category: 'SaaS Purchases',
    description:
      'Fires immediately when a customer submits an AirTM, bKash, or Nagad checkout for monthly, yearly, or One-Time / Lifetime plans.',
  },
  {
    id: 'saas.purchase.verified',
    label: 'SaaS Purchase Verified',
    category: 'SaaS Purchases',
    description:
      'Fires when a Super Admin verifies a pending SaaS payment and activates the customer license or workspace.',
  },
  {
    id: 'saas.trial.started',
    label: '14-Day Trial Activated',
    category: 'SaaS Purchases',
    description:
      'Fires when an authenticated customer activates a verified 14-day free trial for any SaaS product.',
  },
  {
    id: 'lead.created',
    label: 'Consultation Lead Captured',
    category: 'Leads & CRM Sync',
    description:
      'Fires when a prospect submits an agency consultation or custom automation inquiry form.',
  },
  {
    id: 'lead.crm_synced',
    label: 'CRM Lead Synchronized',
    category: 'Leads & CRM Sync',
    description:
      'Fires whenever an ROI calculator lead, consultation inquiry, or admin lead record is synced to HubSpot or Salesforce.',
  },
];

export function generateWebhookSigningSecret(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `whsec_${hex}`;
}

export function maskWebhookSecret(secret: string): string {
  const clean = secret.trim();
  if (clean.length <= 10) return 'whsec_••••';
  const prefix = clean.startsWith('whsec_') ? 'whsec_' : '';
  return `${prefix}••••${clean.slice(-4)}`;
}

async function getOptionalIdToken(): Promise<string | null> {
  try {
    if (!auth?.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

async function getRequiredAdminHeaders(): Promise<Record<string, string>> {
  const token = await getOptionalIdToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface ServerWebhookEndpointSummary {
  id: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  isActive: boolean;
  maskedSecret: string;
  lastStatusCode?: number;
  lastTriggeredAt?: string;
  successCount: number;
  failureCount: number;
  source: 'firestore_sync' | 'env';
}

export interface ServerWebhookDeliveryDTO {
  id: string;
  endpointId: string;
  endpointName: string;
  endpointUrl: string;
  eventType: WebhookEventType;
  status: 'delivered' | 'failed';
  httpStatus?: number;
  durationMs?: number;
  payloadPreview: string;
  errorMessage?: string;
  isTest: boolean;
  createdAt: string;
}

export interface WebhookTestLiveTrace {
  deliveryId: string;
  eventId: string;
  targetUrl: string;
  requestHeaders: Record<string, string>;
  requestBody: string;
  responseStatus?: number;
  responseStatusText?: string;
  responseHeaders: Record<string, string>;
  responseBody: string;
  responseTruncated: boolean;
  durationMs: number;
  networkError?: string;
}

export function buildSampleWebhookData(
  eventType: WebhookEventType,
  variant: 'default' | 'lifetime' = 'default',
): Record<string, unknown> {
  if (
    eventType === 'subscription.activated' ||
    eventType === 'subscription.cancelled' ||
    eventType === 'subscription.expired' ||
    eventType === 'subscription.status_changed'
  ) {
    const isLifetime = variant === 'lifetime';
    const previousStatus =
      eventType === 'subscription.activated' || eventType === 'subscription.status_changed'
        ? 'PENDING'
        : 'ACTIVE';
    const newStatus =
      eventType === 'subscription.activated'
        ? 'ACTIVE'
        : eventType === 'subscription.cancelled'
          ? 'CANCELLED'
          : eventType === 'subscription.expired'
            ? 'EXPIRED'
            : 'ACTIVE';
    return {
      subscriptionId: `sub-test-${Date.now()}`,
      previousStatus,
      newStatus,
      productId: isLifetime ? 'medicore-hms' : 'flowsync-crm',
      productName: isLifetime ? 'MediCore HMS' : 'FlowSync CRM',
      planId: isLifetime ? 'medicore-lifetime' : 'flowsync-pro-monthly',
      planName: isLifetime ? 'One-Time / Lifetime License' : 'Growth Monthly Plan',
      billingCycle: isLifetime ? 'LIFETIME' : 'MONTHLY',
      amountUsd: isLifetime ? 599 : 99,
      userEmail: 'ops.lead@acme-robotics.io',
      userName: 'Alex Rivera',
      companyName: 'Acme Robotics',
      websiteUrl: 'https://acme-robotics.io',
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      crmTarget: 'hubspot',
    };
  }
  if (eventType === 'lead.crm_synced') {
    return {
      syncId: `crm-test-${Date.now()}`,
      source: 'admin_sync',
      contact: {
        email: 'alex.ops@acme-robotics.io',
        name: 'Alex Rivera',
        company: 'Acme Robotics',
        serviceInterest: 'Workflow Automation & Custom Agents',
        budgetRange: '$3,000 - $10,000',
      },
      targets: ['hubspot', 'salesforce'],
      results: {
        hubspot: { status: 'synced', recordId: 'hs_demo_49201' },
        salesforce: { status: 'synced', recordId: '00Q_demo_8102' },
      },
    };
  }
  if (eventType === 'lead.created') {
    return {
      leadId: `lead-test-${Date.now()}`,
      name: 'Alex Rivera',
      email: 'alex.ops@acme-robotics.io',
      company: 'Acme Robotics',
      serviceInterest: 'AI Consultation',
      budgetRange: '$3,000 - $10,000',
      status: 'NEW',
    };
  }
  if (eventType === 'saas.trial.started') {
    return {
      subscriptionId: `sub-test-${Date.now()}`,
      productId: 'flowsync-crm',
      productName: 'FlowSync CRM',
      planName: '14-Day Free Trial',
      billingCycle: 'MONTHLY',
      amountUsd: 0,
      userEmail: 'trial.user@acme-robotics.io',
      status: 'TRIAL_ACTIVE',
    };
  }
  if (variant === 'default' && eventType === 'saas.purchase.submitted') {
    return {
      paymentId: `airtm-test-${Date.now()}`,
      productId: 'flowsync-crm',
      productName: 'FlowSync CRM',
      planName: 'Monthly Subscription',
      billingCycle: 'MONTHLY',
      amountUsd: 49,
      paymentMethod: 'AIRTM',
      transactionId: 'TEST-TX-442210',
      userEmail: 'buyer@acme-robotics.io',
      status: 'PENDING_VERIFICATION',
    };
  }
  return {
    paymentId: `airtm-test-${Date.now()}`,
    productId: 'medicore-hms',
    productName: 'MediCore HMS',
    planName: 'One-Time / Lifetime License',
    billingCycle: 'LIFETIME',
    amountUsd: 599,
    paymentMethod: 'AIRTM',
    transactionId: 'TEST-TX-998811',
    userEmail: 'buyer@acme-robotics.io',
    status: eventType === 'saas.purchase.verified' ? 'VERIFIED' : 'PENDING_VERIFICATION',
  };
}

export function mapDeliveryDtoToRecord(dto: ServerWebhookDeliveryDTO): WebhookDeliveryRecord {
  return {
    id: dto.id,
    endpointId: dto.endpointId,
    endpointName: dto.endpointName,
    endpointUrl: dto.endpointUrl,
    eventType: dto.eventType,
    status: dto.status,
    ...(typeof dto.httpStatus === 'number' ? { httpStatus: dto.httpStatus } : {}),
    ...(typeof dto.durationMs === 'number' ? { durationMs: dto.durationMs } : {}),
    payloadPreview: dto.payloadPreview,
    ...(dto.errorMessage ? { errorMessage: dto.errorMessage } : {}),
    isTest: Boolean(dto.isTest),
    createdAt: new Date(dto.createdAt),
  };
}

export async function fetchServerWebhookSnapshot(): Promise<{
  endpoints: ServerWebhookEndpointSummary[];
  deliveries: WebhookDeliveryRecord[];
}> {
  const headers = await getRequiredAdminHeaders();
  const res = await fetch('/api/admin/webhooks', { headers });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to load server webhook telemetry.');
  }
  const data = (await res.json()) as {
    endpoints?: ServerWebhookEndpointSummary[];
    deliveries?: ServerWebhookDeliveryDTO[];
  };
  return {
    endpoints: data.endpoints ?? [],
    deliveries: (data.deliveries ?? []).map(mapDeliveryDtoToRecord),
  };
}

export async function syncWebhookEndpointsToServer(
  endpoints: WebhookEndpointRecord[],
): Promise<{ syncedCount: number; totalActiveEndpoints: number }> {
  const headers = await getRequiredAdminHeaders();
  const payload = endpoints.map((ep) => ({
    id: ep.id,
    name: ep.name,
    url: ep.url,
    events: ep.events,
    isActive: ep.isActive,
    maskedSecret: ep.maskedSecret,
    signingSecret: ep.signingSecret,
    successCount: ep.successCount,
    failureCount: ep.failureCount,
    ...(typeof ep.lastStatusCode === 'number' ? { lastStatusCode: ep.lastStatusCode } : {}),
    ...(ep.lastTriggeredAt ? { lastTriggeredAt: ep.lastTriggeredAt.toISOString() } : {}),
  }));

  const res = await fetch('/api/admin/webhooks/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ endpoints: payload }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to sync webhook subscriptions to delivery worker.');
  }
  return (await res.json()) as { syncedCount: number; totalActiveEndpoints: number };
}

export async function sendWebhookTestPing(params: {
  endpointId?: string;
  name: string;
  url: string;
  signingSecret: string;
  eventType: WebhookEventType;
  customPayload?: Record<string, unknown>;
}): Promise<{ delivery: WebhookDeliveryRecord; liveTrace?: WebhookTestLiveTrace }> {
  const headers = await getRequiredAdminHeaders();
  const res = await fetch('/api/admin/webhooks/test', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    delivery?: ServerWebhookDeliveryDTO;
    liveTrace?: WebhookTestLiveTrace;
    error?: string;
  };
  if (!res.ok || !data.delivery) {
    throw new Error(data.error || 'Webhook test ping failed.');
  }
  return {
    delivery: mapDeliveryDtoToRecord(data.delivery),
    liveTrace: data.liveTrace,
  };
}

export async function triggerOutboundWebhookEvent(
  eventType: WebhookEventType,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    const token = await getOptionalIdToken();
    await fetch('/api/webhooks/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ eventType, data }),
    });
  } catch {
    // Non-blocking outbound telemetry: never fail customer checkout/lead submission
  }
}
