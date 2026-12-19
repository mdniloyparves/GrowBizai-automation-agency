export type WorkflowCategory =
  | 'CRM Sync'
  | 'Webhooks'
  | 'ROI Engine'
  | 'AI Assistant'
  | 'Catalog API'
  | 'Other API';

export const WORKFLOW_CATEGORIES: WorkflowCategory[] = [
  'CRM Sync',
  'Webhooks',
  'ROI Engine',
  'AI Assistant',
  'Catalog API',
  'Other API',
];

export interface WorkflowExecutionRecord {
  id: string;
  workflow: WorkflowCategory;
  routeLabel: string;
  method: string;
  statusCode: number;
  ok: boolean;
  durationMs: number;
  timestamp: string;
}

export interface WorkflowTimeBucket {
  bucketTs: number;
  label: string;
  executions: number;
  errors: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
}

export interface WorkflowCategoryStats {
  workflow: WorkflowCategory;
  executions: number;
  errors: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  maxLatencyMs: number;
}

export interface WorkflowTelemetrySummary {
  totalExecutions: number;
  successCount: number;
  errorCount: number;
  successRatePct: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  maxLatencyMs: number;
  activeConnections: number;
  uptimeSeconds: number;
  lastUpdatedAt: string;
}

export interface WorkflowTelemetrySnapshot {
  summary: WorkflowTelemetrySummary;
  timeSeries: WorkflowTimeBucket[];
  byWorkflow: WorkflowCategoryStats[];
  recentExecutions: WorkflowExecutionRecord[];
}

export type WorkflowTelemetryWsMessage =
  | {
      type: 'snapshot';
      payload: WorkflowTelemetrySnapshot;
    }
  | {
      type: 'execution';
      execution: WorkflowExecutionRecord;
      payload: WorkflowTelemetrySnapshot;
    }
  | {
      type: 'heartbeat';
      activeConnections: number;
      serverTime: string;
    };
