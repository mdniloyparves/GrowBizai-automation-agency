import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Gauge,
  Pause,
  Play,
  RefreshCw,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  WORKFLOW_CATEGORIES,
  type WorkflowCategory,
  type WorkflowCategoryStats,
  type WorkflowExecutionRecord,
  type WorkflowTelemetrySnapshot,
  type WorkflowTelemetryWsMessage,
  type WorkflowTimeBucket,
} from '../types/telemetry';

type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';
type CategoryFilter = 'ALL' | WorkflowCategory;

interface WorkflowPerformanceDashboardProps {
  variant?: 'section' | 'embedded';
  sectionId?: string;
  onExploreAdmin?: () => void;
}

const FILTER_OPTIONS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'All Workflows' },
  { id: 'CRM Sync', label: 'CRM Sync' },
  { id: 'Webhooks', label: 'Webhooks' },
  { id: 'ROI Engine', label: 'ROI Engine' },
  { id: 'AI Assistant', label: 'AI Assistant' },
  { id: 'Catalog API', label: 'Catalog API' },
];

const BUCKET_MS = 60_000;
const BUCKET_COUNT = 12;

function computePercentile(sorted: number[], percentile: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1),
  );
  return Math.round(sorted[idx] * 10) / 10;
}

function formatLatency(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0';
  return ms >= 100 ? Math.round(ms).toString() : ms.toFixed(1);
}

function formatUptime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function buildFilteredSnapshot(
  snapshot: WorkflowTelemetrySnapshot,
  category: CategoryFilter,
): {
  summary: WorkflowTelemetrySnapshot['summary'];
  timeSeries: WorkflowTimeBucket[];
  byWorkflow: WorkflowCategoryStats[];
  recentExecutions: WorkflowExecutionRecord[];
} {
  if (category === 'ALL') {
    return {
      summary: snapshot.summary,
      timeSeries: snapshot.timeSeries,
      byWorkflow: snapshot.byWorkflow.filter(
        (item) => item.workflow !== 'Other API' || item.executions > 0,
      ),
      recentExecutions: snapshot.recentExecutions,
    };
  }

  const filtered = snapshot.recentExecutions.filter((ev) => ev.workflow === category);
  const durations = filtered.map((ev) => ev.durationMs).sort((a, b) => a - b);
  const successCount = filtered.filter((ev) => ev.ok).length;
  const errorCount = filtered.length - successCount;
  const avgLatencyMs =
    durations.length > 0
      ? Math.round((durations.reduce((s, d) => s + d, 0) / durations.length) * 10) / 10
      : 0;
  const p95LatencyMs = computePercentile(durations, 95);
  const maxLatencyMs = durations.length > 0 ? durations[durations.length - 1] : 0;

  const lastBucketTs =
    snapshot.timeSeries.length > 0
      ? snapshot.timeSeries[snapshot.timeSeries.length - 1].bucketTs
      : Math.floor(Date.now() / BUCKET_MS) * BUCKET_MS;

  const bucketMap = new Map<number, number[]>();
  const errorMap = new Map<number, number>();
  for (let i = BUCKET_COUNT - 1; i >= 0; i -= 1) {
    const ts = lastBucketTs - i * BUCKET_MS;
    bucketMap.set(ts, []);
    errorMap.set(ts, 0);
  }
  for (const ev of filtered) {
    const ts = Date.parse(ev.timestamp);
    if (Number.isNaN(ts)) continue;
    const key = Math.floor(ts / BUCKET_MS) * BUCKET_MS;
    const list = bucketMap.get(key);
    if (list) {
      list.push(ev.durationMs);
      if (!ev.ok) errorMap.set(key, (errorMap.get(key) ?? 0) + 1);
    }
  }

  const timeSeries: WorkflowTimeBucket[] = Array.from(bucketMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bucketTs, values]) => {
      const sorted = [...values].sort((a, b) => a - b);
      return {
        bucketTs,
        label: new Date(bucketTs).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        executions: sorted.length,
        errors: errorMap.get(bucketTs) ?? 0,
        avgLatencyMs:
          sorted.length > 0
            ? Math.round((sorted.reduce((s, d) => s + d, 0) / sorted.length) * 10) / 10
            : 0,
        p95LatencyMs: computePercentile(sorted, 95),
      };
    });

  return {
    summary: {
      ...snapshot.summary,
      totalExecutions: filtered.length,
      successCount,
      errorCount,
      successRatePct:
        filtered.length > 0 ? Math.round((successCount / filtered.length) * 1000) / 10 : 100,
      avgLatencyMs,
      p95LatencyMs,
      maxLatencyMs,
    },
    timeSeries,
    byWorkflow: snapshot.byWorkflow.filter((item) => item.workflow === category),
    recentExecutions: filtered,
  };
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: WorkflowTimeBucket & WorkflowCategoryStats;
}

function TimelineTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#060B19]/95 px-3.5 py-2.5 shadow-xl text-xs">
      <p className="font-mono text-[#FBBF24] font-semibold mb-1.5">{label}</p>
      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Executions</span>
          <span className="text-[#10B981] font-semibold">{row.executions}</span>
        </div>
        {row.errors > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Errors</span>
            <span className="text-rose-400 font-semibold">{row.errors}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Avg Latency</span>
          <span className="text-[#FBBF24] font-semibold">{formatLatency(row.avgLatencyMs)} ms</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">P95 Latency</span>
          <span className="text-sky-400 font-semibold">{formatLatency(row.p95LatencyMs)} ms</span>
        </div>
      </div>
    </div>
  );
}

function CategoryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#060B19]/95 px-3.5 py-2.5 shadow-xl text-xs">
      <p className="font-display text-white font-semibold mb-1.5">{label}</p>
      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Requests</span>
          <span className="text-white font-semibold">{row.executions}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Errors</span>
          <span className={row.errors > 0 ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
            {row.errors}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Avg</span>
          <span className="text-[#10B981] font-semibold">{formatLatency(row.avgLatencyMs)} ms</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">P95</span>
          <span className="text-[#FBBF24] font-semibold">{formatLatency(row.p95LatencyMs)} ms</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-300">Max</span>
          <span className="text-sky-400 font-semibold">{formatLatency(row.maxLatencyMs)} ms</span>
        </div>
      </div>
    </div>
  );
}

const EMPTY_SNAPSHOT: WorkflowTelemetrySnapshot = {
  summary: {
    totalExecutions: 0,
    successCount: 0,
    errorCount: 0,
    successRatePct: 100,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    maxLatencyMs: 0,
    activeConnections: 0,
    uptimeSeconds: 0,
    lastUpdatedAt: new Date().toISOString(),
  },
  timeSeries: [],
  byWorkflow: WORKFLOW_CATEGORIES.filter((c) => c !== 'Other API').map((workflow) => ({
    workflow,
    executions: 0,
    errors: 0,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    maxLatencyMs: 0,
  })),
  recentExecutions: [],
};

export function WorkflowPerformanceDashboard({
  variant = 'section',
  sectionId = 'performance-analytics',
}: WorkflowPerformanceDashboardProps) {
  const [snapshot, setSnapshot] = useState<WorkflowTelemetrySnapshot>(EMPTY_SNAPSHOT);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [paused, setPaused] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pinging, setPinging] = useState(false);
  const [pingNotice, setPingNotice] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const pausedRef = useRef(paused);
  const latestSnapshotRef = useRef<WorkflowTelemetrySnapshot | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && latestSnapshotRef.current) {
      setSnapshot(latestSnapshotRef.current);
      setPendingCount(0);
    }
  }, [paused]);

  const fetchSnapshot = useCallback(async (isManual = false) => {
    if (isManual) setLoading(true);
    try {
      const response = await fetch('/api/telemetry/workflows', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as WorkflowTelemetrySnapshot;
      latestSnapshotRef.current = data;
      for (const item of data.recentExecutions) {
        seenIdsRef.current.add(item.id);
      }
      if (!pausedRef.current || isManual) {
        setSnapshot(data);
        setPendingCount(0);
      }
      setLastError(null);
    } catch (err) {
      setLastError(
        err instanceof Error ? err.message : 'Unable to reach workflow telemetry endpoint.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSnapshot(false);
  }, [fetchSnapshot]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/telemetry`;
      setStreamStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        socket = new WebSocket(wsUrl);
      } catch {
        setStreamStatus('offline');
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
        return;
      }

      socket.onopen = () => {
        if (disposed) {
          socket?.close();
          return;
        }
        attempt = 0;
        setStreamStatus('live');
        setLastError(null);
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(String(event.data)) as WorkflowTelemetryWsMessage;
          if (msg.type === 'heartbeat') {
            setSnapshot((prev) => ({
              ...prev,
              summary: {
                ...prev.summary,
                activeConnections: msg.activeConnections,
              },
            }));
            return;
          }
          if (msg.type === 'snapshot') {
            latestSnapshotRef.current = msg.payload;
            for (const item of msg.payload.recentExecutions) {
              seenIdsRef.current.add(item.id);
            }
            if (!pausedRef.current) {
              setSnapshot(msg.payload);
              setPendingCount(0);
            }
            setLoading(false);
            return;
          }
          if (msg.type === 'execution') {
            if (seenIdsRef.current.has(msg.execution.id)) {
              return;
            }
            seenIdsRef.current.add(msg.execution.id);
            if (seenIdsRef.current.size > 400) {
              const keep = msg.payload.recentExecutions.map((r) => r.id);
              seenIdsRef.current = new Set(keep);
            }
            latestSnapshotRef.current = msg.payload;
            if (pausedRef.current) {
              setPendingCount((c) => c + 1);
            } else {
              setSnapshot(msg.payload);
            }
          }
        } catch {
          // ignore malformed telemetry frames
        }
      };

      socket.onclose = () => {
        if (disposed) return;
        setStreamStatus(attempt >= 3 ? 'offline' : 'reconnecting');
        const delay = Math.min(15_000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, []);

  const handleRunLivePing = async () => {
    setPinging(true);
    setPingNotice(null);
    const started = performance.now();
    try {
      const response = await fetch('/api/telemetry/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const rtt = Math.max(0.1, Math.round((performance.now() - started) * 10) / 10);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setPingNotice(body.error ?? `Ping failed with HTTP ${response.status}.`);
      } else {
        setPingNotice(`Measured round-trip: ${rtt.toFixed(1)} ms (streamed to chart)`);
        if (streamStatus !== 'live') {
          await fetchSnapshot(false);
        }
      }
    } catch {
      setPingNotice('Network error while measuring ping latency.');
    } finally {
      setPinging(false);
    }
  };

  const view = useMemo(
    () => buildFilteredSnapshot(snapshot, categoryFilter),
    [snapshot, categoryFilter],
  );

  const hasExecutions = view.summary.totalExecutions > 0;

  const streamLabel =
    streamStatus === 'live'
      ? 'Live WebSocket'
      : streamStatus === 'connecting'
        ? 'Connecting'
        : streamStatus === 'reconnecting'
          ? 'Reconnecting'
          : 'HTTP Fallback';

  const streamColor =
    streamStatus === 'live'
      ? 'bg-[#10B981]'
      : streamStatus === 'connecting' || streamStatus === 'reconnecting'
        ? 'bg-[#FBBF24]'
        : 'bg-rose-400';

  const innerContent = (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3 text-xs mb-2">
            <span className="font-medium text-[#10B981] inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 shrink-0" />
              Real-Time Workflow Telemetry
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
              <span className={`w-1.5 h-1.5 rounded-full ${streamColor}`} />
              {streamStatus === 'live' ? (
                <Wifi className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" />
              )}
              {streamLabel}
            </span>
          </div>
          {variant === 'section' ? (
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Live Workflow Executions &amp;{' '}
              <span className="text-metallic">Latency Analytics</span>
            </h2>
          ) : (
            <h3 className="font-display text-base sm:text-lg font-semibold text-white">
              Live Automated Workflow Performance &amp; Latency
            </h3>
          )}
          <p className="mt-2 text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
            Server-authoritative execution counts and response latencies streamed directly from API
            routes and outbound webhook deliveries since server boot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRunLivePing}
            disabled={pinging}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${pinging ? 'animate-pulse' : ''}`} />
            {pinging ? 'Measuring...' : 'Run Live Ping'}
          </button>

          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
            aria-pressed={paused}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              paused
                ? 'bg-[#FBBF24]/15 border-[#FBBF24]/50 text-[#FBBF24]'
                : 'btn-secondary-glass text-slate-200'
            }`}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused
              ? pendingCount > 0
                ? `Resume (${pendingCount} queued)`
                : 'Resume'
              : 'Pause Stream'}
          </button>

          <button
            type="button"
            onClick={() => void fetchSnapshot(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Category Filter Strip + Live Notice */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter workflow telemetry by category"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = categoryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                    : 'bg-[#060B19]/60 border-slate-800 text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-mono text-slate-400">
          {pingNotice ? (
            <span className="text-[#10B981]">{pingNotice}</span>
          ) : lastError ? (
            <span className="text-rose-400">{lastError}</span>
          ) : (
            <span>
              Uptime {formatUptime(snapshot.summary.uptimeSeconds)} ·{' '}
              {snapshot.summary.activeConnections} active stream
              {snapshot.summary.activeConnections === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      {/* 4 Single-Elevation KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Workflow Executions</span>
            <Activity className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
            {view.summary.totalExecutions.toLocaleString('en-US')}
          </p>
          <p className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
            {view.summary.successCount} ok ·{' '}
            <span className={view.summary.errorCount > 0 ? 'text-rose-400' : 'text-slate-400'}>
              {view.summary.errorCount} failed
            </span>
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Success Rate</span>
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#10B981] mt-2">
            {hasExecutions ? `${view.summary.successRatePct.toFixed(1)}%` : '—'}
          </p>
          <p className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
            {hasExecutions ? 'HTTP 2xx/3xx & signed webhooks' : 'Awaiting first live event'}
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Average Latency</span>
            <Clock className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#FBBF24] mt-2">
            {hasExecutions ? formatLatency(view.summary.avgLatencyMs) : '—'}
            {hasExecutions && <span className="text-xs font-normal text-[#94A3B8] ml-1">ms</span>}
          </p>
          <p className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
            Peak max: {hasExecutions ? `${formatLatency(view.summary.maxLatencyMs)} ms` : '—'}
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>P95 Latency</span>
            <Gauge className="w-4 h-4 text-sky-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-sky-400 mt-2">
            {hasExecutions ? formatLatency(view.summary.p95LatencyMs) : '—'}
            {hasExecutions && <span className="text-xs font-normal text-[#94A3B8] ml-1">ms</span>}
          </p>
          <p className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
            Rolling 240-event window
          </p>
        </div>
      </div>

      {/* Dual Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Execution Throughput & Latency Dual-Axis ComposedChart */}
        <div className="lg:col-span-7 glass-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-sm sm:text-base font-semibold text-white">
                Execution Volume vs. Response Latency
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                12-minute rolling server buckets · bars = executions, lines = latency (ms)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
                Executions
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-[#FBBF24]" />
                Avg ms
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-sky-400" />
                P95 ms
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={view.timeSeries}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="count"
                  allowDecimals={false}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="latency"
                  orientation="right"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => `${val}ms`}
                />
                <Tooltip content={<TimelineTooltip />} />
                <Bar
                  yAxisId="count"
                  dataKey="executions"
                  name="Executions"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
                <Bar
                  yAxisId="count"
                  dataKey="errors"
                  name="Errors"
                  fill="#F43F5E"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={14}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="latency"
                  type="monotone"
                  dataKey="avgLatencyMs"
                  name="Avg ms"
                  stroke="#FBBF24"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#FBBF24' }}
                  activeDot={{ r: 4.5 }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="latency"
                  type="monotone"
                  dataKey="p95LatencyMs"
                  name="P95 ms"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Per-Workflow Latency Comparison BarChart */}
        <div className="lg:col-span-5 glass-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-sm sm:text-base font-semibold text-white">
                Latency by Workflow Pipeline
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Avg vs. P95 latency (ms) across live routes
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
                Avg
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FBBF24]" />
                P95
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={view.byWorkflow}
                margin={{ top: 8, right: 8, left: -12, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis
                  dataKey="workflow"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => `${val}ms`}
                />
                <Tooltip content={<CategoryTooltip />} />
                <Bar
                  dataKey="avgLatencyMs"
                  name="Avg Latency (ms)"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="p95LatencyMs"
                  name="P95 Latency (ms)"
                  fill="#FBBF24"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Compact Recent Executions Table */}
      <div className="glass-card rounded-xl overflow-x-clip">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-white">
            Recent Automated Workflow Executions
          </h3>
          <span className="font-mono tabular-nums text-[11px] text-[#94A3B8]">
            Showing {Math.min(10, view.recentExecutions.length)} of {view.recentExecutions.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                <th className="py-2.5 px-5 font-medium">Workflow</th>
                <th className="py-2.5 px-4 font-medium">Route / Event</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                <th className="py-2.5 px-5 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {view.recentExecutions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-5 text-center text-[#94A3B8]">
                    No automated workflow executions recorded yet in this session. Click{' '}
                    <button
                      type="button"
                      onClick={handleRunLivePing}
                      className="text-[#FBBF24] hover:underline font-medium"
                    >
                      Run Live Ping
                    </button>{' '}
                    or interact with CRM sync, webhooks, or ROI tools to stream live latency data.
                  </td>
                </tr>
              ) : (
                view.recentExecutions.slice(0, 10).map((ev) => (
                  <tr key={ev.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-5 font-medium text-white whitespace-nowrap">
                      {ev.workflow}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      <span className="text-[#94A3B8] mr-2">{ev.method}</span>
                      <span>{ev.routeLabel}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className={ev.ok ? 'text-[#10B981]' : 'text-rose-400'}>
                        {ev.statusCode > 0 ? `HTTP ${ev.statusCode}` : 'NET ERR'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#FBBF24] whitespace-nowrap">
                      {formatLatency(ev.durationMs)} ms
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                      {formatTimeShort(ev.timestamp)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  if (variant === 'embedded') {
    return innerContent;
  }

  return (
    <section id={sectionId} className="border-t border-slate-800/70">
      <div className="max-w-7xl mx-auto px-6 py-20">{innerContent}</div>
    </section>
  );
}
