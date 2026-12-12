export type LeadFlowTab = 'landing' | 'dashboard' | 'leads' | 'campaigns' | 'settings';

export type LeadFlowPlanId = 'free-trial' | 'starter' | 'pro' | 'agency';

export type LeadStatus = 'New' | 'AI Ready' | 'Sent';

export interface LeadFlowPlan {
  id: LeadFlowPlanId;
  name: string;
  priceMonthly: number;
  leadsLimit: number;
  emailsLimit: number; // -1 means Unlimited
  badge?: string;
  tagline: string;
  features: string[];
}

export interface LeadRecord {
  id: string;
  name: string;
  role: string;
  company: string;
  website: string;
  email: string;
  industry: string;
  location: string;
  status: LeadStatus;
  icebreaker?: string;
  emailSubject?: string;
  emailBody?: string;
  campaignId?: string;
  sentAt?: string;
  createdAt: string;
}

export interface LeadFlowCampaign {
  id: string;
  name: string;
  offerPitch: string;
  tone: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  type: 'import' | 'ai' | 'webhook' | 'plan';
  title: string;
  detail: string;
  timestamp: string;
}

export interface LeadFlowWebhooks {
  n8n_scraper_webhook: string;
  n8n_outreach_webhook: string;
}

export interface LeadFlowUsage {
  leadsUsed: number;
  emailsGenerated: number;
  emailsSent: number;
}

export interface LeadFlowWorkspaceState {
  activePlanId: LeadFlowPlanId;
  theme: 'dark' | 'light';
  leads: LeadRecord[];
  campaigns: LeadFlowCampaign[];
  activeCampaignId: string;
  webhooks: LeadFlowWebhooks;
  usage: LeadFlowUsage;
  activities: ActivityLogEntry[];
}
