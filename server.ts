import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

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
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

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

  const httpServer = http.createServer(app);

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
