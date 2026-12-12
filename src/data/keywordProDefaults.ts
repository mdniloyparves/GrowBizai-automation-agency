import type { BillingCycle } from '../types/domain';

export type KeywordType = 'Related' | 'Long-Tail' | 'Question';
export type SearchIntent = 'Informational' | 'Commercial' | 'Transactional';
export type KeywordTrend = 'Rising' | 'Stable' | 'Seasonal';
export type KeywordProPlanId =
  | 'keyword-pro-starter'
  | 'keyword-pro-pro'
  | 'keyword-pro-agency';

export const AIRTM_RECIPIENT_EMAIL = 'mdniloyparves76@gmail.com';
export const BKASH_NAGAD_NUMBER = '+8801571236697';
export const KEYWORD_PRO_STORAGE_KEY = 'growbiz_keyword_pro_workspace_v1';

export interface KeywordRecord {
  id: string;
  keyword: string;
  keywordType: KeywordType;
  monthlyVolume: number;
  kdPercent: number;
  cpcUsd: number;
  intent: SearchIntent;
  trend: KeywordTrend;
  serpFeature: string;
}

export interface SavedKeywordEntry extends KeywordRecord {
  savedAt: string;
  seedKeyword: string;
  country: string;
  language: string;
}

export interface KeywordFolder {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  keywords: SavedKeywordEntry[];
}

export interface ContentIdeaReport {
  keyword: string;
  country: string;
  language: string;
  blogTitles: Array<{
    title: string;
    angle: string;
    targetFormat: string;
  }>;
  competitorInsights: Array<{
    domainType: string;
    headlineAngle: string;
    contentGap: string;
    estimatedWordCount: number;
  }>;
  outline: {
    h1: string;
    metaTitle: string;
    metaDescription: string;
    targetWordCount: number;
    secondaryKeywords: string[];
    sections: Array<{
      heading: string;
      subheadings: string[];
      keyPoints: string[];
    }>;
  };
}

export interface AirtmOrderRecord {
  id: string;
  planId: KeywordProPlanId;
  planName: string;
  billingCycle: BillingCycle;
  amountUsd: number;
  paymentMethod?: 'AIRTM' | 'BKASH' | 'NAGAD';
  airtmRecipient: string;
  senderAirtmEmail: string;
  transactionRef: string;
  createdAt: string;
}

export interface KeywordProPlanSpec {
  id: KeywordProPlanId;
  name: string;
  tagline: string;
  audience: string;
  monthlyPrice: number;
  yearlyPrice: number;
  trialDays: number;
  isPopular: boolean;
  monthlySearchLimit: number;
  monthlyOutlineLimit: number;
  folderLimit: number;
  seatsLabel: string;
  exportFormatLabel: string;
  features: string[];
}

export const KEYWORD_PRO_PLANS: KeywordProPlanSpec[] = [
  {
    id: 'keyword-pro-starter',
    name: 'Starter',
    tagline: 'For solo founders & niche content creators',
    audience: 'For solo bloggers, niche creators & early-stage founders',
    monthlyPrice: 9,
    yearlyPrice: 7,
    trialDays: 14,
    isPopular: false,
    monthlySearchLimit: 50,
    monthlyOutlineLimit: 15,
    folderLimit: 1,
    seatsLabel: '1 user seat',
    exportFormatLabel: 'CSV export',
    features: [
      '50 keyword searches/day',
      'Basic search volume & difficulty score',
      'Export data to CSV',
      '1 project tracking',
    ],
  },
  {
    id: 'keyword-pro-pro',
    name: 'Pro',
    tagline: 'For growth marketers & scaling SaaS teams',
    audience: 'For growth marketers, SEO specialists & scaling SaaS teams',
    monthlyPrice: 15,
    yearlyPrice: 12,
    trialDays: 14,
    isPopular: true,
    monthlySearchLimit: 250,
    monthlyOutlineLimit: 100,
    folderLimit: 5,
    seatsLabel: '3 team seats',
    exportFormatLabel: 'CSV & AI outlines',
    features: [
      '250 keyword searches/day',
      'Competitor keyword gap analysis',
      'AI content outline generator',
      '5 projects tracking',
    ],
  },
  {
    id: 'keyword-pro-agency',
    name: 'Business',
    tagline: 'For SEO agencies & multi-client studios',
    audience: 'For SEO agencies, multi-client publishers & content studios',
    monthlyPrice: 21,
    yearlyPrice: 17,
    trialDays: 14,
    isPopular: false,
    monthlySearchLimit: 99999,
    monthlyOutlineLimit: 500,
    folderLimit: 999,
    seatsLabel: '10 team seats',
    exportFormatLabel: 'White-label PDF & CSV',
    features: [
      'Unlimited keyword searches',
      'Real-time SERP & backlink insights',
      'Bulk keyword clustering',
      'Unlimited projects & white-label PDF reports',
    ],
  },
];

export const KEYWORD_COUNTRIES = [
  { code: 'Global', label: 'Global (Worldwide)' },
  { code: 'United States', label: 'United States (US)' },
  { code: 'United Kingdom', label: 'United Kingdom (UK)' },
  { code: 'Bangladesh', label: 'Bangladesh (BD)' },
  { code: 'Canada', label: 'Canada (CA)' },
  { code: 'Australia', label: 'Australia (AU)' },
  { code: 'Germany', label: 'Germany (DE)' },
  { code: 'India', label: 'India (IN)' },
  { code: 'Singapore', label: 'Singapore (SG)' },
  { code: 'United Arab Emirates', label: 'United Arab Emirates (AE)' },
] as const;

export const KEYWORD_LANGUAGES = [
  'English',
  'Bengali',
  'Spanish',
  'French',
  'German',
  'Arabic',
] as const;

export const QUICK_SEED_SUGGESTIONS = [
  'ai automation agency',
  'saas crm software',
  'hospital management system',
  'whatsapp business api pricing',
  'b2b lead generation tools',
];

export const STARTER_KEYWORDS: KeywordRecord[] = [
  {
    id: 'kw-init-1',
    keyword: 'ai automation agency',
    keywordType: 'Related',
    monthlyVolume: 14800,
    kdPercent: 48,
    cpcUsd: 6.4,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'AI Overview',
  },
  {
    id: 'kw-init-2',
    keyword: 'ai automation services for small business',
    keywordType: 'Long-Tail',
    monthlyVolume: 3600,
    kdPercent: 26,
    cpcUsd: 8.15,
    intent: 'Transactional',
    trend: 'Rising',
    serpFeature: 'Featured Snippet',
  },
  {
    id: 'kw-init-3',
    keyword: 'how to start an ai automation agency',
    keywordType: 'Question',
    monthlyVolume: 9900,
    kdPercent: 41,
    cpcUsd: 3.2,
    intent: 'Informational',
    trend: 'Rising',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-4',
    keyword: 'b2b workflow automation consultants',
    keywordType: 'Related',
    monthlyVolume: 2400,
    kdPercent: 34,
    cpcUsd: 11.4,
    intent: 'Transactional',
    trend: 'Stable',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-5',
    keyword: 'whatsapp crm automation agency',
    keywordType: 'Long-Tail',
    monthlyVolume: 1900,
    kdPercent: 21,
    cpcUsd: 5.85,
    intent: 'Transactional',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-6',
    keyword: 'best ai workflow automation tools 2026',
    keywordType: 'Long-Tail',
    monthlyVolume: 6600,
    kdPercent: 58,
    cpcUsd: 7.3,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'AI Overview',
  },
  {
    id: 'kw-init-7',
    keyword: 'ai agency pricing packages',
    keywordType: 'Related',
    monthlyVolume: 2900,
    kdPercent: 24,
    cpcUsd: 4.9,
    intent: 'Commercial',
    trend: 'Stable',
    serpFeature: 'Featured Snippet',
  },
  {
    id: 'kw-init-8',
    keyword: 'what does an ai automation agency do',
    keywordType: 'Question',
    monthlyVolume: 4400,
    kdPercent: 19,
    cpcUsd: 2.1,
    intent: 'Informational',
    trend: 'Rising',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-9',
    keyword: 'custom ai chatbot development company',
    keywordType: 'Long-Tail',
    monthlyVolume: 3200,
    kdPercent: 68,
    cpcUsd: 14.2,
    intent: 'Transactional',
    trend: 'Stable',
    serpFeature: 'Paid Shopping',
  },
  {
    id: 'kw-init-10',
    keyword: 'n8n automation consulting services',
    keywordType: 'Long-Tail',
    monthlyVolume: 1600,
    kdPercent: 18,
    cpcUsd: 6.75,
    intent: 'Transactional',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-11',
    keyword: 'enterprise ai integration services',
    keywordType: 'Related',
    monthlyVolume: 5400,
    kdPercent: 74,
    cpcUsd: 16.8,
    intent: 'Transactional',
    trend: 'Stable',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-12',
    keyword: 'how much does ai business automation cost',
    keywordType: 'Question',
    monthlyVolume: 2100,
    kdPercent: 22,
    cpcUsd: 5.4,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-13',
    keyword: 'ai lead qualification automation software',
    keywordType: 'Long-Tail',
    monthlyVolume: 1300,
    kdPercent: 27,
    cpcUsd: 9.6,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-14',
    keyword: 'healthcare clinic ai automation platform',
    keywordType: 'Long-Tail',
    monthlyVolume: 880,
    kdPercent: 16,
    cpcUsd: 10.5,
    intent: 'Transactional',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-15',
    keyword: 'ai operations consulting',
    keywordType: 'Related',
    monthlyVolume: 3100,
    kdPercent: 52,
    cpcUsd: 12.1,
    intent: 'Commercial',
    trend: 'Stable',
    serpFeature: 'AI Overview',
  },
  {
    id: 'kw-init-16',
    keyword: 'can ai automate crm data entry',
    keywordType: 'Question',
    monthlyVolume: 1750,
    kdPercent: 15,
    cpcUsd: 4.15,
    intent: 'Informational',
    trend: 'Stable',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-17',
    keyword: 'saas ai workflow builder',
    keywordType: 'Related',
    monthlyVolume: 2600,
    kdPercent: 46,
    cpcUsd: 8.9,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-18',
    keyword: 'automated invoice processing ai agency',
    keywordType: 'Long-Tail',
    monthlyVolume: 960,
    kdPercent: 23,
    cpcUsd: 11.2,
    intent: 'Transactional',
    trend: 'Stable',
    serpFeature: 'Featured Snippet',
  },
  {
    id: 'kw-init-19',
    keyword: 'why hire an ai automation agency',
    keywordType: 'Question',
    monthlyVolume: 1400,
    kdPercent: 14,
    cpcUsd: 3.45,
    intent: 'Informational',
    trend: 'Rising',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-20',
    keyword: 'ai voice agent agency solutions',
    keywordType: 'Long-Tail',
    monthlyVolume: 2200,
    kdPercent: 29,
    cpcUsd: 7.9,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-21',
    keyword: 'white label ai automation platform',
    keywordType: 'Related',
    monthlyVolume: 1850,
    kdPercent: 37,
    cpcUsd: 9.4,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'Organic Top 10',
  },
  {
    id: 'kw-init-22',
    keyword: 'which industries benefit most from ai automation',
    keywordType: 'Question',
    monthlyVolume: 1100,
    kdPercent: 17,
    cpcUsd: 2.6,
    intent: 'Informational',
    trend: 'Stable',
    serpFeature: 'People Also Ask',
  },
  {
    id: 'kw-init-23',
    keyword: 'ai customer support automation tools',
    keywordType: 'Related',
    monthlyVolume: 8100,
    kdPercent: 71,
    cpcUsd: 13.7,
    intent: 'Commercial',
    trend: 'Stable',
    serpFeature: 'AI Overview',
  },
  {
    id: 'kw-init-24',
    keyword: 'best ai automation retainer model for agencies',
    keywordType: 'Question',
    monthlyVolume: 720,
    kdPercent: 12,
    cpcUsd: 3.9,
    intent: 'Commercial',
    trend: 'Rising',
    serpFeature: 'Featured Snippet',
  },
];

export const STARTER_CONTENT_IDEA: ContentIdeaReport = {
  keyword: 'ai automation services for small business',
  country: 'Global',
  language: 'English',
  blogTitles: [
    {
      title: '11 High-ROI AI Automation Services for Small Businesses in 2026',
      angle: 'Prioritizes quick-win workflows (WhatsApp CRM, invoice OCR, support triage) by payback period.',
      targetFormat: 'ROI Playbook',
    },
    {
      title: 'Small Business AI Automation Pricing: What Agencies Actually Charge',
      angle: 'Transparent breakdown of $1.5k–$5k/mo retainers vs. commercial SaaS subscriptions.',
      targetFormat: 'Pricing Guide',
    },
    {
      title: 'How One 18-Person Clinic Cut Admin Hours by 68% With AI Workflow Automation',
      angle: 'Case-study narrative proving measurable labor savings in under 60 days.',
      targetFormat: 'Case Study',
    },
    {
      title: 'DIY Zapier vs. Managed AI Automation Services: When to Hire an Agency',
      angle: 'Side-by-side comparison targeting buyers evaluating reliability and maintenance cost.',
      targetFormat: 'Comparison Guide',
    },
    {
      title: 'The 30-Day AI Automation Audit Checklist for Growing Teams',
      angle: 'Actionable template small business owners can hand directly to operations leads.',
      targetFormat: 'Checklist',
    },
  ],
  competitorInsights: [
    {
      domainType: 'B2B SaaS Software Directories',
      headlineAngle: 'Listicles focused on generic off-the-shelf tool roundups',
      contentGap: 'Rarely show real implementation timelines, integration costs, or WhatsApp/CRM wiring.',
      estimatedWordCount: 2200,
    },
    {
      domainType: 'Enterprise AI Consultancies',
      headlineAngle: 'Heavy technical whitepapers aimed at Fortune 500 CTOs',
      contentGap: 'Over-engineered for 5–100 seat SMBs needing turnkey deployment in 30 days.',
      estimatedWordCount: 2650,
    },
    {
      domainType: 'Freelance No-Code Blogs',
      headlineAngle: 'Single-trigger tutorial posts without security or error handling',
      contentGap: 'Lack deterministic guardrails, SLA benchmarks, and multi-channel governance.',
      estimatedWordCount: 1450,
    },
  ],
  outline: {
    h1: 'AI Automation Services for Small Business: High-ROI Workflows, Costs & Implementation Guide',
    metaTitle: 'AI Automation Services for Small Business (2026 ROI Guide)',
    metaDescription:
      'Discover the highest-ROI AI automation services for small businesses, transparent pricing benchmarks, and a 30-day deployment roadmap.',
    targetWordCount: 2300,
    secondaryKeywords: [
      'ai workflow automation for smb',
      'whatsapp crm automation',
      'small business ai chatbot',
      'automated invoice processing',
      'ai automation agency pricing',
      'b2b lead qualification automation',
    ],
    sections: [
      {
        heading: '1. Why Small Businesses Are Shifting from Manual Ops to AI Pipelines',
        subheadings: ['Where SMB teams lose 15+ hours every week', 'Deterministic workflows vs. brittle scripts'],
        keyPoints: [
          'Quantify response-time decay on inbound web and WhatsApp leads (<15s benchmark).',
          'Highlight zero-headcount scaling advantages for clinics, agencies, and e-commerce stores.',
        ],
      },
      {
        heading: '2. Top 5 AI Automation Services Ranked by Speed to Payback',
        subheadings: [
          'Omnichannel WhatsApp & CRM Lead Qualification',
          'AI Invoice OCR & Cashflow Reconciliation',
          '24/7 Knowledge-Grounded Customer Support Triage',
        ],
        keyPoints: [
          'Provide realistic before/after hours saved and error-reduction metrics per workflow.',
          'Map each workflow to commercial tools vs. custom API/webhook orchestration.',
        ],
      },
      {
        heading: '3. Transparent Cost Breakdown: SaaS Platforms vs. Custom Agency Sprints',
        subheadings: ['When a $19–$99/mo vertical SaaS fits best', 'When to commission a 30-day sprint'],
        keyPoints: [
          'Give clear budget brackets so buyers self-qualify before booking a discovery call.',
          'Compare maintenance overhead, SLA guarantees, and team seat licensing.',
        ],
      },
      {
        heading: '4. Your 30-Day Small Business AI Rollout Blueprint',
        subheadings: ['Week 1: Bottleneck & ROI Audit', 'Weeks 2–3: Sandbox & Guardrails', 'Week 4: Live Monitoring'],
        keyPoints: [
          'Show how to launch one high-impact workflow first without disrupting daily operations.',
          'Include human-in-the-loop escalation checks and data privacy checklist.',
        ],
      },
    ],
  },
};

export interface KeywordProState {
  activePlanId: KeywordProPlanId;
  searchesThisMonth: number;
  outlinesThisMonth: number;
  lastSeedKeyword: string;
  lastCountry: string;
  lastLanguage: string;
  seedOverview: string;
  currentResults: KeywordRecord[];
  recentSearches: Array<{
    seedKeyword: string;
    country: string;
    language: string;
    resultCount: number;
    timestamp: string;
  }>;
  folders: KeywordFolder[];
  airtmOrders: AirtmOrderRecord[];
}

export const INITIAL_KEYWORD_PRO_STATE: KeywordProState = {
  activePlanId: 'keyword-pro-starter',
  searchesThisMonth: 4,
  outlinesThisMonth: 2,
  lastSeedKeyword: 'ai automation agency',
  lastCountry: 'Global',
  lastLanguage: 'English',
  seedOverview:
    'Strong commercial momentum for B2B AI automation queries globally, with low-difficulty long-tail pockets around vertical SaaS workflows and n8n/WhatsApp integrations.',
  currentResults: STARTER_KEYWORDS,
  recentSearches: [
    {
      seedKeyword: 'ai automation agency',
      country: 'Global',
      language: 'English',
      resultCount: STARTER_KEYWORDS.length,
      timestamp: '2026-12-09T09:00:00.000Z',
    },
  ],
  folders: [
    {
      id: 'folder-q1-agency',
      name: 'Q1 Agency Growth',
      description: 'High-intent commercial & transactional keywords for GrowBizAI service pages.',
      createdAt: '2026-12-09T09:00:00.000Z',
      keywords: [
        {
          ...STARTER_KEYWORDS[1],
          savedAt: '2026-12-09T09:05:00.000Z',
          seedKeyword: 'ai automation agency',
          country: 'Global',
          language: 'English',
        },
        {
          ...STARTER_KEYWORDS[4],
          savedAt: '2026-12-09T09:06:00.000Z',
          seedKeyword: 'ai automation agency',
          country: 'Global',
          language: 'English',
        },
      ],
    },
    {
      id: 'folder-blog-topics',
      name: 'Quick-Win Blog Topics',
      description: 'Easy KD (<30) question & long-tail opportunities for organic traffic.',
      createdAt: '2026-12-09T09:02:00.000Z',
      keywords: [
        {
          ...STARTER_KEYWORDS[7],
          savedAt: '2026-12-09T09:08:00.000Z',
          seedKeyword: 'ai automation agency',
          country: 'Global',
          language: 'English',
        },
      ],
    },
  ],
  airtmOrders: [],
};

export function loadKeywordProState(): KeywordProState {
  try {
    const raw = localStorage.getItem(KEYWORD_PRO_STORAGE_KEY);
    if (!raw) return INITIAL_KEYWORD_PRO_STATE;
    const parsed = JSON.parse(raw) as Partial<KeywordProState>;
    return {
      ...INITIAL_KEYWORD_PRO_STATE,
      ...parsed,
      currentResults:
        Array.isArray(parsed.currentResults) && parsed.currentResults.length > 0
          ? parsed.currentResults
          : INITIAL_KEYWORD_PRO_STATE.currentResults,
      folders:
        Array.isArray(parsed.folders) && parsed.folders.length > 0
          ? parsed.folders
          : INITIAL_KEYWORD_PRO_STATE.folders,
      recentSearches: Array.isArray(parsed.recentSearches)
        ? parsed.recentSearches
        : INITIAL_KEYWORD_PRO_STATE.recentSearches,
      airtmOrders: Array.isArray(parsed.airtmOrders) ? parsed.airtmOrders : [],
    };
  } catch {
    return INITIAL_KEYWORD_PRO_STATE;
  }
}

export function saveKeywordProState(state: KeywordProState): void {
  try {
    localStorage.setItem(KEYWORD_PRO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getDifficultyBand(kdPercent: number): {
  label: 'Easy' | 'Medium' | 'Hard';
  badgeClass: string;
} {
  if (kdPercent < 30) {
    return {
      label: 'Easy',
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35',
    };
  }
  if (kdPercent < 65) {
    return {
      label: 'Medium',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    };
  }
  return {
    label: 'Hard',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/35',
  };
}

export function getIntentBadgeClass(intent: SearchIntent): string {
  switch (intent) {
    case 'Transactional':
      return 'bg-[#FBBF24]/15 text-[#FCD34D] border-[#FBBF24]/35';
    case 'Commercial':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  }
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadKeywordsAsCsv(rows: KeywordRecord[], filenameBase: string): void {
  const headers = [
    'Keyword',
    'Category',
    'Monthly Search Volume',
    'KD (%)',
    'Difficulty',
    'CPC ($ USD)',
    'Search Intent',
    'Trend',
    'SERP Feature',
  ];
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) =>
      [
        row.keyword,
        row.keywordType,
        row.monthlyVolume,
        row.kdPercent,
        getDifficultyBand(row.kdPercent).label,
        row.cpcUsd.toFixed(2),
        row.intent,
        row.trend,
        row.serpFeature,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  // UTF-8 BOM ensures Excel opens accented/localized scripts cleanly without encoding corruption
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, `${filenameBase}.csv`);
}

function escapeXml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadKeywordsAsExcel(rows: KeywordRecord[], filenameBase: string): void {
  const headers = [
    'Keyword',
    'Category',
    'Monthly Search Volume',
    'KD (%)',
    'Difficulty',
    'CPC ($ USD)',
    'Search Intent',
    'Trend',
    'SERP Feature',
  ];

  const rowsXml = [
    `<Row>${headers
      .map(
        (h) =>
          `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
      )
      .join('')}</Row>`,
    ...rows.map((row) => {
      const band = getDifficultyBand(row.kdPercent).label;
      return `<Row>
        <Cell><Data ss:Type="String">${escapeXml(row.keyword)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(row.keywordType)}</Data></Cell>
        <Cell><Data ss:Type="Number">${row.monthlyVolume}</Data></Cell>
        <Cell><Data ss:Type="Number">${row.kdPercent}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(band)}</Data></Cell>
        <Cell><Data ss:Type="Number">${row.cpcUsd.toFixed(2)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(row.intent)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(row.trend)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(row.serpFeature)}</Data></Cell>
      </Row>`;
    }),
  ].join('\n');

  const spreadsheetXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#059669" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="GrowBiz Keyword Pro">
  <Table>
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([spreadsheetXml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerBlobDownload(blob, `${filenameBase}.xls`);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
