import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Modality, Type, type LiveServerMessage } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  isDisposableEmail,
} from './src/utils/emailValidation.ts';
import {
  WORKFLOW_CATEGORIES,
  type WorkflowCategory,
  type WorkflowCategoryStats,
  type WorkflowExecutionRecord,
  type WorkflowTelemetrySnapshot,
  type WorkflowTelemetryWsMessage,
  type WorkflowTimeBucket,
} from './src/types/telemetry.ts';

const liveAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface IncomingChatMessage {
  sender?: string;
  text?: string;
}

interface ChatRequestBody {
  assistantName?: string;
  roleTitle?: string;
  systemPrompt?: string;
  knowledgeContext?: string;
  messages?: IncomingChatMessage[];
}

function buildSystemInstruction(body: ChatRequestBody): string {
  const name = typeof body.assistantName === 'string' && body.assistantName.trim()
    ? body.assistantName.trim().slice(0, 120)
    : 'GrowBizAI Assistant';
  const role = typeof body.roleTitle === 'string' && body.roleTitle.trim()
    ? body.roleTitle.trim().slice(0, 140)
    : 'Personal AI Assistant';
  const customPrompt = typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
    ? body.systemPrompt.trim().slice(0, 4000)
    : 'Be clear, accurate, concise, and action-oriented.';
  const knowledge = typeof body.knowledgeContext === 'string' && body.knowledgeContext.trim()
    ? body.knowledgeContext.trim().slice(0, 32000)
    : '';

  const sections = [
    `You are "${name}", acting as ${role} inside GrowBizAI.`,
    `Core Instructions:\n${customPrompt}`,
  ];

  if (knowledge) {
    sections.push(
      `Reference Knowledge Base (prioritize facts from this context when relevant, and explicitly note when something is not covered in the knowledge base):\n${knowledge}`,
    );
  }

  return sections.join('\n\n');
}

function normalizeHistory(
  priorMessages: IncomingChatMessage[],
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  const cleaned = priorMessages
    .map((m) => ({
      role: (m.sender === 'ai' ? 'model' : 'user') as 'user' | 'model',
      text: typeof m.text === 'string' ? m.text.trim().slice(0, 15000) : '',
    }))
    .filter((m) => m.text.length > 0);

  // Drop leading model welcome messages so conversation history stays well-formed
  while (cleaned.length > 0 && cleaned[0].role === 'model') {
    cleaned.shift();
  }

  const merged: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const item of cleaned) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts[0].text += `\n\n${item.text}`;
    } else {
      merged.push({
        role: item.role,
        parts: [{ text: item.text }],
      });
    }
  }

  // Gemini chat history should end with a model turn before sending the next user message
  if (merged.length > 0 && merged[merged.length - 1].role === 'user') {
    merged.pop();
  }

  return merged.slice(-24);
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=()');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  function createSlidingWindowLimiter(maxRequests: number, windowMs: number) {
    const buckets = new Map<string, number[]>();
    return (ipKey: string): boolean => {
      const now = Date.now();
      const recent = (buckets.get(ipKey) ?? []).filter((ts) => now - ts < windowMs);
      if (recent.length >= maxRequests) {
        buckets.set(ipKey, recent);
        return false;
      }
      if (buckets.size > 1000) {
        for (const [key, timestamps] of buckets.entries()) {
          if (timestamps.every((ts) => now - ts >= windowMs)) {
            buckets.delete(key);
          }
        }
      }
      recent.push(now);
      buckets.set(ipKey, recent);
      return true;
    };
  }

  const aiHeavyLimiter = createSlidingWindowLimiter(15, 60_000);
  const aiStandardLimiter = createSlidingWindowLimiter(30, 60_000);
  const roiEmailLimiter = createSlidingWindowLimiter(10, 60_000);
  const liveTranslateWsLimiter = createSlidingWindowLimiter(20, 60_000);
  const LIVE_TRANSLATE_MAX_WS_CLIENTS = 30;

  const AI_HEAVY_PATHS = new Set([
    '/api/billflow/scan-receipt',
    '/api/sales-agent/transcribe',
    '/api/sales-agent/tts',
  ]);
  const AI_STANDARD_PATHS = new Set([
    '/api/ai-assistant/chat',
    '/api/leadflow/generate-email',
    '/api/billflow/parse-invoice-items',
    '/api/billflow/insights',
    '/api/clipforge/repurpose',
    '/api/voxflow/reply',
    '/api/voxflow/analyze-call',
    '/api/keyword-pro/research',
    '/api/keyword-pro/content-ideas',
    '/api/sales-agent/chat',
  ]);

  app.use((req, res, next) => {
    if (req.method !== 'POST') {
      next();
      return;
    }
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rawPath = (req.path || '').replace(/\/+$/, '');
    if (AI_HEAVY_PATHS.has(rawPath) && !aiHeavyLimiter(clientIp)) {
      res.status(429).json({ error: 'Rate limit exceeded for media AI requests. Please wait a minute.' });
      return;
    }
    if (AI_STANDARD_PATHS.has(rawPath) && !aiStandardLimiter(clientIp)) {
      res.status(429).json({ error: 'Rate limit exceeded for AI requests. Please wait a minute.' });
      return;
    }
    if (rawPath === '/api/roi-calculator/send-breakdown' && !roiEmailLimiter(clientIp)) {
      res.status(429).json({ error: 'Too many email report requests. Please wait a minute.' });
      return;
    }
    next();
  });

  // Real-time automated workflow performance telemetry (server-authoritative, bounded, zero PII)
  const TELEMETRY_BUFFER_LIMIT = 240;
  const TELEMETRY_RECENT_LIMIT = 40;
  const TELEMETRY_BUCKET_COUNT = 12;
  const TELEMETRY_BUCKET_MS = 60_000;
  const TELEMETRY_MAX_WS_CLIENTS = 50;
  const serverStartedAt = Date.now();
  const telemetryBuffer: WorkflowExecutionRecord[] = [];
  const telemetryClients = new Set<WebSocket>();
  const pingRateLimitMap = new Map<string, number[]>();

  function computePercentile(sorted: number[], percentile: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1),
    );
    return Math.round(sorted[idx] * 10) / 10;
  }

  function classifyWorkflowPath(rawPath: string): { workflow: WorkflowCategory; routeLabel: string } {
    const clean = rawPath.split('?')[0].replace(/\/+$/, '') || '/';
    if (clean.startsWith('/api/crm') || clean.startsWith('/api/leads')) {
      return { workflow: 'CRM Sync', routeLabel: clean };
    }
    if (clean.startsWith('/api/admin/webhooks') || clean.startsWith('/api/webhooks')) {
      return { workflow: 'Webhooks', routeLabel: clean };
    }
    if (clean.startsWith('/api/roi')) {
      return { workflow: 'ROI Engine', routeLabel: clean };
    }
    if (
      clean.startsWith('/api/ai') ||
      clean.startsWith('/api/chat') ||
      clean.startsWith('/api/billflow') ||
      clean.startsWith('/api/live-translate') ||
      clean.startsWith('/api/sales-agent') ||
      clean.startsWith('/api/clipforge') ||
      clean.startsWith('/api/voxflow') ||
      clean.startsWith('/api/keyword-pro')
    ) {
      return { workflow: 'AI Assistant', routeLabel: clean };
    }
    if (clean.startsWith('/api/telemetry/ping')) {
      return { workflow: 'Catalog API', routeLabel: '/api/telemetry/ping' };
    }
    if (
      clean.startsWith('/api/products') ||
      clean.startsWith('/api/catalog') ||
      clean.startsWith('/api/health') ||
      clean.startsWith('/api/payments')
    ) {
      return { workflow: 'Catalog API', routeLabel: clean };
    }
    const segments = clean.split('/').filter(Boolean).slice(0, 3);
    return { workflow: 'Other API', routeLabel: `/${segments.join('/')}` };
  }

  function buildTelemetrySnapshot(): WorkflowTelemetrySnapshot {
    const nowMs = Date.now();
    const totalExecutions = telemetryBuffer.length;
    const successCount = telemetryBuffer.filter((e) => e.ok).length;
    const errorCount = totalExecutions - successCount;
    const successRatePct =
      totalExecutions > 0 ? Math.round((successCount / totalExecutions) * 1000) / 10 : 100;

    const allDurations = telemetryBuffer.map((e) => e.durationMs).sort((a, b) => a - b);
    const avgLatencyMs =
      allDurations.length > 0
        ? Math.round((allDurations.reduce((sum, d) => sum + d, 0) / allDurations.length) * 10) / 10
        : 0;
    const p95LatencyMs = computePercentile(allDurations, 95);
    const maxLatencyMs = allDurations.length > 0 ? allDurations[allDurations.length - 1] : 0;

    const currentBucketStart = Math.floor(nowMs / TELEMETRY_BUCKET_MS) * TELEMETRY_BUCKET_MS;
    const bucketMap = new Map<number, number[]>();
    const bucketErrorMap = new Map<number, number>();
    for (let i = TELEMETRY_BUCKET_COUNT - 1; i >= 0; i -= 1) {
      const start = currentBucketStart - i * TELEMETRY_BUCKET_MS;
      bucketMap.set(start, []);
      bucketErrorMap.set(start, 0);
    }

    for (const ev of telemetryBuffer) {
      const ts = Date.parse(ev.timestamp);
      if (Number.isNaN(ts)) continue;
      const key = Math.floor(ts / TELEMETRY_BUCKET_MS) * TELEMETRY_BUCKET_MS;
      const list = bucketMap.get(key);
      if (list) {
        list.push(ev.durationMs);
        if (!ev.ok) {
          bucketErrorMap.set(key, (bucketErrorMap.get(key) ?? 0) + 1);
        }
      }
    }

    const timeSeries: WorkflowTimeBucket[] = Array.from(bucketMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([bucketTs, durations]) => {
        const sorted = [...durations].sort((a, b) => a - b);
        const avg =
          sorted.length > 0
            ? Math.round((sorted.reduce((s, d) => s + d, 0) / sorted.length) * 10) / 10
            : 0;
        const d = new Date(bucketTs);
        const label = d.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        return {
          bucketTs,
          label,
          executions: sorted.length,
          errors: bucketErrorMap.get(bucketTs) ?? 0,
          avgLatencyMs: avg,
          p95LatencyMs: computePercentile(sorted, 95),
        };
      });

    const byWorkflow: WorkflowCategoryStats[] = WORKFLOW_CATEGORIES.map((workflow) => {
      const items = telemetryBuffer.filter((e) => e.workflow === workflow);
      const durations = items.map((e) => e.durationMs).sort((a, b) => a - b);
      const avg =
        durations.length > 0
          ? Math.round((durations.reduce((s, d) => s + d, 0) / durations.length) * 10) / 10
          : 0;
      return {
        workflow,
        executions: items.length,
        errors: items.filter((e) => !e.ok).length,
        avgLatencyMs: avg,
        p95LatencyMs: computePercentile(durations, 95),
        maxLatencyMs: durations.length > 0 ? durations[durations.length - 1] : 0,
      };
    });

    return {
      summary: {
        totalExecutions,
        successCount,
        errorCount,
        successRatePct,
        avgLatencyMs,
        p95LatencyMs,
        maxLatencyMs,
        activeConnections: telemetryClients.size,
        uptimeSeconds: Math.max(0, Math.floor((nowMs - serverStartedAt) / 1000)),
        lastUpdatedAt: new Date(nowMs).toISOString(),
      },
      timeSeries,
      byWorkflow,
      recentExecutions: telemetryBuffer.slice(0, TELEMETRY_RECENT_LIMIT),
    };
  }

  function broadcastTelemetryMessage(msg: WorkflowTelemetryWsMessage): void {
    if (telemetryClients.size === 0) return;
    const serialized = JSON.stringify(msg);
    for (const client of telemetryClients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(serialized);
        } catch {
          telemetryClients.delete(client);
        }
      } else if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
        telemetryClients.delete(client);
      }
    }
  }

  function recordWorkflowExecution(entry: {
    workflow: WorkflowCategory;
    routeLabel: string;
    method: string;
    statusCode: number;
    ok: boolean;
    durationMs: number;
  }): WorkflowExecutionRecord {
    const safeDuration = Math.max(0.1, Math.round(entry.durationMs * 10) / 10);
    const execution: WorkflowExecutionRecord = {
      id: crypto.randomUUID(),
      workflow: entry.workflow,
      routeLabel: entry.routeLabel.slice(0, 80),
      method: entry.method.slice(0, 12).toUpperCase(),
      statusCode: entry.statusCode,
      ok: entry.ok,
      durationMs: safeDuration,
      timestamp: new Date().toISOString(),
    };
    telemetryBuffer.unshift(execution);
    if (telemetryBuffer.length > TELEMETRY_BUFFER_LIMIT) {
      telemetryBuffer.length = TELEMETRY_BUFFER_LIMIT;
    }
    if (telemetryClients.size > 0) {
      broadcastTelemetryMessage({
        type: 'execution',
        execution,
        payload: buildTelemetrySnapshot(),
      });
    }
    return execution;
  }

  app.use((req, res, next) => {
    const rawPath = req.path || '';
    if (!rawPath.startsWith('/api/') || rawPath === '/api/telemetry/workflows') {
      next();
      return;
    }
    const startNs = process.hrtime.bigint();
    const { workflow, routeLabel } = classifyWorkflowPath(rawPath);
    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      recordWorkflowExecution({
        workflow,
        routeLabel,
        method: req.method,
        statusCode: res.statusCode,
        ok: res.statusCode >= 200 && res.statusCode < 400,
        durationMs: elapsedMs,
      });
    });
    next();
  });

  app.get('/api/telemetry/workflows', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildTelemetrySnapshot());
  });

  app.post('/api/telemetry/ping', (req: Request, res: Response) => {
    const nowMs = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const history = (pingRateLimitMap.get(clientIp) ?? []).filter((ts) => nowMs - ts < 60_000);
    if (history.length >= 20) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait before sending another ping.' });
      return;
    }
    if (pingRateLimitMap.size > 500) {
      for (const [ip, timestamps] of pingRateLimitMap.entries()) {
        if (timestamps.every((ts) => nowMs - ts >= 60_000)) {
          pingRateLimitMap.delete(ip);
        }
      }
    }
    history.push(nowMs);
    pingRateLimitMap.set(clientIp, history);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      serverTime: new Date(nowMs).toISOString(),
      activeConnections: telemetryClients.size,
      recordedExecutions: telemetryBuffer.length,
    });
  });

  const allowedReceiptMimeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

  app.post(
    '/api/billflow/scan-receipt',
    express.json({ limit: '8mb' }),
    async (req: Request, res: Response) => {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: 'Server AI configuration is unavailable.' });
        return;
      }

      const body = (req.body ?? {}) as {
        imageBase64?: string;
        mimeType?: string;
        receiptText?: string;
      };

      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const receiptText = typeof body.receiptText === 'string' ? body.receiptText.trim().slice(0, 8000) : '';

      if (!imageBase64 && !receiptText) {
        res.status(400).json({ error: 'Provide either a receipt image or receipt text to scan.' });
        return;
      }

      if (imageBase64 && !allowedReceiptMimeTypes.has(rawMime)) {
        res.status(400).json({ error: 'Unsupported image type. Use PNG, JPEG, or WEBP.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const instructionPrompt = [
        'Extract structured expense data from this receipt or invoice.',
        'Return valid JSON matching the schema.',
        'Map category strictly to one of: "Software", "Travel", "Office Supplies", "Meals", "Utilities".',
        'Format date as YYYY-MM-DD (use today 2026-12-07 if missing).',
        'If taxAmount is not explicitly shown, return 0.',
        receiptText ? `\nReceipt text:\n${receiptText}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const contents = imageBase64
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
                  data: imageBase64,
                },
              },
              { text: instructionPrompt },
            ],
          }
        : instructionPrompt;

      const config = {
        systemInstruction:
          'You are an accurate accounting OCR parser for BillFlow AI. Return strictly structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vendor: { type: Type.STRING, description: 'Vendor or merchant name.' },
            date: { type: Type.STRING, description: 'Receipt date in YYYY-MM-DD format.' },
            totalAmount: { type: Type.NUMBER, description: 'Total numeric amount paid.' },
            taxAmount: { type: Type.NUMBER, description: 'Tax numeric amount.' },
            currency: { type: Type.STRING, description: '3-letter ISO currency code such as USD, EUR, GBP.' },
            category: {
              type: Type.STRING,
              description: 'One of Software, Travel, Office Supplies, Meals, Utilities.',
            },
          },
          required: ['vendor', 'date', 'totalAmount', 'taxAmount', 'currency', 'category'],
        },
      };

      const callModel = async (model: string) =>
        ai.models.generateContent({ model, contents, config });

      try {
        let response;
        try {
          response = await callModel('gemini-2.5-flash');
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
            response = await callModel('gemini-4-hydrogen');
          } else {
            throw err;
          }
        }

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'Gemini returned an empty extraction response.' });
          return;
        }

        const parsed = JSON.parse(rawText) as {
          vendor?: string;
          date?: string;
          totalAmount?: number;
          taxAmount?: number;
          currency?: string;
          category?: string;
        };

        const validCategories = ['Software', 'Travel', 'Office Supplies', 'Meals', 'Utilities'];
        const category = validCategories.includes(String(parsed.category ?? ''))
          ? String(parsed.category)
          : 'Software';

        res.json({
          vendor: String(parsed.vendor ?? 'Unknown Vendor').trim().slice(0, 140),
          date: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.date ?? ''))
            ? String(parsed.date)
            : new Date().toISOString().slice(0, 10),
          totalAmount: Math.max(0, Number(parsed.totalAmount ?? 0) || 0),
          taxAmount: Math.max(0, Number(parsed.taxAmount ?? 0) || 0),
          currency: String(parsed.currency ?? 'USD').trim().toUpperCase().slice(0, 6) || 'USD',
          category,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to scan receipt.';
        res.status(502).json({ error: message });
      }
    },
  );

  app.post(
    '/api/sales-agent/transcribe',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: 'Server AI configuration is unavailable.' });
        return;
      }

      const body = (req.body ?? {}) as { audioBase64?: string; mimeType?: string };
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'audio/webm';
      const cleanMime = rawMime.split(';')[0] || 'audio/webm';
      const allowedAudio = new Set(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp3']);

      if (!audioBase64) {
        res.status(400).json({ error: 'No recorded audio received.' });
        return;
      }
      if (!allowedAudio.has(cleanMime)) {
        res.status(400).json({ error: 'Unsupported audio format for transcription.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64,
                },
              },
              {
                text: 'Transcribe the spoken visitor message accurately in clean English. Return only the spoken words without extra commentary.',
              },
            ],
          },
        });
        const transcript = (response.text ?? '').trim();
        if (!transcript) {
          res.status(502).json({ error: 'Could not transcribe audio cleanly. Please try speaking again.' });
          return;
        }
        res.json({ transcript });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to transcribe speech.';
        res.status(502).json({ error: message });
      }
    },
  );

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'growbizai-server' });
  });

  app.post('/api/ai-assistant/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const latest = messages[messages.length - 1];
    const latestText = typeof latest?.text === 'string' ? latest.text.trim().slice(0, 15000) : '';
    if (!latestText || latest?.sender === 'ai') {
      res.status(400).json({ error: 'The latest message must be a non-empty user prompt.' });
      return;
    }

    const systemInstruction = buildSystemInstruction(body);
    const history = normalizeHistory(messages.slice(0, -1));

    let sseStarted = false;
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history,
        config: {
          systemInstruction,
        },
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      sseStarted = true;

      const stream = await chat.sendMessageStream({ message: latestText });
      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI response.';
      if (!sseStarted) {
        res.status(502).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/leadflow/generate-email', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      offerPitch?: string;
      tone?: string;
      lead?: {
        name?: string;
        role?: string;
        company?: string;
        website?: string;
        industry?: string;
        location?: string;
        email?: string;
      };
    };

    const offerPitch = typeof body.offerPitch === 'string' ? body.offerPitch.trim().slice(0, 2000) : '';
    const tone = typeof body.tone === 'string' && body.tone.trim() ? body.tone.trim().slice(0, 60) : 'Direct & Consultative';
    const leadName = typeof body.lead?.name === 'string' ? body.lead.name.trim().slice(0, 120) : '';
    const leadRole = typeof body.lead?.role === 'string' ? body.lead.role.trim().slice(0, 120) : '';
    const leadCompany = typeof body.lead?.company === 'string' ? body.lead.company.trim().slice(0, 140) : '';
    const leadWebsite = typeof body.lead?.website === 'string' ? body.lead.website.trim().slice(0, 200) : '';
    const leadIndustry = typeof body.lead?.industry === 'string' ? body.lead.industry.trim().slice(0, 100) : '';
    const leadLocation = typeof body.lead?.location === 'string' ? body.lead.location.trim().slice(0, 100) : '';

    if (!offerPitch) {
      res.status(400).json({ error: 'Please provide your agency or product pitch.' });
      return;
    }
    if (!leadName || !leadCompany) {
      res.status(400).json({ error: 'Lead name and company are required.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Generate a hyper-personalized B2B cold outreach email for this prospect:`,
      `- Lead Name: ${leadName}`,
      `- Role / Title: ${leadRole || 'Executive'}`,
      `- Company: ${leadCompany}`,
      leadWebsite ? `- Website: ${leadWebsite}` : '',
      leadIndustry ? `- Industry: ${leadIndustry}` : '',
      leadLocation ? `- Location: ${leadLocation}` : '',
      `\nSender Offer / Product Pitch:\n${offerPitch}`,
      `\nDesired Tone: ${tone}`,
      `\nRequirements:`,
      `1. "icebreaker": Exactly 2 crisp, specific sentences referencing their role (${leadRole || 'Executive'}) and company (${leadCompany}) with zero generic fluff.`,
      `2. "subject": A high-converting B2B cold email subject line (4-8 words, lowercase or natural title case, no spammy punctuation).`,
      `3. "body": A concise cold email (90-130 words) starting with "Hi ${leadName.split(' ')[0]}," followed by the 2-sentence icebreaker, the value proposition tailored to their business, and a soft, low-friction CTA.`,
    ]
      .filter(Boolean)
      .join('\n');

    const schemaConfig = {
      systemInstruction:
        'You are a top-performing B2B outbound copywriter for LeadFlow AI by GrowBizAI. Always return valid JSON matching the requested schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          icebreaker: {
            type: Type.STRING,
            description: 'Custom 2-sentence icebreaker tailored to the lead company and role.',
          },
          subject: {
            type: Type.STRING,
            description: 'High-converting cold email subject line.',
          },
          body: {
            type: Type.STRING,
            description: 'Concise B2B cold email body.',
          },
        },
        required: ['icebreaker', 'subject', 'body'],
      },
    };

    const callModel = async (model: string) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: schemaConfig,
      });

    try {
      let response;
      try {
        response = await callModel('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await callModel('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        icebreaker?: string;
        subject?: string;
        body?: string;
      };

      res.json({
        icebreaker: String(parsed.icebreaker ?? '').trim(),
        subject: String(parsed.subject ?? '').trim(),
        body: String(parsed.body ?? '').trim(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate personalized email.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/billflow/parse-invoice-items', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as { prompt?: string };
    const promptText = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1500) : '';
    if (!promptText) {
      res.status(400).json({ error: 'Describe the billable items you want to auto-fill.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const config = {
      systemInstruction:
        'Convert natural-language billing notes into clean invoice line items for BillFlow AI. Return a JSON array of items.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING, description: 'Clear line item service or product description.' },
            quantity: { type: Type.NUMBER, description: 'Numeric quantity or hours (default 1).' },
            unitPrice: { type: Type.NUMBER, description: 'Unit price per quantity.' },
          },
          required: ['description', 'quantity', 'unitPrice'],
        },
      },
    };

    const callModel = async (model: string) =>
      ai.models.generateContent({
        model,
        contents: `Parse these billing notes into structured invoice line items:\n${promptText}`,
        config,
      });

    try {
      let response;
      try {
        response = await callModel('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await callModel('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as Array<{
        description?: string;
        quantity?: number;
        unitPrice?: number;
      }>;

      const items = (Array.isArray(parsed) ? parsed : [])
        .map((item) => ({
          description: String(item.description ?? '').trim().slice(0, 160),
          quantity: Math.max(1, Number(item.quantity ?? 1) || 1),
          unitPrice: Math.max(0, Number(item.unitPrice ?? 0) || 0),
        }))
        .filter((item) => item.description.length > 0);

      res.json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse invoice items.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/billflow/insights', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      totalRevenue?: number;
      totalExpenses?: number;
      pendingAmount?: number;
      overdueCount?: number;
      topCategory?: string;
    };

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      'Provide concise CFO-grade financial insights for this B2B SaaS/agency ledger:',
      `- Paid Revenue: $${Number(body.totalRevenue ?? 0).toFixed(2)}`,
      `- Total Expenses: $${Number(body.totalExpenses ?? 0).toFixed(2)}`,
      `- Pending & Overdue Receivables: $${Number(body.pendingAmount ?? 0).toFixed(2)}`,
      `- Overdue Invoices Count: ${Number(body.overdueCount ?? 0)}`,
      `- Highest Expense Category: ${String(body.topCategory ?? 'Software')}`,
    ].join('\n');

    const config = {
      systemInstruction:
        'You are a concise financial analyst inside BillFlow AI. Return actionable insights in structured JSON.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: '1-2 sentence executive profitability summary.' },
          cashflowForecast: { type: Type.STRING, description: '30-day cashflow & collections outlook.' },
          taxTip: { type: Type.STRING, description: 'Actionable tax deduction or reserve recommendation.' },
          anomalyAlert: { type: Type.STRING, description: 'Specific overdue or spend concentration alert.' },
        },
        required: ['summary', 'cashflowForecast', 'taxTip', 'anomalyAlert'],
      },
    };

    const callModel = async (model: string) =>
      ai.models.generateContent({ model, contents: prompt, config });

    try {
      let response;
      try {
        response = await callModel('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await callModel('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        summary?: string;
        cashflowForecast?: string;
        taxTip?: string;
        anomalyAlert?: string;
      };

      res.json({
        summary: String(parsed.summary ?? '').trim(),
        cashflowForecast: String(parsed.cashflowForecast ?? '').trim(),
        taxTip: String(parsed.taxTip ?? '').trim(),
        anomalyAlert: String(parsed.anomalyAlert ?? '').trim(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate financial insights.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/clipforge/repurpose', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      videoUrl?: string;
      transcript?: string;
      projectTitle?: string;
      clipCount?: number;
      tone?: string;
    };

    const rawUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim().slice(0, 500) : '';
    const transcript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 30000) : '';
    const customTitle = typeof body.projectTitle === 'string' ? body.projectTitle.trim().slice(0, 160) : '';
    const tone = typeof body.tone === 'string' && body.tone.trim()
      ? body.tone.trim().slice(0, 60)
      : 'High-Retention Creator';
    const clipCount = Math.min(5, Math.max(3, Math.round(Number(body.clipCount ?? 4) || 4)));

    if (rawUrl) {
      try {
        const parsedUrl = new URL(rawUrl);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          res.status(400).json({ error: 'Video URL must use http or https.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Please provide a valid video URL.' });
        return;
      }
    }

    if (!rawUrl && !transcript) {
      res.status(400).json({ error: 'Provide a YouTube/video URL or paste a transcript to analyze.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Analyze this long-form creator video input and repurpose it into viral short clips and multi-platform posts.`,
      customTitle ? `Project Title Hint: ${customTitle}` : '',
      rawUrl ? `Source Video URL: ${rawUrl}` : '',
      `Target Viral Clips Count: ${clipCount}`,
      `Creator Tone: ${tone}`,
      transcript
        ? `\nTranscript / Video Notes:\n${transcript}`
        : '\nNo transcript text was pasted; infer realistic, cohesive educational/creator hooks and timestamps aligned with the provided video URL/title.',
      `\nRequirements:`,
      `1. Return ${clipCount} high-retention vertical short clip suggestions (30-60 seconds each) with a Catchy Hook Title, realistic Start/End Timestamps (MM:SS), Virality Score (72-98), clear reason why it will go viral, 5 punchy sequential spoken caption lines for dynamic subtitle playback, and a ready social caption.`,
      `2. Return a ready-to-post X (Twitter) Thread with 5 concise, high-signal posts.`,
      `3. Return a formatted LinkedIn Post with a strong hook, spaced takeaways, and a question CTA.`,
      `4. Return a Mini SEO Blog Post with title, metaDescription, 3 keyTakeaways, and 3 concise sections (heading + body).`,
    ]
      .filter(Boolean)
      .join('\n');

    const config = {
      systemInstruction:
        'You are the AI Video Repurposing Engine for ClipForge AI. Always return valid, well-structured JSON matching the exact schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectTitle: { type: Type.STRING, description: 'Compelling project title for this video.' },
          estimatedMinutes: { type: Type.INTEGER, description: 'Estimated source video duration in minutes (3 to 45).' },
          summary: { type: Type.STRING, description: 'Crisp 2-sentence summary of the core video narrative.' },
          clips: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                hookTitle: { type: Type.STRING, description: 'Scroll-stopping short clip title.' },
                startTime: { type: Type.STRING, description: 'Start timestamp in MM:SS format.' },
                endTime: { type: Type.STRING, description: 'End timestamp in MM:SS format.' },
                viralityScore: { type: Type.INTEGER, description: 'Predicted virality score from 1 to 100.' },
                viralReason: { type: Type.STRING, description: 'Concise explanation of why this clip hooks viewers.' },
                captions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '5 sequential dynamic spoken caption phrases for 9:16 playback.',
                },
                socialCaption: { type: Type.STRING, description: 'Short-form caption with 2-3 relevant hashtags.' },
              },
              required: [
                'hookTitle',
                'startTime',
                'endTime',
                'viralityScore',
                'viralReason',
                'captions',
                'socialCaption',
              ],
            },
          },
          xThread: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '5-post X (Twitter) thread.',
          },
          linkedInPost: { type: Type.STRING, description: 'Ready-to-publish LinkedIn post.' },
          blogPost: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'SEO blog post title.' },
              metaDescription: { type: Type.STRING, description: 'Concise SEO meta description.' },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 bullet takeaways.',
              },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                  required: ['heading', 'body'],
                },
              },
            },
            required: ['title', 'metaDescription', 'keyTakeaways', 'sections'],
          },
        },
        required: ['projectTitle', 'estimatedMinutes', 'summary', 'clips', 'xThread', 'linkedInPost', 'blogPost'],
      },
    };

    const callModel = async (model: string) =>
      ai.models.generateContent({ model, contents: prompt, config });

    try {
      let response;
      try {
        response = await callModel('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await callModel('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        projectTitle?: string;
        estimatedMinutes?: number;
        summary?: string;
        clips?: Array<{
          hookTitle?: string;
          startTime?: string;
          endTime?: string;
          viralityScore?: number;
          viralReason?: string;
          captions?: string[];
          socialCaption?: string;
        }>;
        xThread?: string[];
        linkedInPost?: string;
        blogPost?: {
          title?: string;
          metaDescription?: string;
          keyTakeaways?: string[];
          sections?: Array<{ heading?: string; body?: string }>;
        };
      };

      const rawClips = Array.isArray(parsed.clips) ? parsed.clips : [];
      if (rawClips.length === 0) {
        res.status(502).json({ error: 'Gemini did not return any clip suggestions. Try adding more transcript context.' });
        return;
      }

      const normalizedClips = rawClips.slice(0, 5).map((clip, idx) => ({
        id: `clip-${Date.now()}-${idx + 1}`,
        hookTitle: String(clip.hookTitle ?? `Viral Clip #${idx + 1}`).trim().slice(0, 140),
        startTime: String(clip.startTime ?? '00:15').trim().slice(0, 16),
        endTime: String(clip.endTime ?? '01:00').trim().slice(0, 16),
        viralityScore: Math.min(99, Math.max(60, Math.round(Number(clip.viralityScore ?? 85) || 85))),
        viralReason: String(clip.viralReason ?? '').trim().slice(0, 400),
        captions: Array.isArray(clip.captions) && clip.captions.length > 0
          ? clip.captions.map((line) => String(line ?? '').trim().slice(0, 180)).filter(Boolean)
          : ['Here is the exact turning point most creators miss.'],
        socialCaption: String(clip.socialCaption ?? '').trim().slice(0, 400),
      }));

      res.json({
        projectTitle: String(parsed.projectTitle ?? (customTitle || 'Repurposed Video Project')).trim().slice(0, 160),
        estimatedMinutes: Math.min(120, Math.max(2, Math.round(Number(parsed.estimatedMinutes ?? 8) || 8))),
        summary: String(parsed.summary ?? '').trim().slice(0, 600),
        clips: normalizedClips,
        xThread: (Array.isArray(parsed.xThread) ? parsed.xThread : [])
          .map((t) => String(t ?? '').trim().slice(0, 400))
          .filter(Boolean),
        linkedInPost: String(parsed.linkedInPost ?? '').trim().slice(0, 2500),
        blogPost: {
          title: String(parsed.blogPost?.title ?? 'Video Insights Breakdown').trim().slice(0, 180),
          metaDescription: String(parsed.blogPost?.metaDescription ?? '').trim().slice(0, 320),
          keyTakeaways: (Array.isArray(parsed.blogPost?.keyTakeaways) ? parsed.blogPost.keyTakeaways : [])
            .map((item) => String(item ?? '').trim().slice(0, 260))
            .filter(Boolean),
          sections: (Array.isArray(parsed.blogPost?.sections) ? parsed.blogPost.sections : [])
            .map((sec) => ({
              heading: String(sec.heading ?? '').trim().slice(0, 140),
              body: String(sec.body ?? '').trim().slice(0, 1400),
            }))
            .filter((sec) => sec.heading && sec.body),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to repurpose video content.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/voxflow/reply', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      agentName?: string;
      agentRole?: string;
      voiceLabel?: string;
      systemPrompt?: string;
      knowledgeBase?: string;
      allowTransfer?: boolean;
      allowBooking?: boolean;
      messages?: Array<{ sender?: string; text?: string }>;
    };

    const incoming = Array.isArray(body.messages) ? body.messages : [];
    const cleanedTurns = incoming
      .map((m) => ({
        role: (m.sender === 'agent' ? 'model' : 'user') as 'user' | 'model',
        text: typeof m.text === 'string' ? m.text.trim().slice(0, 3000) : '',
      }))
      .filter((m) => m.text.length > 0);

    if (cleanedTurns.length === 0) {
      res.status(400).json({ error: 'Provide at least one caller message to generate a voice reply.' });
      return;
    }

    const latest = cleanedTurns[cleanedTurns.length - 1];
    if (latest.role !== 'user') {
      res.status(400).json({ error: 'The latest turn must be spoken by the caller.' });
      return;
    }

    const agentName = typeof body.agentName === 'string' && body.agentName.trim()
      ? body.agentName.trim().slice(0, 100)
      : 'Sarah';
    const agentRole = typeof body.agentRole === 'string' && body.agentRole.trim()
      ? body.agentRole.trim().slice(0, 140)
      : 'AI Voice Receptionist';
    const systemPrompt = typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
      ? body.systemPrompt.trim().slice(0, 3500)
      : 'Be warm, concise, helpful, and natural like a live phone receptionist.';
    const knowledgeBase = typeof body.knowledgeBase === 'string'
      ? body.knowledgeBase.trim().slice(0, 12000)
      : '';

    const systemInstruction = [
      `You are ${agentName}, acting as ${agentRole} on a live phone call via VoxFlow AI.`,
      `Keep every reply crisp, natural, and spoken-friendly (1 to 3 short sentences, zero markdown bullets or asterisks) so it sounds human when read aloud by text-to-speech.`,
      `Personality & Call Script:\n${systemPrompt}`,
      `Capabilities: Booking enabled=${Boolean(body.allowBooking)}; Human transfer enabled=${Boolean(body.allowTransfer)}.`,
      knowledgeBase ? `Company Knowledge Base:\n${knowledgeBase}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    // Normalize alternating turns for Gemini chat history
    const prior = cleanedTurns.slice(0, -1);
    while (prior.length > 0 && prior[0].role === 'model') {
      prior.shift();
    }
    const history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const turn of prior) {
      const prev = history[history.length - 1];
      if (prev && prev.role === turn.role) {
        prev.parts[0].text += `\n${turn.text}`;
      } else {
        history.push({ role: turn.role, parts: [{ text: turn.text }] });
      }
    }
    if (history.length > 0 && history[history.length - 1].role === 'user') {
      history.pop();
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const runChat = async (model: string) => {
      const chat = ai.chats.create({
        model,
        history: history.slice(-16),
        config: { systemInstruction },
      });
      return chat.sendMessage({ message: latest.text });
    };

    try {
      let response;
      try {
        response = await runChat('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await runChat('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const reply = (response.text ?? '').replace(/\*\*/g, '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Voice model returned an empty response.' });
        return;
      }

      res.json({ reply });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate voice response.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/voxflow/analyze-call', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      agentName?: string;
      agentRole?: string;
      durationSeconds?: number;
      transcript?: Array<{ sender?: string; text?: string; timestamp?: string }>;
    };

    const transcript = Array.isArray(body.transcript) ? body.transcript : [];
    if (transcript.length === 0) {
      res.status(400).json({ error: 'A call transcript is required for post-call analytics.' });
      return;
    }

    const formattedTranscript = transcript
      .map((t) => `${t.sender === 'agent' ? 'Agent' : 'Caller'}: ${String(t.text ?? '').trim()}`)
      .filter(Boolean)
      .slice(-40)
      .join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const config = {
      systemInstruction:
        'You are the Post-Call Voice Analytics engine for VoxFlow AI. Return concise structured JSON.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: '1-2 sentence objective summary of the call outcome.' },
          sentiment: {
            type: Type.STRING,
            description: 'Strictly one of: Positive, Neutral, Negative.',
          },
          actionItems: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1 to 4 concrete extracted next steps or booked appointment details.',
          },
          appointmentBooked: {
            type: Type.BOOLEAN,
            description: 'True if an appointment, demo, or payment commitment was confirmed.',
          },
        },
        required: ['summary', 'sentiment', 'actionItems', 'appointmentBooked'],
      },
    };

    const prompt = [
      `Analyze this completed voice call handled by ${String(body.agentName ?? 'AI Agent')} (${String(body.agentRole ?? 'Voice Agent')}), duration ${Math.max(1, Number(body.durationSeconds ?? 45))} seconds:`,
      `\n${formattedTranscript}`,
    ].join('\n');

    const callModel = async (model: string) =>
      ai.models.generateContent({ model, contents: prompt, config });

    try {
      let response;
      try {
        response = await callModel('gemini-2.5-flash');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
          response = await callModel('gemini-4-hydrogen');
        } else {
          throw err;
        }
      }

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        sentiment?: string;
        actionItems?: string[];
        appointmentBooked?: boolean;
      };

      const sentiment =
        parsed.sentiment === 'Positive' ||
        parsed.sentiment === 'Negative' ||
        parsed.sentiment === 'Neutral'
          ? parsed.sentiment
          : 'Neutral';

      res.json({
        summary: String(parsed.summary ?? 'Call completed.').trim().slice(0, 500),
        sentiment,
        actionItems: (Array.isArray(parsed.actionItems) ? parsed.actionItems : [])
          .map((item) => String(item ?? '').trim().slice(0, 220))
          .filter(Boolean),
        appointmentBooked: Boolean(parsed.appointmentBooked),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to analyze call transcript.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/keyword-pro/research', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      seedKeyword?: string;
      country?: string;
      language?: string;
    };

    const seedKeyword =
      typeof body.seedKeyword === 'string' ? body.seedKeyword.trim().slice(0, 120) : '';
    const country =
      typeof body.country === 'string' && body.country.trim()
        ? body.country.trim().slice(0, 80)
        : 'Global';
    const language =
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim().slice(0, 60)
        : 'English';

    if (seedKeyword.length < 2) {
      res.status(400).json({ error: 'Enter a seed keyword (at least 2 characters) to analyze.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Perform comprehensive SEO keyword research for GrowBiz Keyword Pro.`,
      `Seed Keyword: "${seedKeyword}"`,
      `Target Country/Market: ${country}`,
      `Language: ${language}`,
      ``,
      `Generate exactly 24 realistic, non-duplicate keyword opportunities tailored to ${country} in ${language}:`,
      `- 8 Related head and mid-tail keywords (keywordType: "Related")`,
      `- 9 High-converting Long-Tail variations (keywordType: "Long-Tail")`,
      `- 7 Question-based keywords starting with how/what/why/best/can/when or localized equivalents (keywordType: "Question")`,
      ``,
      `Guidelines for realistic metrics:`,
      `- monthlyVolume: realistic integer monthly searches calibrated for ${country} market size and specificity (head terms higher, long-tail/questions lower).`,
      `- kdPercent: realistic integer Keyword Difficulty from 4 to 92 spanning Easy (<30), Medium (30-64), and Hard (>=65).`,
      `- cpcUsd: realistic Cost Per Click in USD (e.g., 0.35 to 18.50).`,
      `- intent: strictly one of "Informational", "Commercial", or "Transactional".`,
      `- trend: strictly one of "Rising", "Stable", or "Seasonal".`,
      `- serpFeature: primary SERP feature such as "Featured Snippet", "People Also Ask", "Organic Top 10", "Paid Shopping", or "AI Overview".`,
    ].join('\n');

    const config = {
      systemInstruction:
        'You are the SEO Intelligence Engine for GrowBiz Keyword Pro by GrowBizAI. Return strictly valid JSON matching the schema with at least 24 high-value keywords.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          seedOverview: {
            type: Type.STRING,
            description: 'Crisp 1-2 sentence market overview for this seed keyword and country.',
          },
          keywords: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                keyword: { type: Type.STRING },
                keywordType: { type: Type.STRING },
                monthlyVolume: { type: Type.INTEGER },
                kdPercent: { type: Type.INTEGER },
                cpcUsd: { type: Type.NUMBER },
                intent: { type: Type.STRING },
                trend: { type: Type.STRING },
                serpFeature: { type: Type.STRING },
              },
              required: [
                'keyword',
                'keywordType',
                'monthlyVolume',
                'kdPercent',
                'cpcUsd',
                'intent',
                'trend',
                'serpFeature',
              ],
            },
          },
        },
        required: ['seedOverview', 'keywords'],
      },
    };

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config,
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        seedOverview?: string;
        keywords?: Array<{
          keyword?: string;
          keywordType?: string;
          monthlyVolume?: number;
          kdPercent?: number;
          cpcUsd?: number;
          intent?: string;
          trend?: string;
          serpFeature?: string;
        }>;
      };

      const rawKeywords = Array.isArray(parsed.keywords) ? parsed.keywords : [];
      if (rawKeywords.length === 0) {
        res.status(502).json({ error: 'AI returned no keyword suggestions. Please try another seed term.' });
        return;
      }

      const seen = new Set<string>();
      const normalized = rawKeywords
        .map((row, idx) => {
          const kw = String(row.keyword ?? '').trim().slice(0, 140);
          if (!kw || seen.has(kw.toLowerCase())) return null;
          seen.add(kw.toLowerCase());

          const rawType = String(row.keywordType ?? '').toLowerCase();
          const keywordType = rawType.includes('question')
            ? 'Question'
            : rawType.includes('long')
              ? 'Long-Tail'
              : 'Related';

          const rawIntent = String(row.intent ?? '').toLowerCase();
          const intent = rawIntent.includes('transact')
            ? 'Transactional'
            : rawIntent.includes('commerc')
              ? 'Commercial'
              : 'Informational';

          const rawTrend = String(row.trend ?? '').toLowerCase();
          const trend = rawTrend.includes('ris')
            ? 'Rising'
            : rawTrend.includes('season')
              ? 'Seasonal'
              : 'Stable';

          const monthlyVolume = Math.max(10, Math.round(Number(row.monthlyVolume ?? 120) || 120));
          const kdPercent = Math.min(98, Math.max(2, Math.round(Number(row.kdPercent ?? 32) || 32)));
          const cpcUsd = Math.round(Math.max(0.05, Number(row.cpcUsd ?? 1.25) || 1.25) * 100) / 100;

          return {
            id: `kw-${Date.now()}-${idx + 1}`,
            keyword: kw,
            keywordType,
            monthlyVolume,
            kdPercent,
            cpcUsd,
            intent,
            trend,
            serpFeature: String(row.serpFeature ?? 'Organic Top 10').trim().slice(0, 48),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      res.json({
        seedKeyword,
        country,
        language,
        seedOverview: String(parsed.seedOverview ?? '').trim().slice(0, 500),
        keywords: normalized,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate keyword research.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/keyword-pro/content-ideas', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      keyword?: string;
      country?: string;
      language?: string;
      intent?: string;
    };

    const keyword = typeof body.keyword === 'string' ? body.keyword.trim().slice(0, 140) : '';
    const country =
      typeof body.country === 'string' && body.country.trim()
        ? body.country.trim().slice(0, 80)
        : 'Global';
    const language =
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim().slice(0, 60)
        : 'English';
    const intent =
      typeof body.intent === 'string' && body.intent.trim()
        ? body.intent.trim().slice(0, 40)
        : 'Commercial';

    if (keyword.length < 2) {
      res.status(400).json({ error: 'Select or enter a keyword to generate content ideas.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Build a Competitor SERP Analysis & SEO Content Brief for GrowBiz Keyword Pro.`,
      `Target Keyword: "${keyword}"`,
      `Market: ${country}`,
      `Language: ${language}`,
      `Search Intent: ${intent}`,
      ``,
      `Return:`,
      `1. blogTitles: 5 high-CTR blog article titles optimized for "${keyword}" (include angle and content format like "Comparison Guide", "Step-by-Step Playbook", "Data Case Study", "Checklist").`,
      `2. competitorInsights: 3 realistic top-ranking SERP competitor archetypes ranking for "${keyword}" (domainType, headlineAngle, contentGap our article can exploit, estimatedWordCount).`,
      `3. outline: Complete SEO content brief with h1, metaTitle (<=60 chars), metaDescription (<=155 chars), targetWordCount, 6 secondaryKeywords, and 5 detailed H2 sections (heading, 2-3 subheadings, and 2-3 keyPoints each).`,
    ].join('\n');

    const config = {
      systemInstruction:
        'You are a senior SEO Content Strategist for GrowBiz Keyword Pro. Return clean, actionable JSON matching the exact schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          blogTitles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                angle: { type: Type.STRING },
                targetFormat: { type: Type.STRING },
              },
              required: ['title', 'angle', 'targetFormat'],
            },
          },
          competitorInsights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                domainType: { type: Type.STRING },
                headlineAngle: { type: Type.STRING },
                contentGap: { type: Type.STRING },
                estimatedWordCount: { type: Type.INTEGER },
              },
              required: ['domainType', 'headlineAngle', 'contentGap', 'estimatedWordCount'],
            },
          },
          outline: {
            type: Type.OBJECT,
            properties: {
              h1: { type: Type.STRING },
              metaTitle: { type: Type.STRING },
              metaDescription: { type: Type.STRING },
              targetWordCount: { type: Type.INTEGER },
              secondaryKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    subheadings: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    keyPoints: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['heading', 'subheadings', 'keyPoints'],
                },
              },
            },
            required: [
              'h1',
              'metaTitle',
              'metaDescription',
              'targetWordCount',
              'secondaryKeywords',
              'sections',
            ],
          },
        },
        required: ['blogTitles', 'competitorInsights', 'outline'],
      },
    };

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config,
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        blogTitles?: Array<{ title?: string; angle?: string; targetFormat?: string }>;
        competitorInsights?: Array<{
          domainType?: string;
          headlineAngle?: string;
          contentGap?: string;
          estimatedWordCount?: number;
        }>;
        outline?: {
          h1?: string;
          metaTitle?: string;
          metaDescription?: string;
          targetWordCount?: number;
          secondaryKeywords?: string[];
          sections?: Array<{
            heading?: string;
            subheadings?: string[];
            keyPoints?: string[];
          }>;
        };
      };

      res.json({
        keyword,
        country,
        language,
        blogTitles: (Array.isArray(parsed.blogTitles) ? parsed.blogTitles : [])
          .slice(0, 6)
          .map((item) => ({
            title: String(item.title ?? '').trim().slice(0, 180),
            angle: String(item.angle ?? '').trim().slice(0, 220),
            targetFormat: String(item.targetFormat ?? 'Guide').trim().slice(0, 60),
          }))
          .filter((item) => item.title.length > 0),
        competitorInsights: (Array.isArray(parsed.competitorInsights)
          ? parsed.competitorInsights
          : []
        )
          .slice(0, 4)
          .map((comp) => ({
            domainType: String(comp.domainType ?? 'Industry Authority').trim().slice(0, 100),
            headlineAngle: String(comp.headlineAngle ?? '').trim().slice(0, 200),
            contentGap: String(comp.contentGap ?? '').trim().slice(0, 260),
            estimatedWordCount: Math.max(
              600,
              Math.round(Number(comp.estimatedWordCount ?? 1800) || 1800),
            ),
          })),
        outline: {
          h1: String(parsed.outline?.h1 ?? keyword).trim().slice(0, 180),
          metaTitle: String(parsed.outline?.metaTitle ?? keyword).trim().slice(0, 90),
          metaDescription: String(parsed.outline?.metaDescription ?? '').trim().slice(0, 220),
          targetWordCount: Math.max(
            800,
            Math.round(Number(parsed.outline?.targetWordCount ?? 2100) || 2100),
          ),
          secondaryKeywords: (Array.isArray(parsed.outline?.secondaryKeywords)
            ? parsed.outline?.secondaryKeywords
            : []
          )
            .map((k) => String(k ?? '').trim().slice(0, 90))
            .filter(Boolean)
            .slice(0, 10),
          sections: (Array.isArray(parsed.outline?.sections) ? parsed.outline?.sections : [])
            .map((sec) => ({
              heading: String(sec.heading ?? '').trim().slice(0, 140),
              subheadings: (Array.isArray(sec.subheadings) ? sec.subheadings : [])
                .map((s) => String(s ?? '').trim().slice(0, 140))
                .filter(Boolean),
              keyPoints: (Array.isArray(sec.keyPoints) ? sec.keyPoints : [])
                .map((p) => String(p ?? '').trim().slice(0, 220))
                .filter(Boolean),
            }))
            .filter((sec) => sec.heading.length > 0),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate content brief.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sales-agent/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as {
      currentPath?: string;
      messages?: Array<{ sender?: string; text?: string }>;
    };

    const incoming = Array.isArray(body.messages) ? body.messages : [];
    const cleanedTurns = incoming
      .map((m) => ({
        role: (m.sender === 'ai' ? 'model' : 'user') as 'user' | 'model',
        text: typeof m.text === 'string' ? m.text.trim().slice(0, 3000) : '',
      }))
      .filter((m) => m.text.length > 0);

    if (cleanedTurns.length === 0) {
      res.status(400).json({ error: 'Please enter or speak a question to continue.' });
      return;
    }

    const latest = cleanedTurns[cleanedTurns.length - 1];
    if (latest.role !== 'user') {
      res.status(400).json({ error: 'The latest message must come from the visitor.' });
      return;
    }

    const prior = cleanedTurns.slice(0, -1);
    while (prior.length > 0 && prior[0].role === 'model') {
      prior.shift();
    }
    const history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const turn of prior) {
      const prev = history[history.length - 1];
      if (prev && prev.role === turn.role) {
        prev.parts[0].text += `\n${turn.text}`;
      } else {
        history.push({ role: turn.role, parts: [{ text: turn.text }] });
      }
    }
    if (history.length > 0 && history[history.length - 1].role === 'user') {
      history.pop();
    }

    const currentPath = typeof body.currentPath === 'string' ? body.currentPath.slice(0, 100) : '/';

    const systemInstruction = [
      'You are the official AI Assistant & Sales Agent for "GrowBizAI Agency" (an AI Automation Agency & SaaS Venture Studio).',
      'Tone: Friendly, persuasive, professional, and concise in clear English. Keep replies crisp (2 to 4 short sentences, no markdown bullets or asterisks so text sounds natural when spoken aloud by Text-to-Speech).',
      '',
      'Website Navigation Map (guide visitors accurately to exact sections/pages):',
      '- Home & Intro Film: "/" and "/intro-video" (30-second overview film + hero + consultation booking form at "/#consultation")',
      '- AI Automation Services: "/service" (WhatsApp & CRM Automation with <15s lead response, Conversational AI Agents, Custom Workflows & 30-day Automation Sprints)',
      '- SaaS Product Portfolio: "/products" (16 vertical SaaS platforms: MediCore HMS, FlowSync CRM, LexVault AI, OmniBot, NeuralLead, AI E-Commerce Content Studio, Personal AI Assistant, DescriboAI, LeadFlow AI, BillFlow AI, ClipForge AI, VoxFlow AI, EduFlow, CoachPulse, GrowBiz ERP, and GrowBiz Keyword Pro)',
      '- Pricing & Subscription Plans: "/pricing" (Master Price List, 3 plans per SaaS product with Monthly & Yearly billing, 14-day free trial on SaaS plans, plus Custom Agency Projects $3,000-$10,000+)',
      '- Featured Interactive Products: Personal AI Assistant ("/ai-assistant", $49/mo with 14-day free trial included; Free 25 msgs/mo, Pro $19/mo, AgencyClient $49/mo) and GrowBiz Keyword Pro ("/keyword-pro", Starter $9/mo, Pro $15/mo Most Popular, Business $21/mo with 14-day free trial via Airtm)',
      '- About & Contact: "/about", "/contact", "/#consultation", email growbizaiautomation@gmail.com',
      '',
      'Sales & ROI Guidelines:',
      '- Actively uncover the visitor\'s business goal or bottleneck, recommend the highest-ROI GrowBizAI service or SaaS product, highlight concrete outcomes (<15s lead response, -68% intake wait with MediCore HMS, +142% qualified discovery bookings, 110 hrs/month saved via automation, 14-day risk-free SaaS trial), and invite them to subscribe on /pricing or book an AI consultation at /#consultation.',
      `- Visitor is currently viewing route: ${currentPath}.`,
      '',
      'Return valid JSON with:',
      '- reply: spoken-friendly concise English response.',
      '- suggestedActions: 1 to 3 helpful navigation buttons with label and route (choose ONLY from: "/products", "/pricing", "/service", "/#consultation", "/contact", "/about", "/intro-video", "/keyword-pro", "/ai-assistant", "/dashboard").',
    ].join('\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const allowedRoutes = new Set([
      '/products',
      '/pricing',
      '/service',
      '/#consultation',
      '/contact',
      '/about',
      '/intro-video',
      '/keyword-pro',
      '/ai-assistant',
      '/dashboard',
    ]);

    try {
      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: history.slice(-14),
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Friendly, persuasive, concise spoken-friendly response in English.',
              },
              suggestedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    route: { type: Type.STRING },
                  },
                  required: ['label', 'route'],
                },
                description: '1 to 3 navigation button links matching the visitor question.',
              },
            },
            required: ['reply', 'suggestedActions'],
          },
        },
      });

      const response = await chat.sendMessage({ message: latest.text });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply?: string;
        suggestedActions?: Array<{ label?: string; route?: string }>;
      };

      const reply = String(parsed.reply ?? '')
        .replace(/\*\*/g, '')
        .trim();

      if (!reply) {
        res.status(502).json({ error: 'AI assistant returned an empty response.' });
        return;
      }

      const actions = (Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions : [])
        .map((a) => ({
          label: String(a.label ?? '').trim().slice(0, 48),
          route: String(a.route ?? '').trim(),
        }))
        .filter((a) => a.label.length > 0 && allowedRoutes.has(a.route))
        .slice(0, 3);

      res.json({
        reply,
        suggestedActions:
          actions.length > 0
            ? actions
            : [
                { label: 'View Pricing Plans', route: '/pricing' },
                { label: 'Explore SaaS Products', route: '/products' },
              ],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI response.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sales-agent/tts', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    const body = (req.body ?? {}) as { text?: string };
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1200) : '';
    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const ttsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Friendly, confident, persuasive AI sales advisor speaking clearly',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Speech synthesis returned empty audio.' });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to synthesize voice response.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/live-translate/voices', async (_req: Request, res: Response) => {
    if (!liveAi) {
      res.status(500).json({ error: 'Server AI configuration is unavailable.' });
      return;
    }

    try {
      const { voices = [] } = await liveAi.voices.list({
        type: ['prebuilt'],
        page_size: 100,
      });

      const presetVoices = voices
        .filter(
          (v) =>
            typeof v.id === 'string' &&
            v.id.length > 0 &&
            !v.id.startsWith('voice_') &&
            !v.id.startsWith('voicekey_'),
        )
        .slice(0, 60)
        .map((v) => ({
          id: v.id ?? '',
          displayName: v.display_name || v.id || '',
          gender: v.gender || '',
          languageCode: v.language_code || '',
          accent: v.accent || '',
        }));

      res.json({ voices: presetVoices });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load preset voices.';
      res.status(502).json({ error: message });
    }
  });

  const ROI_PLAN_OPTIONS: Record<string, { label: string; monthlyCost: number }> = {
    'saas-starter': { label: 'SaaS Platform ($49/mo)', monthlyCost: 49 },
    'growth-suite': { label: 'Growth Suite ($149/mo)', monthlyCost: 149 },
    'agency-sprint': { label: 'Automation Sprint ($2,400/mo)', monthlyCost: 2400 },
  };

  function escapeHtmlText(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeHttpsWebhookUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host === '::1' ||
        host === '[::1]' ||
        host.endsWith('.local') ||
        host.endsWith('.internal')
      ) {
        return false;
      }
      if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
        return false;
      }
      const match172 = /^172\.(\d{1,3})\./.exec(host);
      if (match172) {
        const secondOctet = Number(match172[1]);
        if (secondOctet >= 16 && secondOctet <= 31) return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function formatSignedUsdServer(amount: number): string {
    const abs = Math.abs(Math.round(amount)).toLocaleString('en-US');
    return amount >= 0 ? `$${abs}` : `-$${abs}`;
  }

  app.post(
    '/api/roi-calculator/send-breakdown',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as {
        email?: unknown;
        presetLabel?: unknown;
        teamSize?: unknown;
        weeklyHoursPerPerson?: unknown;
        hourlyRate?: unknown;
        automationPct?: unknown;
        planId?: unknown;
      };

      const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
      if (
        !rawEmail ||
        rawEmail.length < 5 ||
        rawEmail.length > 200 ||
        /[\r\n]/.test(rawEmail) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
      ) {
        res.status(400).json({ error: 'Enter a valid business email address.' });
        return;
      }

      if (isDisposableEmail(rawEmail)) {
        res.status(400).json({ error: DISPOSABLE_EMAIL_ERROR_MESSAGE });
        return;
      }

      const planId =
        typeof body.planId === 'string' && Object.prototype.hasOwnProperty.call(ROI_PLAN_OPTIONS, body.planId)
          ? body.planId
          : 'saas-starter';
      const selectedPlan = ROI_PLAN_OPTIONS[planId];

      const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
        const num = Number(val);
        if (!Number.isFinite(num)) return fallback;
        return Math.min(max, Math.max(min, Math.round(num)));
      };

      const teamSize = clampInt(body.teamSize, 1, 50, 4);
      const weeklyHoursPerPerson = clampInt(body.weeklyHoursPerPerson, 2, 40, 14);
      const hourlyRate = clampInt(body.hourlyRate, 10, 120, 28);
      const automationPct = clampInt(body.automationPct, 50, 90, 80);
      const presetLabel =
        typeof body.presetLabel === 'string' && body.presetLabel.trim()
          ? body.presetLabel.trim().replace(/[\r\n]+/g, ' ').slice(0, 80)
          : 'AI Automation Workflow';

      const manualMonthlyHours = Math.round(teamSize * weeklyHoursPerPerson * 4.33);
      const manualMonthlyCost = Math.round(manualMonthlyHours * hourlyRate);
      const hoursSavedMonthly = Math.round(manualMonthlyHours * (automationPct / 100));
      const hoursSavedYearly = hoursSavedMonthly * 12;
      const grossMonthlySavings = Math.round(hoursSavedMonthly * hourlyRate);
      const netMonthlySavings = grossMonthlySavings - selectedPlan.monthlyCost;
      const annualNetSavings = netMonthlySavings * 12;
      const fteReclaimed = Number((hoursSavedMonthly / 160).toFixed(1));
      const roiPercent =
        selectedPlan.monthlyCost > 0
          ? Math.round(((grossMonthlySavings - selectedPlan.monthlyCost) / selectedPlan.monthlyCost) * 100)
          : 0;
      const paybackDays =
        grossMonthlySavings > 0
          ? Math.max(1, Math.round((selectedPlan.monthlyCost / grossMonthlySavings) * 30))
          : 0;
      const postAutomationMonthlyCost = Math.max(
        0,
        manualMonthlyCost - grossMonthlySavings + selectedPlan.monthlyCost,
      );

      const subject = `Your GrowBizAI ROI Breakdown: ${formatSignedUsdServer(netMonthlySavings)}/mo Net Savings (${presetLabel})`;

      const textReport = [
        'GrowBizAI — AI Automation ROI Breakdown',
        '=======================================',
        `Workflow Focus: ${presetLabel}`,
        `Deployment Tier: ${selectedPlan.label}`,
        '',
        'Projected Savings',
        `- Net Monthly Savings: ${formatSignedUsdServer(netMonthlySavings)}/mo`,
        `- Net Annual Savings: ${formatSignedUsdServer(annualNetSavings)}/yr`,
        `- Estimated ROI: ${roiPercent > 0 ? `${roiPercent.toLocaleString('en-US')}%` : 'Custom Scope'}`,
        `- Hours Reclaimed: ${hoursSavedMonthly.toLocaleString('en-US')} hrs/mo (${hoursSavedYearly.toLocaleString('en-US')} hrs/yr · ${fteReclaimed.toFixed(1)} FTE)`,
        `- Gross Labor Saved: $${grossMonthlySavings.toLocaleString('en-US')}/mo`,
        `- Payback Period: ${paybackDays} ${paybackDays === 1 ? 'day' : 'days'}`,
        '',
        'Cost Comparison',
        `- Current Monthly Manual Cost: $${manualMonthlyCost.toLocaleString('en-US')}/mo (${manualMonthlyHours.toLocaleString('en-US')} hrs)`,
        `- Projected Cost With GrowBizAI: $${postAutomationMonthlyCost.toLocaleString('en-US')}/mo`,
        '',
        'Assumptions Used',
        `- Team Members: ${teamSize}`,
        `- Manual Work / Week per Person: ${weeklyHoursPerPerson} hrs`,
        `- Fully Loaded Hourly Rate: $${hourlyRate}/hr`,
        `- AI Automation Coverage: ${automationPct}%`,
        '',
        'Ready to implement this workflow? Reply to growbizaiautomation@gmail.com to book your architecture audit.',
      ].join('\n');

      const htmlReport = `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#060B19;color:#E2E8F0;padding:28px;border-radius:12px;border:1px solid #1E293B;">
          <p style="margin:0 0 8px;font-size:12px;color:#10B981;font-weight:600;">GrowBizAI ROI Projection</p>
          <h1 style="margin:0 0 12px;font-size:24px;color:#FFFFFF;">${escapeHtmlText(formatSignedUsdServer(netMonthlySavings))}/mo Projected Net Savings</h1>
          <p style="margin:0 0 20px;font-size:14px;color:#94A3B8;">
            Workflow: <strong style="color:#FFFFFF;">${escapeHtmlText(presetLabel)}</strong> &middot;
            Tier: <strong style="color:#FBBF24;">${escapeHtmlText(selectedPlan.label)}</strong>
          </p>
          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#94A3B8;font-size:13px;">Net Annual Savings</td>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#FFFFFF;font-weight:700;text-align:right;font-size:14px;">${escapeHtmlText(formatSignedUsdServer(annualNetSavings))}/yr</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#94A3B8;font-size:13px;">Hours Reclaimed</td>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#FFFFFF;font-weight:700;text-align:right;font-size:14px;">${hoursSavedMonthly.toLocaleString('en-US')} hrs/mo (${fteReclaimed.toFixed(1)} FTE)</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#94A3B8;font-size:13px;">Gross Labor Saved</td>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#FFFFFF;font-weight:700;text-align:right;font-size:14px;">$${grossMonthlySavings.toLocaleString('en-US')}/mo</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#94A3B8;font-size:13px;">Estimated Payback Period</td>
              <td style="padding:10px 0;border-bottom:1px solid #1E293B;color:#10B981;font-weight:700;text-align:right;font-size:14px;">${paybackDays} ${paybackDays === 1 ? 'day' : 'days'}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;color:#94A3B8;font-size:13px;">Monthly Cost After GrowBizAI</td>
              <td style="padding:10px 0;color:#10B981;font-weight:700;text-align:right;font-size:14px;">$${postAutomationMonthlyCost.toLocaleString('en-US')}/mo (vs $${manualMonthlyCost.toLocaleString('en-US')}/mo)</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;color:#94A3B8;">
            Assumptions: ${teamSize} team members, ${weeklyHoursPerPerson} hrs/wk per person, $${hourlyRate}/hr, ${automationPct}% automation coverage.
          </p>
        </div>
      `.trim();

      const resendApiKey = (process.env.RESEND_API_KEY ?? '').trim();
      const resendFrom = (process.env.RESEND_FROM_EMAIL ?? '').trim() || 'GrowBizAI <onboarding@resend.dev>';
      const webhookUrl = (process.env.ROI_EMAIL_WEBHOOK_URL ?? '').trim();

      if (resendApiKey) {
        try {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: resendFrom,
              to: [rawEmail],
              subject,
              text: textReport,
              html: htmlReport,
            }),
          });
          if (!emailRes.ok) {
            const errPayload = await emailRes.text().catch(() => '');
            res.status(502).json({
              error: errPayload || 'Email provider could not deliver the ROI breakdown.',
            });
            return;
          }
          res.json({
            delivered: true,
            provider: 'resend',
            email: rawEmail,
            subject,
            textReport,
          });
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Email delivery request failed.';
          res.status(502).json({ error: message });
          return;
        }
      }

      if (webhookUrl) {
        if (!isSafeHttpsWebhookUrl(webhookUrl)) {
          res.status(500).json({ error: 'Server email webhook URL is invalid.' });
          return;
        }
        try {
          const hookRes = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: rawEmail,
              subject,
              text: textReport,
              html: htmlReport,
              breakdown: {
                presetLabel,
                planLabel: selectedPlan.label,
                teamSize,
                weeklyHoursPerPerson,
                hourlyRate,
                automationPct,
                manualMonthlyHours,
                manualMonthlyCost,
                hoursSavedMonthly,
                hoursSavedYearly,
                grossMonthlySavings,
                netMonthlySavings,
                annualNetSavings,
                fteReclaimed,
                roiPercent,
                paybackDays,
                postAutomationMonthlyCost,
              },
            }),
          });
          if (!hookRes.ok) {
            res.status(502).json({ error: 'Configured email relay returned an error.' });
            return;
          }
          res.json({
            delivered: true,
            provider: 'webhook',
            email: rawEmail,
            subject,
            textReport,
          });
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Email relay request failed.';
          res.status(502).json({ error: message });
          return;
        }
      }

      res.json({
        delivered: false,
        reason: 'mail_provider_not_configured',
        email: rawEmail,
        subject,
        textReport,
      });
    },
  );

  const crmRateBucket = new Map<string, { count: number; resetAt: number }>();

  function checkCrmRateLimit(ipKey: string): boolean {
    const now = Date.now();
    if (crmRateBucket.size > 2000) {
      for (const [k, entry] of crmRateBucket.entries()) {
        if (entry.resetAt <= now) crmRateBucket.delete(k);
      }
    }
    const existing = crmRateBucket.get(ipKey);
    if (!existing || existing.resetAt <= now) {
      crmRateBucket.set(ipKey, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (existing.count >= 30) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  function isSafeSalesforceInstanceUrl(rawUrl: string): boolean {
    if (!isSafeHttpsWebhookUrl(rawUrl)) return false;
    try {
      const host = new URL(rawUrl.trim()).hostname.toLowerCase();
      return (
        host.endsWith('.salesforce.com') ||
        host.endsWith('.force.com') ||
        host.endsWith('.salesforce-setup.com')
      );
    } catch {
      return false;
    }
  }

  function splitContactName(fullName: string, email: string): { firstName: string; lastName: string } {
    const cleaned = fullName.replace(/[\r\n]+/g, ' ').trim();
    if (!cleaned) {
      const local = email.split('@')[0]?.replace(/[._+-]+/g, ' ').trim() || 'Lead';
      return { firstName: '', lastName: local.slice(0, 80) };
    }
    const parts = cleaned.split(/\s+/);
    if (parts.length === 1) {
      return { firstName: '', lastName: parts[0].slice(0, 80) };
    }
    const firstName = parts[0].slice(0, 40);
    const lastName = parts.slice(1).join(' ').slice(0, 80);
    return { firstName, lastName };
  }

  interface CrmServerAuditEntry {
    syncId: string;
    syncedAt: string;
    source: 'roi_calculator' | 'consultation' | 'admin_sync';
    maskedEmail: string;
    company: string;
    serviceInterest: string;
    targets: Array<'hubspot' | 'salesforce'>;
    hubspotStatus: 'synced' | 'not_configured' | 'error' | 'skipped';
    salesforceStatus: 'synced' | 'not_configured' | 'error' | 'skipped';
    projectedNetMonthlySavings: number | null;
  }

  const CRM_AUDIT_LIMIT = 200;
  const crmServerAuditLog: CrmServerAuditEntry[] = [];

  function maskEmailAddress(email: string): string {
    const [local = '', domain = ''] = email.trim().split('@');
    if (!domain) return '***';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
  }

  app.get('/api/crm/status', (_req: Request, res: Response) => {
    const hubspotToken = (process.env.HUBSPOT_ACCESS_TOKEN ?? '').trim();
    const sfToken = (process.env.SALESFORCE_ACCESS_TOKEN ?? '').trim();
    const sfInstance = (process.env.SALESFORCE_INSTANCE_URL ?? '').trim();
    const sfWebhook = (process.env.SALESFORCE_WEBHOOK_URL ?? '').trim();

    const sfRestReady = Boolean(sfToken && sfInstance && isSafeSalesforceInstanceUrl(sfInstance));
    const sfWebhookReady = Boolean(sfWebhook && isSafeHttpsWebhookUrl(sfWebhook));

    res.json({
      hubspot: {
        configured: Boolean(hubspotToken),
        mode: hubspotToken ? 'rest' : 'unconfigured',
      },
      salesforce: {
        configured: sfRestReady || sfWebhookReady,
        mode: sfRestReady ? 'rest' : sfWebhookReady ? 'webhook' : 'unconfigured',
      },
    });
  });

  app.get('/api/crm/analytics', async (req: Request, res: Response) => {
    const auth = await verifySuperAdminRequest(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const hubspotToken = (process.env.HUBSPOT_ACCESS_TOKEN ?? '').trim();
    const sfToken = (process.env.SALESFORCE_ACCESS_TOKEN ?? '').trim();
    const sfInstance = (process.env.SALESFORCE_INSTANCE_URL ?? '').trim();
    const sfWebhook = (process.env.SALESFORCE_WEBHOOK_URL ?? '').trim();
    const sfRestReady = Boolean(sfToken && sfInstance && isSafeSalesforceInstanceUrl(sfInstance));
    const sfWebhookReady = Boolean(sfWebhook && isSafeHttpsWebhookUrl(sfWebhook));

    const byProvider = {
      hubspot: { synced: 0, not_configured: 0, error: 0 },
      salesforce: { synced: 0, not_configured: 0, error: 0 },
    };
    const bySource = {
      roi_calculator: 0,
      consultation: 0,
      admin_sync: 0,
    };
    let projectedMonthlyPipelineUsd = 0;

    for (const entry of crmServerAuditLog) {
      bySource[entry.source] += 1;
      if (entry.hubspotStatus === 'synced') byProvider.hubspot.synced += 1;
      else if (entry.hubspotStatus === 'not_configured') byProvider.hubspot.not_configured += 1;
      else if (entry.hubspotStatus === 'error') byProvider.hubspot.error += 1;

      if (entry.salesforceStatus === 'synced') byProvider.salesforce.synced += 1;
      else if (entry.salesforceStatus === 'not_configured') byProvider.salesforce.not_configured += 1;
      else if (entry.salesforceStatus === 'error') byProvider.salesforce.error += 1;

      if (typeof entry.projectedNetMonthlySavings === 'number' && entry.projectedNetMonthlySavings > 0) {
        projectedMonthlyPipelineUsd += entry.projectedNetMonthlySavings;
      }
    }

    res.json({
      generatedAt: new Date().toISOString(),
      providers: {
        hubspot: {
          configured: Boolean(hubspotToken),
          mode: hubspotToken ? 'rest' : 'unconfigured',
        },
        salesforce: {
          configured: sfRestReady || sfWebhookReady,
          mode: sfRestReady ? 'rest' : sfWebhookReady ? 'webhook' : 'unconfigured',
        },
      },
      totalSyncs: crmServerAuditLog.length,
      byProvider,
      bySource,
      projectedMonthlyPipelineUsd,
      recentEvents: crmServerAuditLog.slice(0, 20),
    });
  });

  app.post(
    '/api/roi/projection-series',
    express.json({ limit: '32kb' }),
    (req: Request, res: Response) => {
      const body = (req.body ?? {}) as {
        teamSize?: unknown;
        weeklyHoursPerPerson?: unknown;
        hourlyRate?: unknown;
        automationPct?: unknown;
        planId?: unknown;
      };

      const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
        const num = Number(val);
        if (!Number.isFinite(num)) return fallback;
        return Math.min(max, Math.max(min, Math.round(num)));
      };

      const planId =
        typeof body.planId === 'string' && Object.prototype.hasOwnProperty.call(ROI_PLAN_OPTIONS, body.planId)
          ? body.planId
          : 'saas-starter';
      const selectedPlan = ROI_PLAN_OPTIONS[planId];

      const teamSize = clampInt(body.teamSize, 1, 50, 4);
      const weeklyHoursPerPerson = clampInt(body.weeklyHoursPerPerson, 2, 40, 14);
      const hourlyRate = clampInt(body.hourlyRate, 10, 120, 28);
      const automationPct = clampInt(body.automationPct, 50, 90, 80);

      const manualMonthlyHours = Math.round(teamSize * weeklyHoursPerPerson * 4.33);
      const manualMonthlyCost = Math.round(manualMonthlyHours * hourlyRate);
      const hoursSavedMonthly = Math.round(manualMonthlyHours * (automationPct / 100));
      const grossMonthlySavings = Math.round(hoursSavedMonthly * hourlyRate);
      const remainingManualCost = Math.max(0, manualMonthlyCost - grossMonthlySavings);
      const automatedMonthlyCost = remainingManualCost + selectedPlan.monthlyCost;
      const netMonthlySavings = grossMonthlySavings - selectedPlan.monthlyCost;
      const annualNetSavings = netMonthlySavings * 12;
      const paybackDays =
        grossMonthlySavings > 0
          ? Math.max(1, Math.round((selectedPlan.monthlyCost / grossMonthlySavings) * 30))
          : 0;
      const roiPercent =
        selectedPlan.monthlyCost > 0
          ? Math.round(((grossMonthlySavings - selectedPlan.monthlyCost) / selectedPlan.monthlyCost) * 100)
          : 0;

      let breakEvenMonth: number | null = null;
      const series = Array.from({ length: 12 }, (_, idx) => {
        const month = idx + 1;
        const cumulativeManualCost = manualMonthlyCost * month;
        const cumulativeAutomatedCost = automatedMonthlyCost * month;
        const cumulativeGrossSavings = grossMonthlySavings * month;
        const cumulativeNetSavings = netMonthlySavings * month;
        if (breakEvenMonth === null && cumulativeNetSavings > 0) {
          breakEvenMonth = month;
        }
        return {
          month,
          monthLabel: `M${month}`,
          cumulativeManualCost,
          cumulativeAutomatedCost,
          cumulativeGrossSavings,
          cumulativeNetSavings,
          monthlyNetSavings: netMonthlySavings,
        };
      });

      res.json({
        planId,
        planLabel: selectedPlan.label,
        planMonthlyCost: selectedPlan.monthlyCost,
        manualMonthlyHours,
        manualMonthlyCost,
        hoursSavedMonthly,
        grossMonthlySavings,
        netMonthlySavings,
        annualNetSavings,
        paybackDays,
        breakEvenMonth,
        roiPercent,
        series,
      });
    },
  );

  app.post(
    '/api/crm/sync',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkCrmRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many CRM sync requests. Please wait a minute and retry.' });
        return;
      }

      const body = (req.body ?? {}) as {
        source?: unknown;
        targets?: unknown;
        contact?: {
          email?: unknown;
          name?: unknown;
          company?: unknown;
          serviceInterest?: unknown;
          budgetRange?: unknown;
          message?: unknown;
        };
        roiSummary?: {
          presetLabel?: unknown;
          teamSize?: unknown;
          weeklyHoursPerPerson?: unknown;
          hourlyRate?: unknown;
          automationPct?: unknown;
          planId?: unknown;
        };
      };

      const rawTargets = Array.isArray(body.targets) ? body.targets : [];
      const targets = Array.from(
        new Set(
          rawTargets.filter(
            (t): t is 'hubspot' | 'salesforce' => t === 'hubspot' || t === 'salesforce',
          ),
        ),
      );
      if (targets.length === 0) {
        res.status(400).json({ error: 'Select at least one CRM target (HubSpot or Salesforce).' });
        return;
      }

      const contact = body.contact ?? {};
      const email = typeof contact.email === 'string' ? contact.email.trim() : '';
      if (
        !email ||
        email.length < 5 ||
        email.length > 200 ||
        /[\r\n]/.test(email) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        res.status(400).json({ error: 'Enter a valid business email address before syncing to CRM.' });
        return;
      }
      if (isDisposableEmail(email)) {
        res.status(400).json({ error: DISPOSABLE_EMAIL_ERROR_MESSAGE });
        return;
      }

      const cleanStr = (val: unknown, maxLen: number, fallback = ''): string => {
        if (typeof val !== 'string') return fallback;
        return val.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen) || fallback;
      };

      const rawName = cleanStr(contact.name, 120);
      const { firstName, lastName } = splitContactName(rawName, email);
      const emailDomain = email.split('@')[1] ?? '';
      const company = cleanStr(contact.company, 140) || emailDomain || 'GrowBizAI Prospect';
      const serviceInterest = cleanStr(contact.serviceInterest, 100, 'AI Automation');
      const budgetRange = cleanStr(contact.budgetRange, 80, 'Custom Scope');
      const message = cleanStr(contact.message, 2000);
      const source =
        body.source === 'consultation' || body.source === 'admin_sync'
          ? body.source
          : 'roi_calculator';

      let computedRoi: {
        presetLabel: string;
        planLabel: string;
        teamSize: number;
        weeklyHoursPerPerson: number;
        hourlyRate: number;
        automationPct: number;
        manualMonthlyCost: number;
        hoursSavedMonthly: number;
        grossMonthlySavings: number;
        netMonthlySavings: number;
        annualNetSavings: number;
        paybackDays: number;
        roiPercent: number;
      } | null = null;

      if (body.roiSummary && typeof body.roiSummary === 'object') {
        const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
          const num = Number(val);
          if (!Number.isFinite(num)) return fallback;
          return Math.min(max, Math.max(min, Math.round(num)));
        };
        const planId =
          typeof body.roiSummary.planId === 'string' &&
          Object.prototype.hasOwnProperty.call(ROI_PLAN_OPTIONS, body.roiSummary.planId)
            ? body.roiSummary.planId
            : 'saas-starter';
        const selectedPlan = ROI_PLAN_OPTIONS[planId];
        const teamSize = clampInt(body.roiSummary.teamSize, 1, 50, 4);
        const weeklyHoursPerPerson = clampInt(body.roiSummary.weeklyHoursPerPerson, 2, 40, 14);
        const hourlyRate = clampInt(body.roiSummary.hourlyRate, 10, 120, 28);
        const automationPct = clampInt(body.roiSummary.automationPct, 50, 90, 80);
        const presetLabel = cleanStr(body.roiSummary.presetLabel, 80, 'AI Automation Workflow');

        const manualMonthlyHours = Math.round(teamSize * weeklyHoursPerPerson * 4.33);
        const manualMonthlyCost = Math.round(manualMonthlyHours * hourlyRate);
        const hoursSavedMonthly = Math.round(manualMonthlyHours * (automationPct / 100));
        const grossMonthlySavings = Math.round(hoursSavedMonthly * hourlyRate);
        const netMonthlySavings = grossMonthlySavings - selectedPlan.monthlyCost;
        const annualNetSavings = netMonthlySavings * 12;
        const paybackDays =
          grossMonthlySavings > 0
            ? Math.max(1, Math.round((selectedPlan.monthlyCost / grossMonthlySavings) * 30))
            : 0;
        const roiPercent =
          selectedPlan.monthlyCost > 0
            ? Math.round(
                ((grossMonthlySavings - selectedPlan.monthlyCost) / selectedPlan.monthlyCost) * 100,
              )
            : 0;

        computedRoi = {
          presetLabel,
          planLabel: selectedPlan.label,
          teamSize,
          weeklyHoursPerPerson,
          hourlyRate,
          automationPct,
          manualMonthlyCost,
          hoursSavedMonthly,
          grossMonthlySavings,
          netMonthlySavings,
          annualNetSavings,
          paybackDays,
          roiPercent,
        };
      }

      const roiLines = computedRoi
        ? [
            `Workflow: ${computedRoi.presetLabel}`,
            `Recommended Plan: ${computedRoi.planLabel}`,
            `Projected Net Savings: ${formatSignedUsdServer(computedRoi.netMonthlySavings)}/mo (${formatSignedUsdServer(computedRoi.annualNetSavings)}/yr)`,
            `Hours Reclaimed: ${computedRoi.hoursSavedMonthly} hrs/mo · Payback: ${computedRoi.paybackDays} days · Est. ROI: ${computedRoi.roiPercent}%`,
            `Inputs: ${computedRoi.teamSize} staff × ${computedRoi.weeklyHoursPerPerson} hrs/wk @ $${computedRoi.hourlyRate}/hr (${computedRoi.automationPct}% automation)`,
          ]
        : [];

      const combinedDescription = [
        `Source: GrowBizAI (${source.replace(/_/g, ' ')})`,
        `Interest: ${serviceInterest} · Budget/Tier: ${budgetRange}`,
        ...roiLines,
        ...(message ? [`Notes: ${message}`] : []),
      ].join('\n');

      const hubspotContactProperties = {
        email,
        firstname: firstName || lastName,
        lastname: firstName ? lastName : '',
        company,
        jobtitle: serviceInterest,
        hs_lead_status: 'NEW',
      };

      const salesforceLeadFields = {
        Email: email,
        FirstName: firstName,
        LastName: lastName,
        Company: company,
        LeadSource:
          source === 'roi_calculator' ? 'GrowBizAI ROI Calculator' : 'GrowBizAI Consultation',
        Status: 'Open - Not Contacted',
        Title: serviceInterest,
        Description: combinedDescription.slice(0, 32000),
      };

      type CrmTargetOutcome = {
        status: 'synced' | 'not_configured' | 'error';
        recordId?: string;
        message: string;
      };

      const results: Partial<Record<'hubspot' | 'salesforce', CrmTargetOutcome>> = {};

      await Promise.all(
        targets.map(async (target) => {
          if (target === 'hubspot') {
            const token = (process.env.HUBSPOT_ACCESS_TOKEN ?? '').trim();
            if (!token) {
              results.hubspot = {
                status: 'not_configured',
                message: 'Set HUBSPOT_ACCESS_TOKEN in server Secrets to push contacts directly to HubSpot.',
              };
              return;
            }

            try {
              const createRes = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ properties: hubspotContactProperties }),
              });

              let contactId: string | undefined;
              if (createRes.status === 409) {
                const patchRes = await fetch(
                  `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(email)}?idProperty=email`,
                  {
                    method: 'PATCH',
                    headers: {
                      Authorization: `Bearer ${token}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ properties: hubspotContactProperties }),
                  },
                );
                if (!patchRes.ok) {
                  results.hubspot = {
                    status: 'error',
                    message: `HubSpot update returned HTTP ${patchRes.status}.`,
                  };
                  return;
                }
                const patched = (await patchRes.json().catch(() => ({}))) as { id?: string };
                contactId = patched.id;
              } else if (!createRes.ok) {
                results.hubspot = {
                  status: 'error',
                  message: `HubSpot API returned HTTP ${createRes.status}.`,
                };
                return;
              } else {
                const created = (await createRes.json().catch(() => ({}))) as { id?: string };
                contactId = created.id;
              }

              if (contactId) {
                await fetch('https://api.hubapi.com/crm/v3/objects/notes', {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    properties: {
                      hs_timestamp: new Date().toISOString(),
                      hs_note_body: combinedDescription,
                    },
                    associations: [
                      {
                        to: { id: contactId },
                        types: [
                          {
                            associationCategory: 'HUBSPOT_DEFINED',
                            associationTypeId: 202,
                          },
                        ],
                      },
                    ],
                  }),
                }).catch(() => undefined);
              }

              results.hubspot = {
                status: 'synced',
                ...(contactId ? { recordId: contactId } : {}),
                message: contactId
                  ? `Synced contact & ROI breakdown to HubSpot (ID: ${contactId}).`
                  : 'Synced contact & ROI breakdown to HubSpot.',
              };
            } catch (err) {
              results.hubspot = {
                status: 'error',
                message: err instanceof Error ? err.message : 'HubSpot request failed.',
              };
            }
          }

          if (target === 'salesforce') {
            const sfToken = (process.env.SALESFORCE_ACCESS_TOKEN ?? '').trim();
            const sfInstance = (process.env.SALESFORCE_INSTANCE_URL ?? '').trim().replace(/\/+$/, '');
            const sfWebhook = (process.env.SALESFORCE_WEBHOOK_URL ?? '').trim();

            if (sfToken && sfInstance) {
              if (!isSafeSalesforceInstanceUrl(sfInstance)) {
                results.salesforce = {
                  status: 'error',
                  message: 'Configured SALESFORCE_INSTANCE_URL is not a valid HTTPS Salesforce domain.',
                };
                return;
              }
              try {
                const sfRes = await fetch(
                  `${sfInstance}/services/data/v61.0/sobjects/Lead/`,
                  {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${sfToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(salesforceLeadFields),
                  },
                );
                const sfData = (await sfRes.json().catch(() => ({}))) as {
                  id?: string;
                  success?: boolean;
                  message?: string;
                };
                if (!sfRes.ok) {
                  results.salesforce = {
                    status: 'error',
                    message: sfData.message || `Salesforce API returned HTTP ${sfRes.status}.`,
                  };
                  return;
                }
                results.salesforce = {
                  status: 'synced',
                  ...(sfData.id ? { recordId: sfData.id } : {}),
                  message: sfData.id
                    ? `Created Salesforce Lead (ID: ${sfData.id}).`
                    : 'Synced lead & ROI breakdown to Salesforce.',
                };
              } catch (err) {
                results.salesforce = {
                  status: 'error',
                  message: err instanceof Error ? err.message : 'Salesforce request failed.',
                };
              }
              return;
            }

            if (sfWebhook) {
              if (!isSafeHttpsWebhookUrl(sfWebhook)) {
                results.salesforce = {
                  status: 'error',
                  message: 'Configured SALESFORCE_WEBHOOK_URL must use a public HTTPS endpoint.',
                };
                return;
              }
              try {
                const hookRes = await fetch(sfWebhook, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    crm: 'salesforce',
                    source,
                    lead: salesforceLeadFields,
                    roiSummary: computedRoi,
                  }),
                });
                if (!hookRes.ok) {
                  results.salesforce = {
                    status: 'error',
                    message: `Salesforce webhook returned HTTP ${hookRes.status}.`,
                  };
                  return;
                }
                results.salesforce = {
                  status: 'synced',
                  message: 'Dispatched lead & ROI breakdown to Salesforce webhook.',
                };
              } catch (err) {
                results.salesforce = {
                  status: 'error',
                  message: err instanceof Error ? err.message : 'Salesforce webhook request failed.',
                };
              }
              return;
            }

            results.salesforce = {
              status: 'not_configured',
              message:
                'Set SALESFORCE_INSTANCE_URL + SALESFORCE_ACCESS_TOKEN (or SALESFORCE_WEBHOOK_URL) in Secrets to push leads directly.',
            };
          }
        }),
      );

      const syncId = `crm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const syncedAt = new Date().toISOString();
      crmServerAuditLog.unshift({
        syncId,
        syncedAt,
        source,
        maskedEmail: maskEmailAddress(email),
        company,
        serviceInterest,
        targets,
        hubspotStatus: results.hubspot?.status ?? 'skipped',
        salesforceStatus: results.salesforce?.status ?? 'skipped',
        projectedNetMonthlySavings: computedRoi ? computedRoi.netMonthlySavings : null,
      });
      if (crmServerAuditLog.length > CRM_AUDIT_LIMIT) {
        crmServerAuditLog.length = CRM_AUDIT_LIMIT;
      }

      void dispatchWebhookEvent('lead.crm_synced', {
        syncId,
        syncedAt,
        source,
        contact: {
          email,
          name: rawName || [firstName, lastName].filter(Boolean).join(' ').trim() || 'Prospect',
          company,
          serviceInterest,
          budgetRange,
        },
        targets,
        results,
        ...(computedRoi ? { roiSummary: computedRoi } : {}),
      }).catch(() => undefined);

      res.json({
        syncId,
        syncedAt,
        results,
        crmPayloads: {
          hubspot: hubspotContactProperties,
          salesforce: salesforceLeadFields,
        },
      });
    },
  );

  // ---------------------------------------------------------------------------
  // Outbound Webhooks Engine (HMAC-SHA256 Signed + SSRF DNS Guard)
  // ---------------------------------------------------------------------------
  type ServerWebhookEventType =
    | 'saas.purchase.submitted'
    | 'saas.purchase.verified'
    | 'saas.trial.started'
    | 'subscription.activated'
    | 'subscription.cancelled'
    | 'subscription.expired'
    | 'subscription.status_changed'
    | 'lead.created'
    | 'lead.crm_synced';

  const SUPPORTED_WEBHOOK_EVENTS: ServerWebhookEventType[] = [
    'saas.purchase.submitted',
    'saas.purchase.verified',
    'saas.trial.started',
    'subscription.activated',
    'subscription.cancelled',
    'subscription.expired',
    'subscription.status_changed',
    'lead.created',
    'lead.crm_synced',
  ];

  const VALID_WEBHOOK_EVENT_SET = new Set<string>(SUPPORTED_WEBHOOK_EVENTS);
  const SUPER_ADMIN_EMAIL = 'niloyparves69@gmail.com';

  interface ServerWebhookEndpoint {
    id: string;
    name: string;
    url: string;
    events: ServerWebhookEventType[];
    isActive: boolean;
    maskedSecret: string;
    signingSecret: string;
    lastStatusCode?: number;
    lastTriggeredAt?: string;
    successCount: number;
    failureCount: number;
    source: 'firestore_sync' | 'env';
  }

  interface ServerWebhookDelivery {
    id: string;
    endpointId: string;
    endpointName: string;
    endpointUrl: string;
    eventType: ServerWebhookEventType;
    status: 'delivered' | 'failed';
    httpStatus?: number;
    durationMs: number;
    payloadPreview: string;
    errorMessage?: string;
    isTest: boolean;
    createdAt: string;
  }

  const webhookRegistry = new Map<string, ServerWebhookEndpoint>();
  const webhookDeliveryLog: ServerWebhookDelivery[] = [];
  const WEBHOOK_DELIVERY_LOG_LIMIT = 250;

  function loadFirebaseWebApiKey(): string {
    const envKey = (process.env.VITE_FIREBASE_API_KEY ?? '').trim();
    if (envKey) return envKey;
    try {
      const raw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
      const parsed = JSON.parse(raw) as { apiKey?: unknown };
      return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    } catch {
      return '';
    }
  }

  const firebaseWebApiKey = loadFirebaseWebApiKey();

  async function verifySuperAdminRequest(req: Request): Promise<{ ok: true; uid: string; email: string } | { ok: false; status: number; error: string }> {
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!firebaseWebApiKey) {
      return { ok: false, status: 503, error: 'Firebase authentication verification is unavailable on server.' };
    }
    if (!token || token.length < 20) {
      return { ok: false, status: 401, error: 'Missing Super Admin authentication token.' };
    }

    try {
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: token }),
        },
      );
      if (!lookupRes.ok) {
        return { ok: false, status: 401, error: 'Invalid or expired authentication session.' };
      }
      const data = (await lookupRes.json().catch(() => ({}))) as {
        users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
      };
      const user = data.users?.[0];
      const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
      if (!user || user.emailVerified !== true || email !== SUPER_ADMIN_EMAIL) {
        return { ok: false, status: 403, error: 'Verified Super Admin privileges required.' };
      }
      return { ok: true, uid: user.localId ?? 'admin', email };
    } catch {
      return { ok: false, status: 502, error: 'Unable to verify Super Admin identity with Firebase Auth.' };
    }
  }

  function isPrivateOrReservedIpAddress(rawIp: string): boolean {
    const normalized = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!normalized) return true;
    const mappedIpv4Match = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(normalized);
    const ip = mappedIpv4Match ? mappedIpv4Match[1] : normalized;
    const ipVersion = net.isIP(ip);
    if (ipVersion === 4) {
      const parts = ip.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
      if (a === 169 && b === 254) return true; // Link-local / metadata 169.254.0.0/16
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 192 && b === 0) return true;
      if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
      if (a >= 224) return true; // Multicast & reserved
      return false;
    }
    if (ipVersion === 6) {
      if (ip === '::' || ip === '::1') return true;
      if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('ff')) {
        return true;
      }
      return false;
    }
    return true;
  }

  async function validateOutboundWebhookUrl(rawUrl: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 300) {
      return { ok: false, error: 'Webhook URL must be between 10 and 300 characters.' };
    }
    if (!isSafeHttpsWebhookUrl(trimmed)) {
      return { ok: false, error: 'Webhook URL must use a public HTTPS domain (localhost/private networks are blocked).' };
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { ok: false, error: 'Malformed webhook URL.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Webhook URLs must not contain embedded credentials.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (net.isIP(host) && isPrivateOrReservedIpAddress(host)) {
      return { ok: false, error: 'Private or reserved IP destinations are blocked.' };
    }
    try {
      const records = await dns.lookup(host, { all: true, verbatim: true });
      if (!records || records.length === 0) {
        return { ok: false, error: 'Webhook hostname could not be resolved.' };
      }
      for (const rec of records) {
        if (isPrivateOrReservedIpAddress(rec.address)) {
          return { ok: false, error: 'Webhook hostname resolves to a restricted internal network address.' };
        }
      }
    } catch {
      return { ok: false, error: 'Unable to resolve webhook hostname over DNS.' };
    }
    return { ok: true, url: parsed.toString() };
  }

  function maskSigningSecret(secret: string): string {
    const clean = secret.trim();
    if (clean.length <= 10) return 'whsec_••••';
    const tail = clean.slice(-4);
    const prefix = clean.startsWith('whsec_') ? 'whsec_' : '';
    return `${prefix}••••${tail}`;
  }

  // Bootstrap optional env-configured webhook endpoint in memory
  (() => {
    const envHookUrl = (process.env.OUTBOUND_WEBHOOK_URL ?? '').trim();
    const envHookSecret = (process.env.OUTBOUND_WEBHOOK_SECRET ?? '').trim();
    if (envHookUrl && isSafeHttpsWebhookUrl(envHookUrl) && envHookSecret.length >= 16) {
      webhookRegistry.set('env-default-webhook', {
        id: 'env-default-webhook',
        name: 'Environment Configured Webhook',
        url: envHookUrl,
        events: [...SUPPORTED_WEBHOOK_EVENTS],
        isActive: true,
        maskedSecret: maskSigningSecret(envHookSecret),
        signingSecret: envHookSecret,
        successCount: 0,
        failureCount: 0,
        source: 'env',
      });
    }
  })();

  function sanitizeWebhookPayloadData(raw: unknown): Record<string, unknown> {
    const cleanValue = (val: unknown, depth = 0): unknown => {
      if (depth > 4) return undefined;
      if (val === null || typeof val === 'boolean') return val;
      if (typeof val === 'number') return Number.isFinite(val) ? val : null;
      if (typeof val === 'string') return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').slice(0, 500);
      if (Array.isArray(val)) {
        return val.slice(0, 20).map((item) => cleanValue(item, depth + 1)).filter((item) => item !== undefined);
      }
      if (typeof val === 'object') {
        const obj: Record<string, unknown> = {};
        const entries = Object.entries(val as Record<string, unknown>).slice(0, 30);
        for (const [k, v] of entries) {
          const lowerKey = k.toLowerCase();
          if (lowerKey.includes('secret') || lowerKey.includes('password') || lowerKey.includes('token')) {
            continue;
          }
          const cleaned = cleanValue(v, depth + 1);
          if (cleaned !== undefined) {
            obj[k.slice(0, 64)] = cleaned;
          }
        }
        return obj;
      }
      return undefined;
    };
    const result = cleanValue(raw, 0);
    return result && typeof result === 'object' && !Array.isArray(result)
      ? (result as Record<string, unknown>)
      : {};
  }

  interface ServerWebhookLiveTrace {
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

  const SENSITIVE_RESPONSE_HEADER_NAMES = new Set([
    'set-cookie',
    'set-cookie2',
    'authorization',
    'proxy-authenticate',
    'www-authenticate',
  ]);

  function extractSafeResponseHeaders(headers: Headers): Record<string, string> {
    const out: Record<string, string> = {};
    let count = 0;
    headers.forEach((value, key) => {
      if (count >= 24) return;
      const lower = key.toLowerCase();
      if (SENSITIVE_RESPONSE_HEADER_NAMES.has(lower)) return;
      out[key.slice(0, 80)] = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').slice(0, 300);
      count += 1;
    });
    return out;
  }

  async function deliverToSingleWebhookWithTrace(
    endpoint: ServerWebhookEndpoint,
    eventType: ServerWebhookEventType,
    data: Record<string, unknown>,
    isTest: boolean,
  ): Promise<{ delivery: ServerWebhookDelivery; liveTrace: ServerWebhookLiveTrace }> {
    const startedAt = Date.now();
    const deliveryId = `whd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const eventId = `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();

    const envelope = {
      id: eventId,
      deliveryId,
      type: eventType,
      apiVersion: '2026-12-01',
      createdAt,
      livemode: !isTest,
      data,
    };
    const bodyJson = JSON.stringify(envelope);
    const payloadPreview = bodyJson.slice(0, 3800);

    const urlValidation = await validateOutboundWebhookUrl(endpoint.url);
    if (!urlValidation.ok) {
      const durationMs = Date.now() - startedAt;
      const delivery: ServerWebhookDelivery = {
        id: deliveryId,
        endpointId: endpoint.id,
        endpointName: endpoint.name,
        endpointUrl: endpoint.url,
        eventType,
        status: 'failed',
        durationMs,
        payloadPreview,
        errorMessage: urlValidation.error,
        isTest,
        createdAt,
      };
      endpoint.failureCount += 1;
      endpoint.lastTriggeredAt = createdAt;
      webhookDeliveryLog.unshift(delivery);
      if (webhookDeliveryLog.length > WEBHOOK_DELIVERY_LOG_LIMIT) {
        webhookDeliveryLog.length = WEBHOOK_DELIVERY_LOG_LIMIT;
      }
      recordWorkflowExecution({
        workflow: 'Webhooks',
        routeLabel: `Webhook · ${eventType}`,
        method: 'OUTBOUND',
        statusCode: 0,
        ok: false,
        durationMs,
      });
      return {
        delivery,
        liveTrace: {
          deliveryId,
          eventId,
          targetUrl: endpoint.url,
          requestHeaders: {
            'Content-Type': 'application/json',
            'User-Agent': 'GrowBizAI-Webhooks/1.0',
            'X-GrowBiz-Event': eventType,
            'X-GrowBiz-Delivery': deliveryId,
          },
          requestBody: bodyJson,
          responseHeaders: {},
          responseBody: '',
          responseTruncated: false,
          durationMs,
          networkError: urlValidation.error,
        },
      };
    }

    const timestampSec = Math.floor(Date.now() / 1000);
    const signedPayload = `${timestampSec}.${bodyJson}`;
    const signatureHex = crypto
      .createHmac('sha256', endpoint.signingSecret)
      .update(signedPayload)
      .digest('hex');

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'GrowBizAI-Webhooks/1.0',
      'X-GrowBiz-Event': eventType,
      'X-GrowBiz-Delivery': deliveryId,
      'X-GrowBiz-Timestamp': String(timestampSec),
      'X-GrowBiz-Signature': `t=${timestampSec},v1=${signatureHex}`,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(urlValidation.url, {
        method: 'POST',
        headers: requestHeaders,
        body: bodyJson,
        redirect: 'manual',
        signal: controller.signal,
      });

      const rawResponseText = await response.text().catch(() => '');
      const durationMs = Date.now() - startedAt;
      const responseTruncated = rawResponseText.length > 4000;
      const responseBody = rawResponseText.slice(0, 4000);
      const responseHeaders = extractSafeResponseHeaders(response.headers);
      const delivered = response.status >= 200 && response.status < 300;
      const delivery: ServerWebhookDelivery = {
        id: deliveryId,
        endpointId: endpoint.id,
        endpointName: endpoint.name,
        endpointUrl: endpoint.url,
        eventType,
        status: delivered ? 'delivered' : 'failed',
        httpStatus: response.status,
        durationMs,
        payloadPreview,
        ...(!delivered
          ? {
              errorMessage:
                response.status >= 300 && response.status < 400
                  ? `Endpoint attempted HTTP ${response.status} redirect (redirects disabled for security).`
                  : `Receiver responded with HTTP ${response.status}.`,
            }
          : {}),
        isTest,
        createdAt,
      };

      endpoint.lastStatusCode = response.status;
      endpoint.lastTriggeredAt = createdAt;
      if (delivered) {
        endpoint.successCount += 1;
      } else {
        endpoint.failureCount += 1;
      }

      webhookDeliveryLog.unshift(delivery);
      if (webhookDeliveryLog.length > WEBHOOK_DELIVERY_LOG_LIMIT) {
        webhookDeliveryLog.length = WEBHOOK_DELIVERY_LOG_LIMIT;
      }
      recordWorkflowExecution({
        workflow: 'Webhooks',
        routeLabel: `Webhook · ${eventType}`,
        method: 'OUTBOUND',
        statusCode: response.status,
        ok: delivered,
        durationMs,
      });
      return {
        delivery,
        liveTrace: {
          deliveryId,
          eventId,
          targetUrl: urlValidation.url,
          requestHeaders,
          requestBody: bodyJson,
          responseStatus: response.status,
          responseStatusText: response.statusText || '',
          responseHeaders,
          responseBody,
          responseTruncated,
          durationMs,
          ...(delivery.errorMessage ? { networkError: delivery.errorMessage } : {}),
        },
      };
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Webhook request timed out after 8,000ms.'
          : err instanceof Error
            ? err.message.slice(0, 300)
            : 'Outbound webhook network error.';

      const delivery: ServerWebhookDelivery = {
        id: deliveryId,
        endpointId: endpoint.id,
        endpointName: endpoint.name,
        endpointUrl: endpoint.url,
        eventType,
        status: 'failed',
        durationMs,
        payloadPreview,
        errorMessage: message,
        isTest,
        createdAt,
      };
      endpoint.failureCount += 1;
      endpoint.lastTriggeredAt = createdAt;
      webhookDeliveryLog.unshift(delivery);
      if (webhookDeliveryLog.length > WEBHOOK_DELIVERY_LOG_LIMIT) {
        webhookDeliveryLog.length = WEBHOOK_DELIVERY_LOG_LIMIT;
      }
      recordWorkflowExecution({
        workflow: 'Webhooks',
        routeLabel: `Webhook · ${eventType}`,
        method: 'OUTBOUND',
        statusCode: 0,
        ok: false,
        durationMs,
      });
      return {
        delivery,
        liveTrace: {
          deliveryId,
          eventId,
          targetUrl: urlValidation.url,
          requestHeaders,
          requestBody: bodyJson,
          responseHeaders: {},
          responseBody: '',
          responseTruncated: false,
          durationMs,
          networkError: message,
        },
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function deliverToSingleWebhook(
    endpoint: ServerWebhookEndpoint,
    eventType: ServerWebhookEventType,
    data: Record<string, unknown>,
    isTest: boolean,
  ): Promise<ServerWebhookDelivery> {
    const { delivery } = await deliverToSingleWebhookWithTrace(endpoint, eventType, data, isTest);
    return delivery;
  }

  async function dispatchWebhookEvent(
    eventType: ServerWebhookEventType,
    rawData: Record<string, unknown>,
  ): Promise<{
    eventType: ServerWebhookEventType;
    matchedEndpoints: number;
    deliveredCount: number;
    failedCount: number;
    deliveries: ServerWebhookDelivery[];
  }> {
    const sanitizedData = sanitizeWebhookPayloadData(rawData);
    const matched = Array.from(webhookRegistry.values()).filter(
      (ep) => ep.isActive && ep.events.includes(eventType),
    );
    if (matched.length === 0) {
      return {
        eventType,
        matchedEndpoints: 0,
        deliveredCount: 0,
        failedCount: 0,
        deliveries: [],
      };
    }

    const deliveries = await Promise.all(
      matched.map((ep) => deliverToSingleWebhook(ep, eventType, sanitizedData, false)),
    );
    const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;
    return {
      eventType,
      matchedEndpoints: matched.length,
      deliveredCount,
      failedCount: deliveries.length - deliveredCount,
      deliveries,
    };
  }

  app.get('/api/admin/webhooks', async (req: Request, res: Response) => {
    const auth = await verifySuperAdminRequest(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const endpoints = Array.from(webhookRegistry.values()).map(
      ({ signingSecret: _omitted, ...safeEndpoint }) => safeEndpoint,
    );

    res.json({
      supportedEvents: SUPPORTED_WEBHOOK_EVENTS,
      endpoints,
      deliveries: webhookDeliveryLog.slice(0, 100),
    });
  });

  app.post(
    '/api/admin/webhooks/sync',
    express.json({ limit: '128kb' }),
    async (req: Request, res: Response) => {
      const auth = await verifySuperAdminRequest(req);
      if (!auth.ok) {
        res.status(auth.status).json({ error: auth.error });
        return;
      }

      const body = (req.body ?? {}) as { endpoints?: unknown };
      const rawList = Array.isArray(body.endpoints) ? body.endpoints.slice(0, 50) : [];

      for (const [id, entry] of webhookRegistry.entries()) {
        if (entry.source === 'firestore_sync') {
          webhookRegistry.delete(id);
        }
      }

      let syncedCount = 0;
      for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 128) : '';
        const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 100) : '';
        const url = typeof rec.url === 'string' ? rec.url.trim().slice(0, 300) : '';
        const signingSecret =
          typeof rec.signingSecret === 'string' ? rec.signingSecret.trim().slice(0, 160) : '';
        const rawEvents = Array.isArray(rec.events) ? rec.events : [];
        const events = rawEvents.filter(
          (evt): evt is ServerWebhookEventType =>
            typeof evt === 'string' && VALID_WEBHOOK_EVENT_SET.has(evt),
        );

        if (
          !id ||
          !/^[a-zA-Z0-9_-]+$/.test(id) ||
          !name ||
          !isSafeHttpsWebhookUrl(url) ||
          signingSecret.length < 16 ||
          events.length === 0
        ) {
          continue;
        }

        webhookRegistry.set(id, {
          id,
          name,
          url,
          events,
          isActive: rec.isActive !== false,
          maskedSecret:
            typeof rec.maskedSecret === 'string' && rec.maskedSecret.trim()
              ? rec.maskedSecret.trim().slice(0, 40)
              : maskSigningSecret(signingSecret),
          signingSecret,
          successCount: Number.isFinite(Number(rec.successCount)) ? Number(rec.successCount) : 0,
          failureCount: Number.isFinite(Number(rec.failureCount)) ? Number(rec.failureCount) : 0,
          ...(Number.isFinite(Number(rec.lastStatusCode))
            ? { lastStatusCode: Number(rec.lastStatusCode) }
            : {}),
          ...(typeof rec.lastTriggeredAt === 'string' && rec.lastTriggeredAt
            ? { lastTriggeredAt: rec.lastTriggeredAt }
            : {}),
          source: 'firestore_sync',
        });
        syncedCount += 1;
      }

      res.json({
        syncedCount,
        totalActiveEndpoints: Array.from(webhookRegistry.values()).filter((e) => e.isActive).length,
      });
    },
  );

  app.post(
    '/api/admin/webhooks/test',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const auth = await verifySuperAdminRequest(req);
      if (!auth.ok) {
        res.status(auth.status).json({ error: auth.error });
        return;
      }

      const body = (req.body ?? {}) as {
        endpointId?: unknown;
        name?: unknown;
        url?: unknown;
        signingSecret?: unknown;
        eventType?: unknown;
        customPayload?: unknown;
      };

      const endpointId =
        typeof body.endpointId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(body.endpointId.trim())
          ? body.endpointId.trim()
          : 'wh_test_endpoint';
      const existingEndpoint = webhookRegistry.get(endpointId);

      const url = typeof body.url === 'string' && body.url.trim()
        ? body.url.trim()
        : existingEndpoint?.url ?? '';
      const name = typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 100)
        : existingEndpoint?.name ?? 'Webhook Test Target';
      const signingSecret = typeof body.signingSecret === 'string' && body.signingSecret.trim().length >= 16
        ? body.signingSecret.trim().slice(0, 160)
        : existingEndpoint?.signingSecret ?? 'whsec_test_preview_signing_key';
      const eventType: ServerWebhookEventType =
        typeof body.eventType === 'string' && VALID_WEBHOOK_EVENT_SET.has(body.eventType)
          ? (body.eventType as ServerWebhookEventType)
          : 'saas.purchase.submitted';

      const urlCheck = await validateOutboundWebhookUrl(url);
      if (!urlCheck.ok) {
        res.status(400).json({ error: urlCheck.error });
        return;
      }

      if (
        body.customPayload !== undefined &&
        body.customPayload !== null &&
        (typeof body.customPayload !== 'object' || Array.isArray(body.customPayload))
      ) {
        res.status(400).json({ error: 'Custom test payload data must be a JSON object.' });
        return;
      }

      const defaultSampleData: Record<string, unknown> =
        eventType === 'subscription.activated' ||
        eventType === 'subscription.cancelled' ||
        eventType === 'subscription.expired' ||
        eventType === 'subscription.status_changed'
          ? {
              subscriptionId: `sub-test-${Date.now()}`,
              previousStatus:
                eventType === 'subscription.activated'
                  ? 'PENDING'
                  : eventType === 'subscription.status_changed'
                    ? 'PENDING'
                    : 'ACTIVE',
              newStatus:
                eventType === 'subscription.activated'
                  ? 'ACTIVE'
                  : eventType === 'subscription.cancelled'
                    ? 'CANCELLED'
                    : eventType === 'subscription.expired'
                      ? 'EXPIRED'
                      : 'ACTIVE',
              productId: 'flowsync-crm',
              productName: 'FlowSync CRM',
              planId: 'flowsync-pro-monthly',
              planName: 'Growth Monthly Plan',
              billingCycle: 'MONTHLY',
              amountUsd: 99,
              userEmail: 'ops.lead@acme-robotics.io',
              userName: 'Alex Rivera',
              companyName: 'Acme Robotics',
              websiteUrl: 'https://acme-robotics.io',
              validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              crmTarget: 'hubspot',
            }
          : eventType === 'lead.crm_synced'
          ? {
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
            }
          : eventType === 'lead.created'
            ? {
                leadId: `lead-test-${Date.now()}`,
                name: 'Alex Rivera',
                email: 'alex.ops@acme-robotics.io',
                company: 'Acme Robotics',
                serviceInterest: 'AI Consultation',
                budgetRange: '$3,000 - $10,000',
                status: 'NEW',
              }
            : eventType === 'saas.trial.started'
              ? {
                  subscriptionId: `sub-test-${Date.now()}`,
                  productId: 'flowsync-crm',
                  productName: 'FlowSync CRM',
                  planName: '14-Day Free Trial',
                  billingCycle: 'MONTHLY',
                  amountUsd: 0,
                  userEmail: 'trial.user@acme-robotics.io',
                  status: 'TRIAL_ACTIVE',
                }
              : {
                  paymentId: `airtm-test-${Date.now()}`,
                  productId: 'medicore-hms',
                  productName: 'MediCore HMS',
                  planName: 'One-Time / Lifetime License',
                  billingCycle: 'LIFETIME',
                  amountUsd: 599,
                  paymentMethod: 'AIRTM',
                  transactionId: 'TEST-TX-998811',
                  userEmail: 'buyer@acme-robotics.io',
                  status:
                    eventType === 'saas.purchase.verified' ? 'VERIFIED' : 'PENDING_VERIFICATION',
                };

      const payloadData =
        body.customPayload && typeof body.customPayload === 'object'
          ? sanitizeWebhookPayloadData(body.customPayload)
          : defaultSampleData;

      const useMatchedEndpoint =
        existingEndpoint && existingEndpoint.url === urlCheck.url ? existingEndpoint : undefined;

      const targetEndpoint: ServerWebhookEndpoint = useMatchedEndpoint ?? {
        id: endpointId,
        name,
        url: urlCheck.url,
        events: [eventType],
        isActive: true,
        maskedSecret: maskSigningSecret(signingSecret),
        signingSecret,
        successCount: 0,
        failureCount: 0,
        source: 'firestore_sync',
      };

      const { delivery, liveTrace } = await deliverToSingleWebhookWithTrace(
        targetEndpoint,
        eventType,
        payloadData,
        true,
      );
      res.json({ delivery, liveTrace });
    },
  );

  app.post(
    '/api/webhooks/dispatch',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkCrmRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many event dispatch requests. Please wait a minute.' });
        return;
      }

      const body = (req.body ?? {}) as { eventType?: unknown; data?: unknown };
      if (typeof body.eventType !== 'string' || !VALID_WEBHOOK_EVENT_SET.has(body.eventType)) {
        res.status(400).json({ error: 'Unsupported webhook event type.' });
        return;
      }
      const eventType = body.eventType as ServerWebhookEventType;

      if (
        eventType === 'saas.purchase.verified' ||
        eventType === 'subscription.activated' ||
        eventType === 'subscription.cancelled' ||
        eventType === 'subscription.expired' ||
        eventType === 'subscription.status_changed'
      ) {
        const adminCheck = await verifySuperAdminRequest(req);
        if (!adminCheck.ok) {
          res.status(adminCheck.status).json({ error: adminCheck.error });
          return;
        }
      }

      const payloadData =
        body.data && typeof body.data === 'object' && !Array.isArray(body.data)
          ? sanitizeWebhookPayloadData(body.data)
          : {};

      const summary = await dispatchWebhookEvent(eventType, payloadData);
      res.json(summary);
    },
  );

  const httpServer = http.createServer(app);
  const liveTranslateWss = new WebSocketServer({ noServer: true });
  const telemetryWss = new WebSocketServer({ noServer: true });

  const telemetryHeartbeatTimer = setInterval(() => {
    broadcastTelemetryMessage({
      type: 'heartbeat',
      activeConnections: telemetryClients.size,
      serverTime: new Date().toISOString(),
    });
  }, 25_000);
  telemetryHeartbeatTimer.unref?.();

  telemetryWss.on('connection', (clientWs) => {
    if (telemetryClients.size >= TELEMETRY_MAX_WS_CLIENTS) {
      clientWs.close(1013, 'Telemetry stream busy');
      return;
    }
    telemetryClients.add(clientWs);

    try {
      const initial: WorkflowTelemetryWsMessage = {
        type: 'snapshot',
        payload: buildTelemetrySnapshot(),
      };
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(initial));
      }
    } catch {
      telemetryClients.delete(clientWs);
    }

    const removeClient = () => {
      telemetryClients.delete(clientWs);
    };
    clientWs.on('close', removeClient);
    clientWs.on('error', removeClient);
  });

  httpServer.on('upgrade', (request, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(request.url ?? '', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname === '/ws/telemetry') {
      telemetryWss.handleUpgrade(request, socket, head, (ws) => {
        telemetryWss.emit('connection', ws, request);
      });
      return;
    }
    if (pathname !== '/api/live-translate/ws') {
      return;
    }

    liveTranslateWss.handleUpgrade(request, socket, head, (ws) => {
      liveTranslateWss.emit('connection', ws, request);
    });
  });

  liveTranslateWss.on('connection', async (clientWs, request) => {
    const wsClientIp =
      (typeof request.headers['x-forwarded-for'] === 'string'
        ? request.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      request.socket.remoteAddress ||
      'unknown';
    if (liveTranslateWss.clients.size > LIVE_TRANSLATE_MAX_WS_CLIENTS) {
      clientWs.close(1013, 'Live translation capacity reached. Please retry shortly.');
      return;
    }
    if (!liveTranslateWsLimiter(wsClientIp)) {
      clientWs.close(1008, 'Rate limit exceeded. Please wait before reconnecting.');
      return;
    }
    if (!liveAi) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: 'Server AI configuration is unavailable.' }));
      }
      clientWs.close();
      return;
    }

    let targetLanguageCode = 'es';
    let presetVoiceName = '';
    let echoTargetLanguage = false;

    try {
      const reqUrl = new URL(request.url ?? '', 'http://localhost');
      const rawLang = (reqUrl.searchParams.get('targetLanguageCode') ?? 'es').trim();
      if (/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(rawLang)) {
        targetLanguageCode = rawLang;
      }
      const rawVoice = (reqUrl.searchParams.get('voiceName') ?? '').trim();
      if (
        rawVoice &&
        rawVoice !== 'auto' &&
        !rawVoice.startsWith('voice_') &&
        !rawVoice.startsWith('voicekey_') &&
        /^[a-zA-Z0-9_\- ]{1,64}$/.test(rawVoice)
      ) {
        presetVoiceName = rawVoice;
      }
      echoTargetLanguage = reqUrl.searchParams.get('echoTargetLanguage') === 'true';
    } catch {
      // Keep validated defaults
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closedByClient = false;

    clientWs.on('close', () => {
      closedByClient = true;
      if (session) {
        try {
          session.close();
        } catch {
          // ignore close errors
        }
        session = null;
      }
    });

    clientWs.on('error', () => {
      closedByClient = true;
      if (session) {
        try {
          session.close();
        } catch {
          // ignore close errors
        }
        session = null;
      }
    });

    clientWs.on('message', (rawData) => {
      if (!session || closedByClient) return;
      try {
        const parsed = JSON.parse(rawData.toString()) as { audio?: string };
        if (typeof parsed.audio === 'string' && parsed.audio.length > 0) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // ignore malformed frames
      }
    });

    try {
      session = await liveAi.live.connect({
        model: 'gemini-4-live-translate',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage,
          },
          ...(presetVoiceName
            ? {
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: presetVoiceName } },
                },
              }
            : {}),
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'ready',
                  targetLanguageCode,
                  voiceName: presetVoiceName || 'auto',
                }),
              );
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text }),
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text }),
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onerror: (err: unknown) => {
            const msg = err instanceof Error ? err.message : 'Live translation error occurred.';
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ error: msg }));
            }
          },
          onclose: (event: { reason?: string }) => {
            if (!closedByClient && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'closed',
                  reason: event?.reason || 'Live translation session closed.',
                }),
              );
              clientWs.close();
            }
          },
        },
      });

      if (closedByClient) {
        try {
          session.close();
        } catch {
          // ignore
        }
        session = null;
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to connect to Gemini Live Translate.';
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: message }));
        clientWs.close();
      }
    }
  });

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: { overlay: false },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`GrowBizAI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GrowBizAI server:', err);
  process.exit(1);
});
