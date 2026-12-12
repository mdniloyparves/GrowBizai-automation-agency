import type {
  LeadFlowPlan,
  LeadFlowWorkspaceState,
  LeadRecord,
} from '../types/leadflow';

export const LEADFLOW_STORAGE_KEY = 'growbizai_leadflow_workspace_v1';

export const LEADFLOW_PLANS: LeadFlowPlan[] = [
  {
    id: 'free-trial',
    name: 'Free Trial',
    priceMonthly: 0,
    leadsLimit: 50,
    emailsLimit: 50,
    tagline: 'Test LeadFlow AI workflows and Gemini personalization.',
    features: [
      '50 Leads/mo',
      '50 AI Personalized Emails',
      'CSV Import & Sample Data',
      'n8n Webhook Testing',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 29,
    leadsLimit: 500,
    emailsLimit: 500,
    tagline: 'For solo founders and consultants launching outbound.',
    features: [
      '500 Leads/mo',
      '500 AI Personalized Emails',
      'CSV Import',
      'Basic Analytics',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 79,
    leadsLimit: 2500,
    emailsLimit: 2500,
    badge: 'Most Popular',
    tagline: 'For growing B2B agencies scaling automated pipelines.',
    features: [
      '2,500 Leads/mo',
      '2,500 AI Emails',
      'Automated n8n Lead Scraper',
      'Auto Follow-ups & Reply Tracking',
    ],
  },
  {
    id: 'agency',
    name: 'Agency',
    priceMonthly: 199,
    leadsLimit: 10000,
    emailsLimit: -1,
    tagline: 'For outbound teams managing multi-client campaigns.',
    features: [
      '10,000 Leads/mo',
      'Unlimited AI Emails',
      'Multi-Workspace',
      'Custom n8n Webhooks & White-label Reports',
    ],
  },
];

export const INITIAL_SAMPLE_LEADS: LeadRecord[] = [
  {
    id: 'lead-1',
    name: 'Elena Vance',
    role: 'Founder & Managing Broker',
    company: 'Harborview Realty Group',
    website: 'https://harborviewrealty.example.com',
    email: 'elena@harborviewrealty.example.com',
    industry: 'Real Estate',
    location: 'Austin, USA',
    status: 'AI Ready',
    icebreaker:
      'Saw Harborview Realty Group expanded into luxury waterfront listings across Austin this quarter. As Founder & Managing Broker, capturing after-hours buyer inquiries before competing teams respond makes a measurable difference.',
    emailSubject: 'After-hours buyer bookings for Harborview Realty',
    emailBody: `Hi Elena,

Saw Harborview Realty Group expanded into luxury waterfront listings across Austin this quarter. As Founder & Managing Broker, capturing after-hours buyer inquiries before competing teams respond makes a measurable difference.

We build 24/7 AI customer support chatbots for real estate agencies to qualify leads in under 15 seconds and double booked showing appointments directly on your agents' calendars.

Open to a 10-minute walkthrough using a live Harborview listing scenario this week?

Best,
GrowBizAI Team`,
    campaignId: 'camp-1',
    createdAt: '2026-12-06T10:15:00Z',
  },
  {
    id: 'lead-2',
    name: 'Dr. Marcus Lin',
    role: 'Principal Dentist & Owner',
    company: 'BrightSmile Dental Studio',
    website: 'https://brightsmileclinic.example.com',
    email: 'mlin@brightsmileclinic.example.com',
    industry: 'Dental Clinics',
    location: 'Chicago, USA',
    status: 'Sent',
    icebreaker:
      'Noticed BrightSmile Dental Studio added two evening hygienist blocks in Chicago to handle new patient demand. Balancing front-desk phone volume while keeping chair utilization high is a tough operational squeeze for any Principal Dentist & Owner.',
    emailSubject: 'Filling hygiene slots automatically at BrightSmile',
    emailBody: `Hi Marcus,

Noticed BrightSmile Dental Studio added two evening hygienist blocks in Chicago to handle new patient demand. Balancing front-desk phone volume while keeping chair utilization high is a tough operational squeeze for any Principal Dentist & Owner.

We deploy 24/7 AI receptionists that answer patient insurance questions and book hygiene slots directly into your clinic calendar—cutting missed calls without adding reception headcount.

Would it be useful if I sent a 2-minute interactive preview configured for BrightSmile?

Best,
GrowBizAI Team`,
    campaignId: 'camp-1',
    sentAt: '2026-12-06T14:30:00Z',
    createdAt: '2026-12-06T09:40:00Z',
  },
  {
    id: 'lead-3',
    name: 'Priya Nair',
    role: 'Head of Growth',
    company: 'Veloce Skincare Co.',
    website: 'https://veloceskincare.example.com',
    email: 'priya@veloceskincare.example.com',
    industry: 'E-commerce',
    location: 'London, UK',
    status: 'AI Ready',
    icebreaker:
      'Impressed by Veloce Skincare Co.’s recent UK retail rollout and subscription bundle launch. Leading Head of Growth during high-intent traffic spikes usually means live pre-purchase skincare questions flood support.',
    emailSubject: 'Turning Veloce product questions into booked orders',
    emailBody: `Hi Priya,

Impressed by Veloce Skincare Co.’s recent UK retail rollout and subscription bundle launch. Leading Head of Growth during high-intent traffic spikes usually means live pre-purchase skincare questions flood support.

Our AI storefront assistants recommend the right regimen in real time and capture subscription signups 24/7 with zero manual ticket backlog.

Happy to share conversion benchmarks from comparable D2C brands if helpful.

Best,
GrowBizAI Team`,
    campaignId: 'camp-1',
    createdAt: '2026-12-06T11:05:00Z',
  },
  {
    id: 'lead-4',
    name: 'Tariq Mahmud',
    role: 'Chief Executive Officer',
    company: 'Apex PropTech Holdings',
    website: 'https://apexproptech.example.com',
    email: 'tariq@apexproptech.example.com',
    industry: 'Real Estate',
    location: 'Dhaka',
    status: 'New',
    createdAt: '2026-12-07T06:20:00Z',
  },
  {
    id: 'lead-5',
    name: 'Hannah Lindstrom',
    role: 'Managing Director',
    company: 'Nordic Home Interiors',
    website: 'https://nordichome.example.com',
    email: 'hannah@nordichome.example.com',
    industry: 'E-commerce',
    location: 'Stockholm, SE',
    status: 'New',
    createdAt: '2026-12-07T07:10:00Z',
  },
];

export const INITIAL_LEADFLOW_STATE: LeadFlowWorkspaceState = {
  activePlanId: 'free-trial',
  theme: 'dark',
  leads: INITIAL_SAMPLE_LEADS,
  campaigns: [
    {
      id: 'camp-1',
      name: 'Q4 High-Intent AI Booking Outreach',
      offerPitch:
        'We build 24/7 AI customer support chatbots for real estate agencies and multi-location clinics to double their booked appointments.',
      tone: 'Direct & Consultative',
      createdAt: '2026-12-06T09:00:00Z',
      updatedAt: '2026-12-06T14:30:00Z',
    },
  ],
  activeCampaignId: 'camp-1',
  webhooks: {
    n8n_scraper_webhook: '',
    n8n_outreach_webhook: '',
  },
  usage: {
    leadsUsed: 5,
    emailsGenerated: 3,
    emailsSent: 1,
  },
  activities: [
    {
      id: 'act-1',
      type: 'webhook',
      title: 'Outreach batch delivered for BrightSmile Dental Studio',
      detail: '1 personalized email dispatched and marked Sent',
      timestamp: '2026-12-06T14:30:00Z',
    },
    {
      id: 'act-2',
      type: 'ai',
      title: 'Gemini generated 3 personalized icebreakers & email sequences',
      detail: 'Campaign: Q4 High-Intent AI Booking Outreach',
      timestamp: '2026-12-06T11:20:00Z',
    },
    {
      id: 'act-3',
      type: 'import',
      title: 'Imported 5 initial B2B prospect records',
      detail: 'Real Estate, Dental Clinics & E-commerce targets',
      timestamp: '2026-12-06T09:15:00Z',
    },
  ],
};

export function createSampleBatchLeads(
  industry: string,
  jobTitle: string,
  location: string,
  count: number,
): LeadRecord[] {
  const cleanIndustry = industry.trim() || 'Real Estate';
  const cleanRole = jobTitle.trim() || 'Founder';
  const cleanLocation = location.trim() || 'USA';
  const safeCount = Math.min(Math.max(1, count), 10);

  const templates = [
    {
      name: 'Daniel Brooks',
      company: `${cleanIndustry} Partners North`,
      domain: 'partnersnorth.example.com',
    },
    {
      name: 'Sophia Chen',
      company: `Summit ${cleanIndustry} Group`,
      domain: 'summitgroup.example.com',
    },
    {
      name: 'Omar Farooq',
      company: `Crescent ${cleanIndustry} Labs`,
      domain: 'crescentlabs.example.com',
    },
    {
      name: 'Claire Bennett',
      company: `Beacon ${cleanIndustry} Collective`,
      domain: 'beaconcollective.example.com',
    },
    {
      name: 'Lucas Meyer',
      company: `Vanguard ${cleanIndustry} Studio`,
      domain: 'vanguardstudio.example.com',
    },
  ];

  const now = Date.now();
  return Array.from({ length: safeCount }, (_, idx) => {
    const tpl = templates[idx % templates.length];
    const suffix = idx >= templates.length ? ` ${idx + 1}` : '';
    const firstName = tpl.name.split(' ')[0].toLowerCase();
    return {
      id: `lead-${now}-${idx + 1}`,
      name: `${tpl.name}${suffix}`,
      role: cleanRole,
      company: `${tpl.company}${suffix}`,
      website: `https://${tpl.domain}`,
      email: `${firstName}${idx >= templates.length ? idx + 1 : ''}@${tpl.domain}`,
      industry: cleanIndustry,
      location: cleanLocation,
      status: 'New',
      createdAt: new Date(now + idx).toISOString(),
    };
  });
}
