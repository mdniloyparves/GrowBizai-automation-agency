import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteWebhookEndpoint,
  fetchWebhookDeliveries,
  fetchWebhookEndpoints,
  recordWebhookDeliveryLog,
  rotateWebhookEndpointSecret,
  saveWebhookEndpoint,
  toggleWebhookEndpoint,
} from '../services/firestoreService';
import {
  CRM_WEBHOOK_PRESETS,
  WEBHOOK_EVENT_CATALOG,
  buildSampleWebhookData,
  fetchServerWebhookSnapshot,
  sendWebhookTestPing,
  syncWebhookEndpointsToServer,
  type CrmWebhookPreset,
  type WebhookTestLiveTrace,
} from '../services/webhookService';
import type {
  WebhookDeliveryRecord,
  WebhookEndpointRecord,
  WebhookEventType,
} from '../types/domain';

interface AdminWebhooksPanelProps {
  onCountChange?: (activeCount: number) => void;
}

const SUBSCRIPTION_EVENTS: WebhookEventType[] = [
  'subscription.activated',
  'subscription.cancelled',
  'subscription.expired',
  'subscription.status_changed',
];

const PURCHASE_EVENTS: WebhookEventType[] = [
  'saas.purchase.submitted',
  'saas.purchase.verified',
  'saas.trial.started',
];

const LEAD_EVENTS: WebhookEventType[] = ['lead.created', 'lead.crm_synced'];

export function AdminWebhooksPanel({ onCountChange }: AdminWebhooksPanelProps) {
  const [endpoints, setEndpoints] = useState<WebhookEndpointRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingWorker, setSyncingWorker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // One-time secret reveal banner on create or rotate
  const [revealedSecretInfo, setRevealedSecretInfo] = useState<{
    endpointName: string;
    secret: string;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState<WebhookEndpointRecord | null>(null);
  const [formName, setFormName] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formUrlPlaceholder, setFormUrlPlaceholder] = useState(
    'https://hooks.yourcrm.com/growbizai/subscriptions',
  );
  const [selectedCrmPresetId, setSelectedCrmPresetId] = useState<CrmWebhookPreset['id'] | null>(
    null,
  );
  const [formEvents, setFormEvents] = useState<WebhookEventType[]>([
    ...SUBSCRIPTION_EVENTS,
    ...PURCHASE_EVENTS,
    ...LEAD_EVENTS,
  ]);
  const [formActive, setFormActive] = useState(true);
  const [savingEndpoint, setSavingEndpoint] = useState(false);

  // Row interactive states
  const [busyEndpointId, setBusyEndpointId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [testEventByEndpoint, setTestEventByEndpoint] = useState<
    Record<string, WebhookEventType>
  >({});

  // Delivery audit filters & expandable payloads
  const [deliveryCategoryFilter, setDeliveryCategoryFilter] = useState<
    'ALL' | 'SUBSCRIPTIONS' | 'PURCHASES' | 'LEADS'
  >('ALL');
  const [expandedDeliveryId, setExpandedDeliveryId] = useState<string | null>(null);
  const [showVerifierSnippet, setShowVerifierSnippet] = useState(false);

  // Interactive Webhook Delivery Test Console state
  const [consoleTargetId, setConsoleTargetId] = useState<string>('custom');
  const [consoleCustomName, setConsoleCustomName] = useState('Ad-Hoc Test Receiver');
  const [consoleCustomUrl, setConsoleCustomUrl] = useState('https://');
  const [consoleEventType, setConsoleEventType] =
    useState<WebhookEventType>('subscription.activated');
  const [consolePayloadText, setConsolePayloadText] = useState<string>(() =>
    JSON.stringify(buildSampleWebhookData('subscription.activated', 'default'), null, 2),
  );
  const [consoleSending, setConsoleSending] = useState(false);
  const [consoleTrace, setConsoleTrace] = useState<WebhookTestLiveTrace | null>(null);
  const [consoleLastStatus, setConsoleLastStatus] = useState<'delivered' | 'failed' | null>(null);
  const [consoleServerError, setConsoleServerError] = useState<string | null>(null);
  const [copiedTraceField, setCopiedTraceField] = useState<'request' | 'response' | null>(null);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [firestoreEndpoints, firestoreDeliveries] = await Promise.all([
        fetchWebhookEndpoints(),
        fetchWebhookDeliveries().catch(() => []),
      ]);
      setEndpoints(firestoreEndpoints);
      onCountChange?.(firestoreEndpoints.filter((ep) => ep.isActive).length);
      if (firestoreEndpoints.length > 0) {
        setConsoleTargetId((prev) =>
          prev === 'custom' && firestoreEndpoints[0] ? firestoreEndpoints[0].id : prev,
        );
      }

      // Sync active endpoints to backend worker and pull live server deliveries
      await syncWebhookEndpointsToServer(firestoreEndpoints).catch(() => undefined);
      const serverSnap = await fetchServerWebhookSnapshot().catch(() => ({
        endpoints: [],
        deliveries: [],
      }));

      const mergedMap = new Map<string, WebhookDeliveryRecord>();
      for (const d of [...serverSnap.deliveries, ...firestoreDeliveries]) {
        if (!mergedMap.has(d.id)) {
          mergedMap.set(d.id, d);
        }
      }
      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
      setDeliveries(merged);

      // Update live counters from server endpoints where available
      if (serverSnap.endpoints.length > 0) {
        const serverById = new Map(serverSnap.endpoints.map((s) => [s.id, s]));
        setEndpoints((prev) =>
          prev.map((ep) => {
            const live = serverById.get(ep.id);
            if (!live) return ep;
            return {
              ...ep,
              successCount: Math.max(ep.successCount, live.successCount),
              failureCount: Math.max(ep.failureCount, live.failureCount),
              lastStatusCode: live.lastStatusCode ?? ep.lastStatusCode,
              lastTriggeredAt: live.lastTriggeredAt
                ? new Date(live.lastTriggeredAt)
                : ep.lastTriggeredAt,
            };
          }),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load webhook subscriptions.');
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const activeEndpointsCount = useMemo(
    () => endpoints.filter((ep) => ep.isActive).length,
    [endpoints],
  );

  const deliveryStats = useMemo(() => {
    const total = deliveries.length;
    const delivered = deliveries.filter((d) => d.status === 'delivered').length;
    const failed = total - delivered;
    const successRate = total > 0 ? Math.round((delivered / total) * 100) : 100;
    const avgLatency =
      total > 0
        ? Math.round(
            deliveries.reduce((sum, d) => sum + (d.durationMs ?? 0), 0) / total,
          )
        : 0;
    return { total, delivered, failed, successRate, avgLatency };
  }, [deliveries]);

  const filteredDeliveries = useMemo(() => {
    if (deliveryCategoryFilter === 'ALL') return deliveries;
    const list =
      deliveryCategoryFilter === 'SUBSCRIPTIONS'
        ? SUBSCRIPTION_EVENTS
        : deliveryCategoryFilter === 'PURCHASES'
          ? PURCHASE_EVENTS
          : LEAD_EVENTS;
    const targetSet = new Set<WebhookEventType>(list);
    return deliveries.filter((d) => targetSet.has(d.eventType));
  }, [deliveries, deliveryCategoryFilter]);

  const openCreateModal = () => {
    setEditingEndpoint(null);
    setFormName('');
    setFormUrl('https://');
    setFormUrlPlaceholder('https://hooks.yourcrm.com/growbizai/subscriptions');
    setSelectedCrmPresetId(null);
    setFormEvents([...SUBSCRIPTION_EVENTS, 'lead.crm_synced']);
    setFormActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (ep: WebhookEndpointRecord) => {
    setEditingEndpoint(ep);
    setFormName(ep.name);
    setFormUrl(ep.url);
    setFormUrlPlaceholder('https://hooks.yourcrm.com/growbizai/subscriptions');
    setSelectedCrmPresetId(null);
    setFormEvents(ep.events);
    setFormActive(ep.isActive);
    setError(null);
    setModalOpen(true);
  };

  const applyCrmPreset = (preset: CrmWebhookPreset) => {
    setSelectedCrmPresetId(preset.id);
    setFormUrlPlaceholder(preset.urlPlaceholder);
    const presetNames = new Set(CRM_WEBHOOK_PRESETS.map((p) => p.defaultName));
    if (!editingEndpoint && (!formName.trim() || presetNames.has(formName.trim()))) {
      setFormName(preset.defaultName);
    }
    setFormEvents([...preset.events]);
  };

  const toggleFormEvent = (eventId: WebhookEventType) => {
    setFormEvents((prev) =>
      prev.includes(eventId) ? prev.filter((item) => item !== eventId) : [...prev, eventId],
    );
  };

  const handleSaveEndpoint = async (e: FormEvent) => {
    e.preventDefault();
    if (formEvents.length === 0) {
      setError('Select at least one subscription status, purchase, or lead event.');
      return;
    }
    setSavingEndpoint(true);
    setError(null);
    setNotice(null);

    try {
      const result = await saveWebhookEndpoint(
        {
          id: editingEndpoint?.id,
          name: formName,
          url: formUrl,
          events: formEvents,
          isActive: formActive,
          signingSecret: editingEndpoint?.signingSecret,
        },
        Boolean(editingEndpoint),
      );

      setModalOpen(false);
      if (result.plainSecret) {
        setRevealedSecretInfo({
          endpointName: result.endpoint.name,
          secret: result.plainSecret,
        });
        setCopiedSecret(false);
      }

      const nextList = editingEndpoint
        ? endpoints.map((ep) => (ep.id === result.endpoint.id ? result.endpoint : ep))
        : [result.endpoint, ...endpoints];
      setEndpoints(nextList);
      onCountChange?.(nextList.filter((ep) => ep.isActive).length);

      await syncWebhookEndpointsToServer(nextList);
      setNotice(
        editingEndpoint
          ? `Updated webhook subscription "${result.endpoint.name}" and synced to dispatcher.`
          : `Created webhook subscription "${result.endpoint.name}" and synced to dispatcher.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save webhook endpoint.');
    } finally {
      setSavingEndpoint(false);
    }
  };

  const handleToggleEndpoint = async (ep: WebhookEndpointRecord) => {
    setBusyEndpointId(ep.id);
    setError(null);
    try {
      const updated = await toggleWebhookEndpoint(ep, !ep.isActive);
      const nextList = endpoints.map((item) => (item.id === ep.id ? updated : item));
      setEndpoints(nextList);
      onCountChange?.(nextList.filter((item) => item.isActive).length);
      await syncWebhookEndpointsToServer(nextList);
      setNotice(
        `${updated.name} is now ${updated.isActive ? 'active and receiving events' : 'paused'}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle webhook state.');
    } finally {
      setBusyEndpointId(null);
    }
  };

  const handleRotateSecret = async (ep: WebhookEndpointRecord) => {
    setBusyEndpointId(ep.id);
    setError(null);
    try {
      const { endpoint: updated, plainSecret } = await rotateWebhookEndpointSecret(ep);
      const nextList = endpoints.map((item) => (item.id === ep.id ? updated : item));
      setEndpoints(nextList);
      setRevealedSecretInfo({
        endpointName: updated.name,
        secret: plainSecret,
      });
      setCopiedSecret(false);
      await syncWebhookEndpointsToServer(nextList);
      setNotice(`Rotated HMAC-SHA256 signing secret for "${updated.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rotate signing secret.');
    } finally {
      setBusyEndpointId(null);
    }
  };

  const handleDeleteEndpoint = async (ep: WebhookEndpointRecord) => {
    setBusyEndpointId(ep.id);
    setError(null);
    try {
      await deleteWebhookEndpoint(ep.id);
      const nextList = endpoints.filter((item) => item.id !== ep.id);
      setEndpoints(nextList);
      onCountChange?.(nextList.filter((item) => item.isActive).length);
      setConfirmDeleteId(null);
      await syncWebhookEndpointsToServer(nextList).catch(() => undefined);
      setNotice(`Removed webhook subscription "${ep.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete webhook subscription.');
    } finally {
      setBusyEndpointId(null);
    }
  };

  const parsedConsolePayload = useMemo<{
    valid: boolean;
    value?: Record<string, unknown>;
    error?: string;
  }>(() => {
    try {
      const parsed = JSON.parse(consolePayloadText) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { valid: false, error: 'Payload root must be a valid JSON object ({ ... }).' };
      }
      return { valid: true, value: parsed as Record<string, unknown> };
    } catch (err) {
      return {
        valid: false,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
      };
    }
  }, [consolePayloadText]);

  const selectedConsoleEndpoint = useMemo(
    () => endpoints.find((ep) => ep.id === consoleTargetId) ?? null,
    [endpoints, consoleTargetId],
  );

  const handleConsoleEventChange = (nextEvent: WebhookEventType) => {
    setConsoleEventType(nextEvent);
    setConsolePayloadText(
      JSON.stringify(
        buildSampleWebhookData(
          nextEvent,
          nextEvent === 'saas.purchase.submitted' ? 'lifetime' : 'default',
        ),
        null,
        2,
      ),
    );
  };

  const applyConsolePreset = (preset: 'reset' | 'lifetime' | 'crm_sync') => {
    if (preset === 'lifetime') {
      setConsoleEventType('saas.purchase.submitted');
      setConsolePayloadText(
        JSON.stringify(buildSampleWebhookData('saas.purchase.submitted', 'lifetime'), null, 2),
      );
      return;
    }
    if (preset === 'crm_sync') {
      setConsoleEventType('lead.crm_synced');
      setConsolePayloadText(
        JSON.stringify(buildSampleWebhookData('lead.crm_synced', 'default'), null, 2),
      );
      return;
    }
    setConsolePayloadText(
      JSON.stringify(
        buildSampleWebhookData(
          consoleEventType,
          consoleEventType === 'saas.purchase.submitted' ? 'lifetime' : 'default',
        ),
        null,
        2,
      ),
    );
  };

  const formatConsolePayloadJson = () => {
    if (!parsedConsolePayload.valid || !parsedConsolePayload.value) return;
    setConsolePayloadText(JSON.stringify(parsedConsolePayload.value, null, 2));
  };

  const loadEndpointIntoConsole = (ep: WebhookEndpointRecord) => {
    const preferredEvent = testEventByEndpoint[ep.id] ?? ep.events[0] ?? 'saas.purchase.submitted';
    setConsoleTargetId(ep.id);
    setConsoleEventType(preferredEvent);
    setConsolePayloadText(
      JSON.stringify(
        buildSampleWebhookData(
          preferredEvent,
          preferredEvent === 'saas.purchase.submitted' ? 'lifetime' : 'default',
        ),
        null,
        2,
      ),
    );
    setConsoleServerError(null);
    const el = document.getElementById('webhook-test-console');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDispatchConsoleTest = async () => {
    if (!parsedConsolePayload.valid || !parsedConsolePayload.value) {
      setConsoleServerError(parsedConsolePayload.error ?? 'Fix JSON syntax before dispatching.');
      return;
    }

    const usingCustom = consoleTargetId === 'custom' || !selectedConsoleEndpoint;
    const targetUrl = usingCustom ? consoleCustomUrl.trim() : selectedConsoleEndpoint.url;
    const targetName = usingCustom
      ? consoleCustomName.trim() || 'Ad-Hoc Test Receiver'
      : selectedConsoleEndpoint.name;

    if (!targetUrl || targetUrl === 'https://') {
      setConsoleServerError('Enter a valid public https:// destination URL to dispatch a test ping.');
      return;
    }

    setConsoleSending(true);
    setConsoleServerError(null);
    setError(null);
    setNotice(null);

    try {
      const { delivery, liveTrace } = await sendWebhookTestPing({
        endpointId: usingCustom ? 'wh_console_adhoc' : selectedConsoleEndpoint.id,
        name: targetName,
        url: targetUrl,
        signingSecret: usingCustom
          ? 'whsec_test_console_ad_hoc_signing_key'
          : selectedConsoleEndpoint.signingSecret,
        eventType: consoleEventType,
        customPayload: parsedConsolePayload.value,
      });

      if (liveTrace) {
        setConsoleTrace(liveTrace);
      }
      setConsoleLastStatus(delivery.status);

      setDeliveries((prev) => [delivery, ...prev]);
      await recordWebhookDeliveryLog(delivery).catch(() => undefined);

      if (!usingCustom && selectedConsoleEndpoint) {
        setEndpoints((prev) =>
          prev.map((item) =>
            item.id === selectedConsoleEndpoint.id
              ? {
                  ...item,
                  lastStatusCode: delivery.httpStatus ?? item.lastStatusCode,
                  lastTriggeredAt: delivery.createdAt,
                  successCount:
                    delivery.status === 'delivered' ? item.successCount + 1 : item.successCount,
                  failureCount:
                    delivery.status === 'failed' ? item.failureCount + 1 : item.failureCount,
                }
              : item,
          ),
        );
      }

      if (delivery.status === 'delivered') {
        setNotice(
          `Test console delivered "${consoleEventType}" to ${targetName} (HTTP ${delivery.httpStatus ?? 200} · ${delivery.durationMs ?? 0}ms).`,
        );
      } else {
        setConsoleServerError(
          delivery.errorMessage || `Receiver responded with HTTP ${delivery.httpStatus ?? 'error'}.`,
        );
      }
    } catch (err) {
      setConsoleServerError(
        err instanceof Error ? err.message : 'Unable to execute webhook test request.',
      );
      setConsoleLastStatus('failed');
    } finally {
      setConsoleSending(false);
    }
  };

  const copyTraceContent = async (kind: 'request' | 'response', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedTraceField(kind);
      setTimeout(() => setCopiedTraceField(null), 1800);
    } catch {
      setError('Unable to copy trace snippet to clipboard.');
    }
  };

  const handleSendTestPing = async (ep: WebhookEndpointRecord) => {
    const selectedEvent = testEventByEndpoint[ep.id] ?? ep.events[0] ?? 'saas.purchase.submitted';
    setBusyEndpointId(ep.id);
    setError(null);
    setNotice(null);
    setConsoleServerError(null);

    try {
      const { delivery, liveTrace } = await sendWebhookTestPing({
        endpointId: ep.id,
        name: ep.name,
        url: ep.url,
        signingSecret: ep.signingSecret,
        eventType: selectedEvent,
      });

      if (liveTrace) {
        setConsoleTargetId(ep.id);
        setConsoleEventType(selectedEvent);
        setConsoleTrace(liveTrace);
        setConsoleLastStatus(delivery.status);
      }

      setDeliveries((prev) => [delivery, ...prev]);
      await recordWebhookDeliveryLog(delivery).catch(() => undefined);
      setEndpoints((prev) =>
        prev.map((item) =>
          item.id === ep.id
            ? {
                ...item,
                lastStatusCode: delivery.httpStatus ?? item.lastStatusCode,
                lastTriggeredAt: delivery.createdAt,
                successCount:
                  delivery.status === 'delivered' ? item.successCount + 1 : item.successCount,
                failureCount:
                  delivery.status === 'failed' ? item.failureCount + 1 : item.failureCount,
              }
            : item,
        ),
      );

      if (delivery.status === 'delivered') {
        setNotice(
          `Test event "${selectedEvent}" delivered to ${ep.name} (HTTP ${delivery.httpStatus ?? 200} · ${delivery.durationMs ?? 0}ms). Inspect full headers & body in the Test Console below.`,
        );
      } else {
        setError(
          `Test ping to ${ep.name} failed: ${delivery.errorMessage || `HTTP ${delivery.httpStatus ?? 'error'}`}`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch test webhook.');
    } finally {
      setBusyEndpointId(null);
    }
  };

  const handleManualSyncWorker = async () => {
    setSyncingWorker(true);
    setError(null);
    try {
      const res = await syncWebhookEndpointsToServer(endpoints);
      await loadWebhooks();
      setNotice(
        `Synchronized ${res.syncedCount} webhook configurations (${res.totalActiveEndpoints} active) with live delivery worker.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync worker.');
    } finally {
      setSyncingWorker(false);
    }
  };

  const copySecretValue = async (secret: string) => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setError('Unable to copy secret automatically. Copy it manually from the box.');
    }
  };

  return (
    <section className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#10B981] mb-1">
            <Webhook className="w-3.5 h-3.5" />
            <span>Real-Time Event Streams</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            Outbound Webhooks &amp; Event Subscriptions
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1 max-w-2xl">
            Stream HMAC-SHA256 signed HTTPS notifications in real time whenever SaaS product
            purchases are submitted or verified, trials start, or leads sync to HubSpot &amp; Salesforce.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading || syncingWorker}
            onClick={() => void handleManualSyncWorker()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || syncingWorker ? 'animate-spin' : ''}`} />
            {syncingWorker ? 'Syncing Worker...' : 'Sync & Refresh'}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Webhook Endpoint
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5 border border-[#10B981]/25">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Active Subscriptions</p>
            <Webhook className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {activeEndpointsCount}{' '}
            <span className="text-sm font-normal text-[#94A3B8]">/ {endpoints.length}</span>
          </p>
          <p className="text-[11px] text-[#10B981] mt-1">HTTPS endpoints armed</p>
        </div>

        <div className="glass-card rounded-xl p-5 border border-slate-800/80">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Recorded Dispatches</p>
            <Activity className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {deliveryStats.total}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            {deliveryStats.delivered} ok · {deliveryStats.failed} failed
          </p>
        </div>

        <div className="glass-card rounded-xl p-5 border border-slate-800/80">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Delivery Success Rate</p>
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {deliveryStats.successRate}%
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Avg latency {deliveryStats.avgLatency}ms
          </p>
        </div>

        <div className="glass-card rounded-xl p-5 border border-slate-800/80">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#94A3B8]">Signature Protocol</p>
            <KeyRound className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <p className="font-mono text-lg font-bold text-white mt-2">HMAC-SHA256</p>
          <button
            type="button"
            onClick={() => setShowVerifierSnippet((prev) => !prev)}
            className="text-[11px] text-[#FBBF24] hover:text-[#FDE68A] underline mt-1 text-left"
          >
            {showVerifierSnippet ? 'Hide verification snippet' : 'View signature header spec'}
          </button>
        </div>
      </div>

      {/* Signature Verification Spec Drawer */}
      {showVerifierSnippet && (
        <div className="glass-card rounded-xl p-5 border border-[#FBBF24]/30 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Verifying <code className="font-mono text-[#FBBF24]">X-GrowBiz-Signature</code> on
                Your Receiver
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Every request includes <code className="font-mono">X-GrowBiz-Timestamp</code>,{' '}
                <code className="font-mono">X-GrowBiz-Event</code>,{' '}
                <code className="font-mono">X-GrowBiz-Delivery</code>, and{' '}
                <code className="font-mono">X-GrowBiz-Signature: t=&lt;ts&gt;,v1=&lt;hex&gt;</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowVerifierSnippet(false)}
              className="text-xs text-[#94A3B8] hover:text-white"
            >
              Close
            </button>
          </div>
          <pre className="p-3.5 rounded-lg bg-[#040814] border border-slate-800 text-[11px] font-mono text-emerald-200 overflow-x-auto leading-relaxed">
{`import crypto from 'node:crypto';

const ts = req.headers['x-growbiz-timestamp'];
const sigHeader = req.headers['x-growbiz-signature']; // "t=...,v1=..."
const expected = crypto
  .createHmac('sha256', process.env.GROWBIZ_WEBHOOK_SECRET)
  .update(\`\${ts}.\${rawBodyString}\`)
  .digest('hex');`}
          </pre>
        </div>
      )}

      {/* One-time Signing Secret Banner */}
      {revealedSecretInfo && (
        <div className="rounded-xl p-5 bg-[#10B981]/10 border border-[#10B981]/40 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#10B981] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Signing Secret for {revealedSecretInfo.endpointName}
              </p>
              <p className="text-xs text-slate-200">
                Store this signing secret in your webhook receiver environment. Future edits will
                display only the masked suffix.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRevealedSecretInfo(null)}
              className="p-1 text-slate-300 hover:text-white"
              aria-label="Dismiss secret notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <code className="flex-1 px-3 py-2 rounded-lg bg-[#040814] border border-slate-800 font-mono text-xs text-[#FBBF24] break-all">
              {revealedSecretInfo.secret}
            </code>
            <button
              type="button"
              onClick={() => void copySecretValue(revealedSecretInfo.secret)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0"
            >
              {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSecret ? 'Copied Secret' : 'Copy Secret'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-4 rounded-lg bg-[#10B981]/10 border border-[#10B981]/35 text-xs text-[#10B981] flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-200 hover:text-white shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Interactive Webhook Delivery Test Console */}
      <div
        id="webhook-test-console"
        className="glass-card rounded-xl border border-cyan-500/25 overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#050C1D]/70">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
              <Terminal className="w-3.5 h-3.5" />
              <span>Interactive Delivery Debugger</span>
            </div>
            <h3 className="font-display text-base sm:text-lg font-semibold text-white mt-0.5">
              Webhook Delivery Test Console
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Compose or customize a signed event payload, trigger an outbound test ping, and inspect
              live HTTP status codes, response headers, and receiver body output.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyConsolePreset('lifetime')}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-slate-700 text-emerald-300 hover:border-[#10B981]/60 bg-[#040814]"
            >
              Preset: $599 Lifetime Purchase
            </button>
            <button
              type="button"
              onClick={() => applyConsolePreset('crm_sync')}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-slate-700 text-amber-300 hover:border-[#FBBF24]/60 bg-[#040814]"
            >
              Preset: HubSpot &amp; Salesforce Sync
            </button>
            <button
              type="button"
              onClick={() => applyConsolePreset('reset')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md btn-secondary-glass"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Sample
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Builder Controls */}
          <div className="xl:col-span-5 space-y-4">
            <div>
              <label
                htmlFor="console-target-select"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Target Webhook Endpoint
              </label>
              <select
                id="console-target-select"
                value={consoleTargetId}
                onChange={(e) => {
                  setConsoleTargetId(e.target.value);
                  setConsoleServerError(null);
                }}
                className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
              >
                {endpoints.map((ep) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.name} ({ep.url})
                  </option>
                ))}
                <option value="custom">Custom HTTPS Target URL (Ad-hoc test)</option>
              </select>
            </div>

            {consoleTargetId === 'custom' || !selectedConsoleEndpoint ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label
                    htmlFor="console-custom-name"
                    className="block text-[11px] font-medium text-[#94A3B8] mb-1"
                  >
                    Target Label
                  </label>
                  <input
                    id="console-custom-name"
                    type="text"
                    maxLength={80}
                    value={consoleCustomName}
                    onChange={(e) => setConsoleCustomName(e.target.value)}
                    placeholder="Staging Receiver"
                    className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="console-custom-url"
                    className="block text-[11px] font-medium text-[#94A3B8] mb-1"
                  >
                    Public HTTPS Destination URL
                  </label>
                  <input
                    id="console-custom-url"
                    type="url"
                    value={consoleCustomUrl}
                    onChange={(e) => setConsoleCustomUrl(e.target.value)}
                    placeholder="https://webhook.site/your-unique-id"
                    className="w-full px-3 py-2 text-xs font-mono input-obsidian rounded-lg"
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#040814] border border-slate-800/90 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#94A3B8]">Destination</span>
                  <span className="font-mono text-slate-300">{selectedConsoleEndpoint.maskedSecret}</span>
                </div>
                <p className="font-mono text-xs text-cyan-300 break-all">
                  {selectedConsoleEndpoint.url}
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="console-event-select"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Event Type
              </label>
              <select
                id="console-event-select"
                value={consoleEventType}
                onChange={(e) => handleConsoleEventChange(e.target.value as WebhookEventType)}
                className="w-full px-3 py-2 text-xs font-mono input-obsidian rounded-lg"
              >
                {WEBHOOK_EVENT_CATALOG.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.id} — {evt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="console-payload-editor"
                  className="text-xs font-medium text-slate-300"
                >
                  JSON <code className="font-mono text-cyan-300">data</code> Payload
                </label>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[11px] font-mono ${
                      parsedConsolePayload.valid ? 'text-[#10B981]' : 'text-rose-400'
                    }`}
                  >
                    {parsedConsolePayload.valid ? 'Valid JSON object' : 'Invalid JSON'}
                  </span>
                  <button
                    type="button"
                    disabled={!parsedConsolePayload.valid}
                    onClick={formatConsolePayloadJson}
                    className="text-[11px] text-[#94A3B8] hover:text-white disabled:opacity-40"
                  >
                    Format
                  </button>
                </div>
              </div>
              <textarea
                id="console-payload-editor"
                rows={11}
                spellCheck={false}
                value={consolePayloadText}
                onChange={(e) => setConsolePayloadText(e.target.value)}
                className={`w-full px-3.5 py-2.5 text-xs font-mono leading-relaxed rounded-lg input-obsidian resize-y ${
                  parsedConsolePayload.valid
                    ? 'border-slate-800'
                    : 'border-rose-500/70 focus:border-rose-400'
                }`}
              />
              {!parsedConsolePayload.valid && parsedConsolePayload.error && (
                <p className="text-[11px] text-rose-400 mt-1 font-mono">
                  {parsedConsolePayload.error}
                </p>
              )}
            </div>

            {consoleServerError && (
              <div className="p-3 rounded-lg bg-rose-950/35 border border-rose-800/60 text-xs text-rose-300">
                {consoleServerError}
              </div>
            )}

            <button
              type="button"
              disabled={consoleSending || !parsedConsolePayload.valid}
              onClick={() => void handleDispatchConsoleTest()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-primary-glow rounded-lg disabled:opacity-50"
            >
              <Send className={`w-3.5 h-3.5 ${consoleSending ? 'animate-pulse' : ''}`} />
              {consoleSending ? 'Dispatching Signed Test Ping...' : 'Send Test Payload & Inspect Response'}
            </button>
          </div>

          {/* Right Live HTTP Response Inspector */}
          <div className="xl:col-span-7 flex flex-col rounded-xl bg-[#040814] border border-slate-800/90 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#060E22]">
              <span className="text-xs font-semibold text-white">
                Live HTTP Delivery &amp; Response Inspector
              </span>
              {consoleTrace ? (
                <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs">
                  {typeof consoleTrace.responseStatus === 'number' ? (
                    <span
                      className={`px-2 py-0.5 rounded border font-semibold ${
                        consoleTrace.responseStatus >= 200 && consoleTrace.responseStatus < 300
                          ? 'border-[#10B981]/45 bg-[#10B981]/15 text-[#10B981]'
                          : 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      HTTP {consoleTrace.responseStatus}
                      {consoleTrace.responseStatusText
                        ? ` ${consoleTrace.responseStatusText}`
                        : ''}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded border border-rose-500/45 bg-rose-500/15 text-rose-300 font-semibold">
                      {consoleLastStatus === 'failed' ? 'DELIVERY BLOCKED / ERROR' : 'NO RESPONSE'}
                    </span>
                  )}
                  <span className="text-slate-300">{consoleTrace.durationMs}ms</span>
                  <span className="text-[#94A3B8] text-[11px]">{consoleTrace.deliveryId}</span>
                </div>
              ) : (
                <span className="text-[11px] font-mono text-[#94A3B8]">Awaiting test ping</span>
              )}
            </div>

            {!consoleTrace ? (
              <div className="flex-1 min-h-[340px] p-8 flex flex-col items-center justify-center text-center space-y-2.5">
                <Terminal className="w-8 h-8 text-cyan-400/60" />
                <p className="text-sm font-medium text-slate-200">
                  No test payload dispatched in this session yet
                </p>
                <p className="text-xs text-[#94A3B8] max-w-md">
                  Select a target endpoint or enter a public <code className="text-cyan-300">https://</code>{' '}
                  receiver URL, adjust the JSON payload on the left, and click{' '}
                  <strong className="text-white">Send Test Payload &amp; Inspect Response</strong>.
                </p>
              </div>
            ) : (
              <div className="p-4 space-y-4 overflow-y-auto max-h-[540px]">
                {consoleTrace.networkError && (
                  <div className="p-3 rounded-lg bg-rose-950/35 border border-rose-800/60 text-xs text-rose-200 font-mono">
                    {consoleTrace.networkError}
                  </div>
                )}

                {/* Response Headers & Live Body */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      Live Receiver Response
                    </p>
                    {consoleTrace.responseBody && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyTraceContent('response', consoleTrace.responseBody)
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white"
                      >
                        {copiedTraceField === 'response' ? (
                          <Check className="w-3 h-3 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedTraceField === 'response' ? 'Copied' : 'Copy Body'}
                      </button>
                    )}
                  </div>

                  {Object.keys(consoleTrace.responseHeaders).length > 0 && (
                    <div className="rounded-lg border border-slate-800/90 bg-[#050C1D]/70 p-2.5 space-y-1 max-h-36 overflow-y-auto">
                      {Object.entries(consoleTrace.responseHeaders).map(([k, v]) => (
                        <div
                          key={k}
                          className="grid grid-cols-12 gap-2 font-mono text-[11px] leading-snug"
                        >
                          <span className="col-span-4 text-slate-400 truncate">{k}</span>
                          <span className="col-span-8 text-slate-200 break-all">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-800 bg-[#02050D] p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-mono text-[#94A3B8]">RESPONSE BODY</span>
                      {consoleTrace.responseTruncated && (
                        <span className="text-[10px] font-mono text-amber-300">
                          Truncated to 4,000 chars
                        </span>
                      )}
                    </div>
                    <pre className="text-[11px] font-mono text-slate-200 whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
                      {consoleTrace.responseBody
                        ? (() => {
                            try {
                              return JSON.stringify(JSON.parse(consoleTrace.responseBody), null, 2);
                            } catch {
                              return consoleTrace.responseBody;
                            }
                          })()
                        : '(Empty response body)'}
                    </pre>
                  </div>
                </div>

                {/* Signed Outbound Request Headers & Envelope */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                      Signed Outbound Request
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyTraceContent('request', consoleTrace.requestBody)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white"
                    >
                      {copiedTraceField === 'request' ? (
                        <Check className="w-3 h-3 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedTraceField === 'request' ? 'Copied' : 'Copy Envelope'}
                    </button>
                  </div>

                  <div className="rounded-lg border border-slate-800/90 bg-[#050C1D]/70 p-2.5 space-y-1">
                    {Object.entries(consoleTrace.requestHeaders).map(([k, v]) => (
                      <div
                        key={k}
                        className="grid grid-cols-12 gap-2 font-mono text-[11px] leading-snug"
                      >
                        <span className="col-span-4 text-emerald-300/90 truncate">{k}</span>
                        <span className="col-span-8 text-slate-300 break-all">{v}</span>
                      </div>
                    ))}
                  </div>

                  <pre className="rounded-lg border border-slate-800 bg-[#02050D] p-3 text-[11px] font-mono text-emerald-100/90 whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
                    {(() => {
                      try {
                        return JSON.stringify(JSON.parse(consoleTrace.requestBody), null, 2);
                      } catch {
                        return consoleTrace.requestBody;
                      }
                    })()}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subscribed Webhook Endpoints */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">
            Configured Webhook Endpoints
          </h3>
          <span className="text-xs font-mono text-[#94A3B8]">
            {endpoints.length} {endpoints.length === 1 ? 'subscription' : 'subscriptions'}
          </span>
        </div>

        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                  <th className="py-3 px-4 font-medium">Endpoint &amp; Destination URL</th>
                  <th className="py-3 px-4 font-medium">Subscribed Events</th>
                  <th className="py-3 px-4 font-medium">Signing Key</th>
                  <th className="py-3 px-4 font-medium">Status &amp; Health</th>
                  <th className="py-3 px-4 font-medium text-right">Actions &amp; Test Ping</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {loading && endpoints.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-xs text-[#94A3B8]">
                      Loading configured webhook subscriptions...
                    </td>
                  </tr>
                ) : endpoints.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center space-y-3">
                      <p className="text-sm text-white font-medium">
                        No outbound webhook endpoints configured yet.
                      </p>
                      <p className="text-xs text-[#94A3B8] max-w-lg mx-auto">
                        Add an HTTPS endpoint (Zapier, Make, n8n, or your custom backend) to
                        receive signed real-time events for SaaS purchases and CRM lead syncs.
                      </p>
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
                      >
                        <Plus className="w-4 h-4" />
                        Create First Webhook Subscription
                      </button>
                    </td>
                  </tr>
                ) : (
                  endpoints.map((ep) => {
                    const isBusy = busyEndpointId === ep.id;
                    const selectedTestEvent =
                      testEventByEndpoint[ep.id] ?? ep.events[0] ?? 'saas.purchase.submitted';
                    return (
                      <tr key={ep.id} className="hover:bg-white/[0.02] transition-colors align-top">
                        <td className="py-4 px-4">
                          <p className="font-semibold text-white">{ep.name}</p>
                          <p className="font-mono text-xs text-cyan-300 mt-0.5 break-all max-w-xs">
                            {ep.url}
                          </p>
                        </td>

                        <td className="py-4 px-4">
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {ep.events.map((evt) => (
                              <span
                                key={evt}
                                className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                                  evt.startsWith('subscription.')
                                    ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                                    : evt.startsWith('saas.')
                                      ? 'border-[#10B981]/35 bg-[#10B981]/10 text-emerald-200'
                                      : 'border-[#FBBF24]/35 bg-[#FBBF24]/10 text-amber-200'
                                }`}
                              >
                                {evt}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <p className="font-mono text-xs text-slate-300">{ep.maskedSecret}</p>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRotateSecret(ep)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#FBBF24] mt-1 disabled:opacity-50"
                          >
                            <KeyRound className="w-3 h-3" />
                            Rotate key
                          </button>
                        </td>

                        <td className="py-4 px-4 text-xs">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleEndpoint(ep)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium transition-colors ${
                              ep.isActive
                                ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20'
                                : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
                            }`}
                          >
                            {ep.isActive ? (
                              <>
                                <PlayCircle className="w-3.5 h-3.5" />
                                Active
                              </>
                            ) : (
                              <>
                                <PauseCircle className="w-3.5 h-3.5" />
                                Paused
                              </>
                            )}
                          </button>
                          <p className="font-mono tabular-nums text-[11px] text-[#94A3B8] mt-1.5">
                            {ep.successCount} ok · {ep.failureCount} err
                            {typeof ep.lastStatusCode === 'number'
                              ? ` · HTTP ${ep.lastStatusCode}`
                              : ''}
                          </p>
                        </td>

                        <td className="py-4 px-4 text-right">
                          <div className="inline-flex flex-col items-end gap-2">
                            <div className="inline-flex items-center gap-1.5">
                              <select
                                aria-label={`Select test event for ${ep.name}`}
                                value={selectedTestEvent}
                                onChange={(e) =>
                                  setTestEventByEndpoint((prev) => ({
                                    ...prev,
                                    [ep.id]: e.target.value as WebhookEventType,
                                  }))
                                }
                                className="px-2 py-1 text-[11px] font-mono input-obsidian rounded-md"
                              >
                                {WEBHOOK_EVENT_CATALOG.map((evt) => (
                                  <option key={evt.id} value={evt.id}>
                                    {evt.id}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSendTestPing(ep)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-cyan-500/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 whitespace-nowrap"
                              >
                                <Send className="w-3 h-3" />
                                Test Ping
                              </button>
                            </div>

                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => loadEndpointIntoConsole(ep)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs btn-secondary-glass rounded-md"
                              >
                                <Terminal className="w-3 h-3" />
                                Console
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditModal(ep)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs btn-secondary-glass rounded-md"
                              >
                                <Pencil className="w-3 h-3" />
                                Edit
                              </button>
                              {confirmDeleteId === ep.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteEndpoint(ep)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-md"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 text-xs text-slate-400 hover:text-white"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(ep.id)}
                                  aria-label={`Delete webhook ${ep.name}`}
                                  className="p-1.5 text-rose-400 hover:text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Delivery Audit Log */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Recent Outbound Delivery Log
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Inspect HTTP delivery outcomes, response latency, and signed event envelopes.
            </p>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 glass-card rounded-lg w-fit">
            {(
              [
                { id: 'ALL', label: 'All Events' },
                { id: 'SUBSCRIPTIONS', label: 'Subscription Status' },
                { id: 'PURCHASES', label: 'SaaS Purchases' },
                { id: 'LEADS', label: 'Leads & CRM Sync' },
              ] as const
            ).map((filterItem) => (
              <button
                key={filterItem.id}
                type="button"
                onClick={() => setDeliveryCategoryFilter(filterItem.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  deliveryCategoryFilter === filterItem.id
                    ? 'btn-primary-glow'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {filterItem.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                  <th className="py-3 px-4 font-medium">Event &amp; Mode</th>
                  <th className="py-3 px-4 font-medium">Target Endpoint</th>
                  <th className="py-3 px-4 font-medium">Delivery Status</th>
                  <th className="py-3 px-4 font-medium">Latency</th>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium text-right">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredDeliveries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-[#94A3B8]">
                      No webhook deliveries recorded for this filter yet. Run a Test Ping or
                      submit a SaaS checkout / CRM sync to inspect live deliveries.
                    </td>
                  </tr>
                ) : (
                  filteredDeliveries.slice(0, 50).map((d) => {
                    const isExpanded = expandedDeliveryId === d.id;
                    return (
                      <tr key={d.id} className="hover:bg-white/[0.02] transition-colors align-top">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-white font-medium">
                              {d.eventType}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                                d.isTest
                                  ? 'border-amber-500/35 text-amber-300 bg-amber-500/10'
                                  : 'border-emerald-500/35 text-emerald-300 bg-emerald-500/10'
                              }`}
                            >
                              {d.isTest ? 'TEST' : 'LIVE'}
                            </span>
                          </div>
                          {isExpanded && (
                            <div className="mt-3 p-3 rounded-lg bg-[#040814] border border-slate-800 font-mono text-[11px] text-slate-300 max-w-2xl overflow-x-auto">
                              <pre className="whitespace-pre-wrap break-all">
                                {(() => {
                                  try {
                                    return JSON.stringify(JSON.parse(d.payloadPreview), null, 2);
                                  } catch {
                                    return d.payloadPreview;
                                  }
                                })()}
                              </pre>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-200 font-medium">{d.endpointName}</p>
                          <p className="font-mono text-[11px] text-[#94A3B8] truncate max-w-[220px]">
                            {d.endpointUrl}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          {d.status === 'delivered' ? (
                            <span className="inline-flex items-center gap-1 text-[#10B981] font-mono font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              HTTP {d.httpStatus ?? 200}
                            </span>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 text-rose-400 font-mono font-medium">
                                <XCircle className="w-3.5 h-3.5" />
                                {d.httpStatus ? `HTTP ${d.httpStatus}` : 'Failed'}
                              </span>
                              {d.errorMessage && (
                                <p className="text-[11px] text-rose-300/90 mt-0.5 max-w-xs">
                                  {d.errorMessage}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[#94A3B8]">
                          {typeof d.durationMs === 'number' ? `${d.durationMs}ms` : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                          {d.createdAt.toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDeliveryId((prev) => (prev === d.id ? null : d.id))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md btn-secondary-glass text-[11px]"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3 h-3" />
                                Hide
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3 h-3" />
                                Inspect
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create / Edit Webhook Endpoint Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl glass-modal rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingEndpoint ? 'Edit Webhook Subscription' : 'New Outbound Webhook Endpoint'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEndpoint} className="p-6 space-y-5 overflow-y-auto">
              {/* Third-Party CRM Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">
                    Third-Party CRM Quick Presets
                  </label>
                  <span className="text-[11px] text-[#94A3B8]">
                    Prefills events &amp; URL format
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CRM_WEBHOOK_PRESETS.map((preset) => {
                    const active = selectedCrmPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyCrmPreset(preset)}
                        className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                          active
                            ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-[#050C1D]/60 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                        title={preset.description}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                {selectedCrmPresetId && (
                  <p className="text-[11px] text-cyan-300/90">
                    {CRM_WEBHOOK_PRESETS.find((p) => p.id === selectedCrmPresetId)?.description}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Subscription Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. HubSpot Subscription Sync"
                  className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  HTTPS Destination URL *
                </label>
                <input
                  type="url"
                  required
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder={formUrlPlaceholder}
                  className="w-full px-3.5 py-2 text-sm input-obsidian rounded-lg font-mono"
                />
                <p className="text-[11px] text-[#94A3B8] mt-1">
                  Must use a public <code className="text-emerald-300">https://</code> domain.
                  Localhost and private network IPs are automatically blocked.
                </p>
              </div>

              {/* Event Presets */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">
                    Subscribed Real-Time Events *
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setFormEvents([...SUBSCRIPTION_EVENTS, ...PURCHASE_EVENTS, ...LEAD_EVENTS])
                      }
                      className="px-2 py-1 text-[11px] rounded border border-slate-700 text-slate-200 hover:border-[#10B981]/60"
                    >
                      All Events
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormEvents([...SUBSCRIPTION_EVENTS])}
                      className="px-2 py-1 text-[11px] rounded border border-slate-700 text-cyan-300 hover:border-cyan-400/60"
                    >
                      Subscription Status
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormEvents([...PURCHASE_EVENTS])}
                      className="px-2 py-1 text-[11px] rounded border border-slate-700 text-emerald-300 hover:border-[#10B981]/60"
                    >
                      SaaS Purchases
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormEvents([...LEAD_EVENTS])}
                      className="px-2 py-1 text-[11px] rounded border border-slate-700 text-amber-300 hover:border-[#FBBF24]/60"
                    >
                      Leads &amp; CRM Sync
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {WEBHOOK_EVENT_CATALOG.map((evt) => {
                    const checked = formEvents.includes(evt.id);
                    return (
                      <label
                        key={evt.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#10B981]/50 bg-[#10B981]/10'
                            : 'border-slate-800 bg-[#050C1D]/60 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFormEvent(evt.id)}
                          className="mt-0.5 rounded border-slate-700 bg-[#051028] text-[#10B981]"
                        />
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-white">{evt.label}</span>
                            <code className="text-[11px] font-mono text-cyan-300">{evt.id}</code>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                            {evt.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="rounded border-slate-700 bg-[#051028] text-[#10B981]"
                />
                <span>Enable endpoint immediately upon saving</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEndpoint}
                  className="px-5 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingEndpoint
                    ? 'Saving & Syncing...'
                    : editingEndpoint
                      ? 'Save Changes'
                      : 'Create Webhook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
