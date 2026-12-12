export const INTRO_VIDEO_DURATION = 60;
export const INTRO_VIDEO_WIDTH = 1280;
export const INTRO_VIDEO_HEIGHT = 720;

export interface VideoSceneChapter {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  narration: string;
}

export const INTRO_VIDEO_CHAPTERS: VideoSceneChapter[] = [
  {
    id: 'hook',
    label: '01. Hook',
    startSec: 0,
    endSec: 8.5,
    narration:
      'Welcome to GrowBizAI. Replace manual work with intelligent AI systems across sixteen commercial SaaS products built to scale your business.',
  },
  {
    id: 'core-vertical',
    label: '02. Core & Vertical SaaS',
    startSec: 8.5,
    endSec: 23.0,
    narration:
      'Start with our core operations and growth platforms: MediCore HMS, FlowSync CRM, LexVault AI, OmniBot, NeuralLead, and AI E-Commerce Content Studio—automating healthcare, legal compliance, customer support, and B2B revenue.',
  },
  {
    id: 'content-outbound',
    label: '03. AI Content & Outbound',
    startSec: 23.0,
    endSec: 37.5,
    narration:
      'Next, accelerate daily execution with Personal AI Assistant, DescriboAI, LeadFlow AI, BillFlow AI, and ClipForge AI—covering custom assistants, marketplace listings, cold outreach, OCR invoicing, and viral video clips.',
  },
  {
    id: 'voice-edtech-erp',
    label: '04. Voice, EdTech & ERP',
    startSec: 37.5,
    endSec: 52.0,
    narration:
      'Complete your stack with VoxFlow AI voice agents, EduFlow and CoachPulse education ERPs, multi-tenant GrowBiz ERP, and GrowBiz Keyword Pro for instant AI search intelligence.',
  },
  {
    id: 'cta',
    label: '05. Get Started',
    startSec: 52.0,
    endSec: 60.0,
    narration:
      'Explore all sixteen SaaS platforms with a fourteen-day free trial, or book an AI consultation today.',
  },
];

interface ShowcaseProductCard {
  num: string;
  name: string;
  category: string;
  price: string;
  summary: string;
  highlight: string;
  accent: string;
}

const SCENE2_PRODUCTS: ShowcaseProductCard[] = [
  {
    num: '01',
    name: 'MediCore HMS',
    category: 'Healthcare Operations',
    price: '$29/mo',
    summary: 'OPD/IPD triage, automated WhatsApp appointment reminders & lab billing.',
    highlight: 'Ward Roster & Diagnostic Sync',
    accent: '#10B981',
  },
  {
    num: '02',
    name: 'FlowSync CRM',
    category: 'Revenue Automation',
    price: '$49/mo',
    summary: 'Omnichannel WhatsApp & web lead qualification synced to HubSpot & Pipedrive.',
    highlight: '<15s Automated Lead Routing',
    accent: '#FBBF24',
  },
  {
    num: '03',
    name: 'LexVault AI',
    category: 'Compliance & Legal Ops',
    price: '$79/mo',
    summary: 'Contract clause risk scoring, 90-day renewal alerts & SOC2/GDPR audits.',
    highlight: 'Citation-Backed Clause Review',
    accent: '#38BDF8',
  },
  {
    num: '04',
    name: 'OmniBot',
    category: 'Omnichannel AI Support',
    price: '$39/mo',
    summary: '24/7 WhatsApp, Messenger & web chat triage with SOP citations & live handoff.',
    highlight: '99.9% Uptime Support Triage',
    accent: '#10B981',
  },
  {
    num: '05',
    name: 'NeuralLead',
    category: 'B2B Lead Intelligence',
    price: '$59/mo',
    summary: 'Prospect enrichment, ICP intent scoring & personalized email/LinkedIn outreach.',
    highlight: 'Auto CRM & Calendar Booking',
    accent: '#A78BFA',
  },
  {
    num: '06',
    name: 'AI E-Commerce Content Studio',
    category: 'E-Commerce Automation',
    price: '$49/mo',
    summary: 'Bulk SKU copywriting, Shopify/WooCommerce sync & conversion A/B ad copy.',
    highlight: '10x Faster Catalog Publishing',
    accent: '#FBBF24',
  },
];

const SCENE3_PRODUCTS: ShowcaseProductCard[] = [
  {
    num: '07',
    name: 'Personal AI Assistant',
    category: 'AI Assistant SaaS',
    price: '$49/mo',
    summary: 'Multi-template Gemini workspace with custom personas & private SOP grounding.',
    highlight: 'Streaming AI & Quota Controls',
    accent: '#10B981',
  },
  {
    num: '08',
    name: 'DescriboAI',
    category: 'Product & Media AI',
    price: '$35/mo',
    summary: 'Vision-to-copy product descriptions, alt-text & 12-language marketplace listings.',
    highlight: 'Amazon, Etsy & Shopify Ready',
    accent: '#38BDF8',
  },
  {
    num: '09',
    name: 'LeadFlow AI',
    category: 'B2B Outbound SaaS',
    price: '$29/mo',
    summary: 'n8n lead scraper, CSV importer & Gemini AI custom icebreakers on autopilot.',
    highlight: '1-Click n8n Email Dispatch',
    accent: '#FBBF24',
  },
  {
    num: '10',
    name: 'BillFlow AI',
    category: 'AI Fintech SaaS',
    price: '$19/mo',
    summary: 'Smart multi-currency invoice builder, Gemini OCR receipt scanner & real-time net profit analytics.',
    highlight: 'OCR Receipts, PDF Invoices & Tax Readiness',
    accent: '#10B981',
  },
  {
    num: '11',
    name: 'ClipForge AI',
    category: 'Creator Video SaaS',
    price: '$49/mo',
    summary: 'Turn long videos into 9:16 viral short clips with dynamic captions, X threads & SEO blog posts.',
    highlight: '1-100 Virality Scoring & Multi-Format Repurposing',
    accent: '#A78BFA',
  },
];

const SCENE4_PRODUCTS: ShowcaseProductCard[] = [
  {
    num: '12',
    name: 'VoxFlow AI',
    category: 'AI Voice Agent SaaS',
    price: '$9/mo',
    summary: '24/7 human-like AI voice agents with live call simulation, sentiment & action logs.',
    highlight: '14-Day Free Trial · Voice Cloning',
    accent: '#10B981',
  },
  {
    num: '13',
    name: 'EduFlow',
    category: 'EdTech Multi-Tenant SaaS',
    price: '$39/mo',
    summary: 'School & college ERP with recurring USD billing, 4.0 GPA report cards & parent portal.',
    highlight: 'Super Admin MRR & Auto-Billing',
    accent: '#38BDF8',
  },
  {
    num: '14',
    name: 'CoachPulse',
    category: 'Coaching & Test Prep SaaS',
    price: '$9/mo',
    summary: 'Batch timetables, merit rankings, SMS/WhatsApp absent alerts & thermal fee receipts.',
    highlight: '14-Day Free Trial · Tutor ERP',
    accent: '#FBBF24',
  },
  {
    num: '15',
    name: 'GrowBiz ERP',
    category: 'Multi-Tenant B2B ERP',
    price: '$79/mo',
    summary: 'Strictly isolated tenant_id workspace for SKU inventory, GST/VAT invoices, expenses & HR payroll.',
    highlight: 'Inventory, Sales Ledger & Monthly Salary Engine',
    accent: '#10B981',
  },
  {
    num: '16',
    name: 'GrowBiz Keyword Pro',
    category: 'AI SEO & Keyword Intelligence',
    price: '$9/mo',
    summary: 'Discover 20+ keywords per query with Volume, KD% difficulty badges, competitor SEO outlines & CSV exports.',
    highlight: '14-Day Free Trial · Real-Time SERP Insights',
    accent: '#FBBF24',
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function fadeWindow(time: number, start: number, end: number, fadeIn = 0.4, fadeOut = 0.35): number {
  if (time < start || time > end) return 0;
  const inAlpha = fadeIn > 0 ? clamp01((time - start) / fadeIn) : 1;
  const outAlpha = fadeOut > 0 ? clamp01((end - time) / fadeOut) : 1;
  return Math.min(inAlpha, outAlpha);
}

function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, Math.min(INTRO_VIDEO_DURATION, Math.floor(seconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  opts?: {
    fill?: string;
    border?: string;
    highlightGold?: boolean;
  },
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = opts?.fill ?? 'rgba(11, 20, 42, 0.88)';
  ctx.fill();

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (opts?.highlightGold) {
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.78)');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0.55)');
  } else {
    grad.addColorStop(0, 'rgba(51, 65, 85, 0.78)');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0.36)');
  }
  ctx.lineWidth = opts?.highlightGold ? 2 : 1.5;
  ctx.strokeStyle = opts?.border ?? grad;
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawBackdrop(ctx: CanvasRenderingContext2D, time: number) {
  const W = INTRO_VIDEO_WIDTH;
  const H = INTRO_VIDEO_HEIGHT;

  ctx.fillStyle = '#060B19';
  ctx.fillRect(0, 0, W, H);

  const driftX = Math.sin(time * 0.32) * 44;
  const driftY = Math.cos(time * 0.24) * 30;

  const emGrad = ctx.createRadialGradient(
    340 + driftX,
    140 + driftY,
    10,
    340 + driftX,
    140 + driftY,
    540,
  );
  emGrad.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
  emGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = emGrad;
  ctx.fillRect(0, 0, W, H);

  const goldGrad = ctx.createRadialGradient(
    980 - driftX,
    560 - driftY,
    10,
    980 - driftX,
    560 - driftY,
    500,
  );
  goldGrad.addColorStop(0, 'rgba(251, 191, 36, 0.11)');
  goldGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  for (let x = 64; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 64; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawChromeHeaderAndProgress(ctx: CanvasRenderingContext2D, time: number) {
  const W = INTRO_VIDEO_WIDTH;
  const H = INTRO_VIDEO_HEIGHT;

  ctx.save();
  const brandGrad = ctx.createLinearGradient(64, 0, 210, 0);
  brandGrad.addColorStop(0, '#FDE68A');
  brandGrad.addColorStop(0.55, '#FBBF24');
  brandGrad.addColorStop(1, '#F59E0B');

  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = brandGrad;
  ctx.textBaseline = 'middle';
  ctx.fillText('GrowBizAI', 64, 44);
  const brandWidth = ctx.measureText('GrowBizAI').width;

  ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('16 Commercial AI SaaS Platforms · Agency Venture Studio', 64 + brandWidth + 16, 45);

  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'right';
  ctx.fillText(`${formatTimecode(time)} / 01:00`, W - 64, 44);
  ctx.restore();

  const progress = clamp01(time / INTRO_VIDEO_DURATION);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
  ctx.fillRect(0, H - 4, W, 4);

  const barGrad = ctx.createLinearGradient(0, 0, W * progress, 0);
  barGrad.addColorStop(0, '#10B981');
  barGrad.addColorStop(1, '#FBBF24');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, H - 4, W * progress, 4);
}

function drawProductShowcaseCard(
  ctx: CanvasRenderingContext2D,
  card: ShowcaseProductCard,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha: number,
  isFocused: boolean,
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  drawGlassCard(ctx, x, y, w, h, 14, {
    fill: isFocused ? 'rgba(15, 28, 56, 0.94)' : 'rgba(11, 20, 42, 0.86)',
    highlightGold: isFocused,
  });

  // Number tag + Category (top-left)
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillStyle = card.accent;
  ctx.fillText(card.num, x + 20, y + 30);

  ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(`· ${card.category}`, x + 42, y + 30);

  // Price tag (top-right)
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillStyle = '#FBBF24';
  ctx.textAlign = 'right';
  ctx.fillText(card.price, x + w - 20, y + 30);
  ctx.textAlign = 'left';

  // Product Title (adaptive font size for long names like AI E-Commerce Content Studio)
  const titleFontSize = card.name.length > 22 ? 17 : 20;
  ctx.font = `700 ${titleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(card.name, x + 20, y + 66);

  // Summary wrapped to 2 clean lines
  ctx.font = '400 13px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  const summaryLines = wrapTextLines(ctx, card.summary, w - 40).slice(0, 2);
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, x + 20, y + 96 + idx * 20);
  });

  // Bottom highlight bar
  const barY = y + h - 48;
  roundRectPath(ctx, x + 18, barY, w - 36, 30, 8);
  ctx.fillStyle = isFocused ? 'rgba(16, 185, 129, 0.15)' : 'rgba(15, 23, 42, 0.85)';
  ctx.fill();

  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillStyle = card.accent;
  ctx.fillText(`✓ ${card.highlight}`, x + 28, barY + 19);

  ctx.restore();
}

// Scene 1 (0.0s - 8.5s): Hook — 16 AI SaaS Products Ecosystem
function drawScene1Hook(ctx: CanvasRenderingContext2D, time: number) {
  const alpha = fadeWindow(time, 0, 8.7, 0.35, 0.45);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const t1 = easeOutCubic(time / 0.7);
  const t2 = easeOutCubic((time - 0.4) / 0.8);
  const t3 = easeOutCubic((time - 1.0) / 0.8);
  const t4 = easeOutCubic((time - 1.5) / 0.85);

  const leftX = 64;
  ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#10B981';
  ctx.fillText('GrowBizAI · 16-Product SaaS Venture Studio', leftX, 148 + (1 - t1) * 16);

  ctx.font = '800 56px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Replace Manual Work', leftX, 220 + (1 - t1) * 24);
  ctx.fillText('with', leftX, 286 + (1 - t2) * 24);
  const withWidth = ctx.measureText('with ').width;

  const goldGrad = ctx.createLinearGradient(leftX + withWidth, 245, leftX + 660, 360);
  goldGrad.addColorStop(0, '#FFFFFF');
  goldGrad.addColorStop(0.35, '#FDE68A');
  goldGrad.addColorStop(1, '#FBBF24');
  ctx.fillStyle = goldGrad;
  ctx.fillText('16 Intelligent', leftX + withWidth, 286 + (1 - t2) * 24);
  ctx.fillText('AI SaaS Systems.', leftX, 352 + (1 - t2) * 24);

  ctx.save();
  ctx.globalAlpha = alpha * t3;
  ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    'One unified automation ecosystem spanning healthcare, CRM,',
    leftX,
    426 + (1 - t3) * 16,
  );
  ctx.fillText(
    'voice agents, fintech OCR, EdTech ERPs, and AI SEO tools.',
    leftX,
    458 + (1 - t3) * 16,
  );
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha * t4;
  const metrics = [
    { val: '16 Apps', label: 'Live SaaS Suite' },
    { val: '14 Days', label: 'Free Trial Window' },
    { val: '< 15s', label: 'AI Lead Response' },
  ];
  metrics.forEach((m, idx) => {
    const mx = leftX + idx * 198;
    const my = 552 + (1 - t4) * 18;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillStyle = idx === 0 ? '#10B981' : idx === 1 ? '#FBBF24' : '#FFFFFF';
    ctx.fillText(m.val, mx, my);
    ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(m.label, mx, my + 28);
  });
  ctx.restore();

  // Right-side 16-Product Matrix Card
  const cardX = 716;
  const cardY = 142 + (1 - t2) * 30;
  const cardW = 500;
  const cardH = 460;
  drawGlassCard(ctx, cardX, cardY, cardW, cardH, 18, { highlightGold: true });

  ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText('All 16 Commercial SaaS Platforms', cardX + 26, cardY + 38);

  const allProductLabels = [
    '01 MediCore HMS',
    '02 FlowSync CRM',
    '03 LexVault AI',
    '04 OmniBot',
    '05 NeuralLead',
    '06 E-Com Studio',
    '07 AI Assistant',
    '08 DescriboAI',
    '09 LeadFlow AI',
    '10 BillFlow AI',
    '11 ClipForge AI',
    '12 VoxFlow AI',
    '13 EduFlow',
    '14 CoachPulse',
    '15 GrowBiz ERP',
    '16 Keyword Pro',
  ];

  const colW = 216;
  const rowH = 42;
  allProductLabels.forEach((label, idx) => {
    const reveal = easeOutCubic((time - 0.9 - idx * 0.25) / 0.45);
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = cardX + 26 + col * (colW + 16);
    const py = cardY + 64 + row * (rowH + 6);

    ctx.save();
    ctx.globalAlpha = alpha * reveal;
    const activePulse = Math.floor(time * 2.2) % 16 === idx;
    roundRectPath(ctx, px, py, colW, rowH, 8);
    ctx.fillStyle = activePulse ? 'rgba(16, 185, 129, 0.16)' : 'rgba(15, 23, 42, 0.8)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = activePulse ? 'rgba(251, 191, 36, 0.65)' : 'rgba(51, 65, 85, 0.7)';
    ctx.stroke();

    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillStyle = activePulse ? '#FBBF24' : '#E2E8F0';
    ctx.fillText(label, px + 14, py + 26);
    ctx.restore();
  });

  ctx.restore();
}

// Scene 2 (8.5s - 23.0s): Core & Vertical SaaS (Products 01 - 06)
function drawScene2CoreVertical(ctx: CanvasRenderingContext2D, time: number) {
  const alpha = fadeWindow(time, 8.3, 23.2, 0.4, 0.4);
  if (alpha <= 0) return;

  const localT = time - 8.3;
  const spotlightIdx = Math.min(SCENE2_PRODUCTS.length - 1, Math.floor((localT / 14.5) * 6));

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#10B981';
  ctx.fillText('Chapter 02 · Products 01 – 06 · 14-Day Free Trial Available', 64, 116);

  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Core Operations, Legal, Support & Growth SaaS', 64, 162);

  const cardW = 368;
  const cardH = 212;
  const gapX = 24;
  const gapY = 20;

  SCENE2_PRODUCTS.forEach((product, idx) => {
    const enter = easeOutCubic((localT - idx * 0.22) / 0.5);
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = 64 + col * (cardW + gapX);
    const cy = 196 + row * (cardH + gapY) + (1 - enter) * 20;

    drawProductShowcaseCard(
      ctx,
      product,
      cx,
      cy,
      cardW,
      cardH,
      alpha * enter,
      idx === spotlightIdx,
    );
  });

  ctx.restore();
}

// Scene 3 (23.0s - 37.5s): AI Content, Assistants & Outbound (Products 07 - 11)
function drawScene3ContentOutbound(ctx: CanvasRenderingContext2D, time: number) {
  const alpha = fadeWindow(time, 22.8, 37.7, 0.4, 0.4);
  if (alpha <= 0) return;

  const localT = time - 22.8;
  const spotlightIdx = Math.min(SCENE3_PRODUCTS.length - 1, Math.floor((localT / 14.5) * 5));

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FBBF24';
  ctx.fillText('Chapter 03 · Products 07 – 11 · Gemini AI Execution Suite', 64, 116);

  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AI Assistants, Media Copy, Outbound, Fintech & Video', 64, 162);

  // Top 3 cards + Bottom 2 wide cards bento layout
  const topW = 368;
  const botW = 564;
  const cardH = 212;
  const gapX = 24;
  const topY = 196;
  const botY = 428;

  SCENE3_PRODUCTS.forEach((product, idx) => {
    const enter = easeOutCubic((localT - idx * 0.24) / 0.5);
    const isBottom = idx >= 3;
    const cx = isBottom
      ? 64 + (idx - 3) * (botW + gapX)
      : 64 + idx * (topW + gapX);
    const cw = isBottom ? botW : topW;
    const cy = (isBottom ? botY : topY) + (1 - enter) * 20;

    drawProductShowcaseCard(
      ctx,
      product,
      cx,
      cy,
      cw,
      cardH,
      alpha * enter,
      idx === spotlightIdx,
    );
  });

  ctx.restore();
}

// Scene 4 (37.5s - 52.0s): Voice AI, EdTech, ERP & SEO (Products 12 - 16)
function drawScene4VoiceEdtechErp(ctx: CanvasRenderingContext2D, time: number) {
  const alpha = fadeWindow(time, 37.3, 52.2, 0.4, 0.4);
  if (alpha <= 0) return;

  const localT = time - 37.3;
  const spotlightIdx = Math.min(SCENE4_PRODUCTS.length - 1, Math.floor((localT / 14.5) * 5));

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#10B981';
  ctx.fillText('Chapter 04 · Products 12 – 16 · Starting from $9/mo', 64, 116);

  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AI Voice Agents, EdTech ERPs, B2B ERP & SEO Intelligence', 64, 162);

  const topW = 368;
  const botW = 564;
  const cardH = 212;
  const gapX = 24;
  const topY = 196;
  const botY = 428;

  SCENE4_PRODUCTS.forEach((product, idx) => {
    const enter = easeOutCubic((localT - idx * 0.24) / 0.5);
    const isBottom = idx >= 3;
    const cx = isBottom
      ? 64 + (idx - 3) * (botW + gapX)
      : 64 + idx * (topW + gapX);
    const cw = isBottom ? botW : topW;
    const cy = (isBottom ? botY : topY) + (1 - enter) * 20;

    drawProductShowcaseCard(
      ctx,
      product,
      cx,
      cy,
      cw,
      cardH,
      alpha * enter,
      idx === spotlightIdx,
    );
  });

  ctx.restore();
}

// Scene 5 (52.0s - 60.0s): Clear Call to Action
function drawScene5Cta(ctx: CanvasRenderingContext2D, time: number) {
  const alpha = fadeWindow(time, 51.8, 60.2, 0.45, 0);
  if (alpha <= 0) return;

  const localT = time - 51.8;
  const t1 = easeOutCubic(localT / 0.65);
  const t2 = easeOutCubic((localT - 0.35) / 0.7);
  const t3 = easeOutCubic((localT - 0.75) / 0.7);

  const W = INTRO_VIDEO_WIDTH;
  const centerX = W / 2;

  ctx.save();
  ctx.globalAlpha = alpha;

  const glow = ctx.createRadialGradient(centerX, 340, 20, centerX, 340, 480);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
  glow.addColorStop(1, 'rgba(6, 11, 25, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, INTRO_VIDEO_HEIGHT);

  ctx.textAlign = 'center';

  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#10B981';
  ctx.fillText(
    'All 16 SaaS Platforms · 14-Day Free Trial · <15s AI Lead Response',
    centerX,
    206 + (1 - t1) * 16,
  );

  ctx.font = '800 52px "Plus Jakarta Sans", system-ui, sans-serif';
  const lines = wrapTextLines(
    ctx,
    'Explore All 16 SaaS Products or Book an AI Consultation.',
    960,
  );
  lines.forEach((line, idx) => {
    if (idx === lines.length - 1) {
      const g = ctx.createLinearGradient(centerX - 320, 0, centerX + 320, 0);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.5, '#FDE68A');
      g.addColorStop(1, '#FBBF24');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#FFFFFF';
    }
    ctx.fillText(line, centerX, 276 + idx * 66 + (1 - t2) * 20);
  });

  ctx.save();
  ctx.globalAlpha = alpha * t3;
  const btnY = 442 + (1 - t3) * 16;

  const btn1X = centerX - 284;
  const btn1W = 264;
  const btn1H = 56;
  const btnGrad = ctx.createLinearGradient(btn1X, btnY, btn1X + btn1W, btnY);
  btnGrad.addColorStop(0, '#10B981');
  btnGrad.addColorStop(1, '#059669');
  roundRectPath(ctx, btn1X, btnY, btn1W, btn1H, 10);
  ctx.fillStyle = btnGrad;
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#060B19';
  ctx.fillText('Explore SaaS Products →', btn1X + btn1W / 2, btnY + btn1H / 2);

  const btn2X = centerX + 12;
  const btn2W = 272;
  const btn2H = 56;
  drawGlassCard(ctx, btn2X, btnY, btn2W, btn2H, 10, {
    fill: 'rgba(15, 23, 42, 0.92)',
    border: 'rgba(251, 191, 36, 0.72)',
  });
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FBBF24';
  ctx.fillText('Book an AI Consultation', btn2X + btn2W / 2, btnY + btn2H / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();

  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('GrowBizAI · 16 Commercial SaaS Platforms & AI Automation Agency', centerX, 560);

  ctx.restore();
}

export function renderIntroVideoFrame(ctx: CanvasRenderingContext2D, timeSeconds: number) {
  const time = Math.max(0, Math.min(INTRO_VIDEO_DURATION, timeSeconds));
  drawBackdrop(ctx, time);
  drawScene1Hook(ctx, time);
  drawScene2CoreVertical(ctx, time);
  drawScene3ContentOutbound(ctx, time);
  drawScene4VoiceEdtechErp(ctx, time);
  drawScene5Cta(ctx, time);
  drawChromeHeaderAndProgress(ctx, time);
}
