export type UserRole = 'CLIENT' | 'ADMIN';
export type ProductStatus = 'LIVE' | 'COMING_SOON';
export type PlanCategory = 'SAAS' | 'AGENCY';
export type BillingCycle = 'MONTHLY' | 'YEARLY' | 'LIFETIME';
export type SubscriptionStatus =
  | 'PENDING'
  | 'TRIAL'
  | 'TRIAL_ACTIVE'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED';
export type AirtmPaymentStatus = 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
export type GatewayPaymentMethod = 'AIRTM' | 'BKASH' | 'NAGAD';
export type PaymentMethod = GatewayPaymentMethod | 'FREE_TRIAL';
export type LeadStatus = 'NEW' | 'CONTACTED' | 'CLOSED';
export type AIPlanTier = 'Free' | 'Pro' | 'AgencyClient';
export type AssistantSender = 'user' | 'ai';
export type RoiPlanId = 'saas-starter' | 'growth-suite' | 'agency-sprint';
export type CrmSyncSource = 'roi_calculator' | 'consultation' | 'admin_sync';
export type CrmTargetOutcomeStatus = 'synced' | 'not_configured' | 'error' | 'skipped';
export type WebhookEventType =
  | 'saas.purchase.submitted'
  | 'saas.purchase.verified'
  | 'saas.trial.started'
  | 'subscription.activated'
  | 'subscription.cancelled'
  | 'subscription.expired'
  | 'subscription.status_changed'
  | 'lead.created'
  | 'lead.crm_synced';
export type WebhookDeliveryStatus = 'delivered' | 'failed';

export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  SLUG_REGEX: /^[a-z0-9-]+$/,
  NAME_MAX: 120,
  EMAIL_MAX: 200,
  COMPANY_MAX: 140,
  CATEGORY_MAX: 80,
  TAGLINE_MAX: 180,
  DESCRIPTION_MAX: 1500,
  URL_MAX: 300,
  IMAGE_URL_MAX: 400,
  HIGHLIGHT_ITEM_MAX: 120,
  HIGHLIGHT_COUNT_MAX: 8,
  PLAN_NAME_MAX: 100,
  AUDIENCE_MAX: 140,
  FEATURE_ITEM_MAX: 160,
  FEATURE_COUNT_MAX: 15,
  LEAD_MESSAGE_MAX: 2000,
  SERVICE_MAX: 100,
  BUDGET_MAX: 60,
  ASSISTANT_NAME_MAX: 100,
  ASSISTANT_ROLE_MAX: 120,
  SYSTEM_PROMPT_MAX: 4000,
  WELCOME_MESSAGE_MAX: 500,
  KNOWLEDGE_TITLE_MAX: 160,
  KNOWLEDGE_CONTENT_MAX: 20000,
  CHAT_TITLE_MAX: 160,
  AI_MESSAGE_TEXT_MAX: 15000,
  AIRTM_TX_MAX: 120,
  ADMIN_NOTES_MAX: 500,
  ROI_TITLE_MAX: 120,
  ROI_NOTES_MAX: 500,
  WEBHOOK_NAME_MAX: 100,
  WEBHOOK_URL_MAX: 300,
  WEBHOOK_SECRET_MAX: 160,
  WEBHOOK_PAYLOAD_PREVIEW_MAX: 4000,
  WEBHOOK_ERROR_MAX: 400,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  normalizedEmail?: string;
  displayName: string;
  role: UserRole;
  company?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SaasProduct {
  id: string;
  name: string;
  slug: string;
  category: string;
  tagline: string;
  description: string;
  demoUrl: string;
  appUrl: string;
  imageUrl: string;
  startingPrice: number;
  status: ProductStatus;
  highlights: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PricingPlan {
  id: string;
  name: string;
  audience: string;
  category: PlanCategory;
  monthlyPrice: number;
  yearlyPrice: number;
  trialDays: number;
  isPopular: boolean;
  features: string[];
  sortOrder: number;
  updatedAt: Date;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  userEmail: string;
  normalizedEmail?: string;
  userName: string;
  companyName?: string;
  websiteUrl?: string;
  productId: string;
  productName: string;
  appUrl: string;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  amountUsd: number;
  status: SubscriptionStatus;
  paymentMethod?: PaymentMethod;
  recipientAccount?: string;
  senderAccount?: string;
  airtmRecipientEmail?: string;
  clientAirtmEmail?: string;
  airtmTransactionId?: string;
  trialStartDate?: Date;
  trialEndDate?: Date;
  validUntil: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface TrialClaimRecord {
  id: string;
  userId: string;
  productId: string;
  createdAt: Date;
}

export interface TrialEligibilityResult {
  eligible: boolean;
  reason?: string;
  isDisposableBlocked?: boolean;
  existingTrialSubscription?: SubscriptionRecord;
}

export interface AirtmPaymentRequest {
  id: string;
  userId: string;
  subscriptionId?: string;
  userEmail: string;
  userName: string;
  companyName?: string;
  websiteUrl?: string;
  productId: string;
  productName: string;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  amountUsd: number;
  paymentMethod?: GatewayPaymentMethod;
  recipientAccount?: string;
  senderAccount?: string;
  airtmRecipientEmail?: string;
  clientAirtmEmail?: string;
  transactionId: string;
  status: AirtmPaymentStatus;
  adminNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgencyLead {
  id: string;
  name: string;
  email: string;
  company?: string;
  serviceInterest: string;
  budgetRange: string;
  message: string;
  status: LeadStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Assistant {
  id: string;
  user_id: string;
  name: string;
  role_title: string;
  system_prompt: string;
  welcome_message: string;
  is_public_template: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface AssistantKnowledge {
  id: string;
  assistant_id: string;
  user_id: string;
  is_public: boolean;
  title: string;
  content_text: string;
  created_at: Date;
}

export interface AssistantChat {
  id: string;
  user_id: string;
  assistant_id: string;
  assistant_name: string;
  title: string;
  updated_at: Date;
}

export interface AssistantMessage {
  id: string;
  chat_id: string;
  user_id: string;
  sender: AssistantSender;
  text: string;
  created_at: Date;
}

export interface UserAIQuota {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  plan_tier: AIPlanTier;
  monthly_limit: number;
  messages_used: number;
  is_enabled: boolean;
  updated_at: Date;
}

export interface RoiReportRecord {
  id: string;
  userId: string;
  userEmail: string;
  title: string;
  presetId: string;
  presetLabel: string;
  planId: RoiPlanId;
  planLabel: string;
  planMonthlyCost: number;
  teamSize: number;
  weeklyHoursPerPerson: number;
  hourlyRate: number;
  automationPct: number;
  manualMonthlyHours: number;
  manualMonthlyCost: number;
  hoursSavedMonthly: number;
  grossMonthlySavings: number;
  netMonthlySavings: number;
  annualNetSavings: number;
  paybackDays: number;
  roiPercent: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmSyncLogRecord {
  id: string;
  source: CrmSyncSource;
  contactEmail: string;
  contactName: string;
  company?: string;
  serviceInterest: string;
  budgetRange: string;
  hubspotStatus: CrmTargetOutcomeStatus;
  salesforceStatus: CrmTargetOutcomeStatus;
  hubspotRecordId?: string;
  salesforceRecordId?: string;
  projectedNetMonthlySavings?: number;
  summaryMessage: string;
  createdAt: Date;
}

export interface WebhookEndpointRecord {
  id: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  isActive: boolean;
  maskedSecret: string;
  signingSecret: string;
  lastStatusCode?: number;
  lastTriggeredAt?: Date;
  successCount: number;
  failureCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookDeliveryRecord {
  id: string;
  endpointId: string;
  endpointName: string;
  endpointUrl: string;
  eventType: WebhookEventType;
  status: WebhookDeliveryStatus;
  httpStatus?: number;
  durationMs?: number;
  payloadPreview: string;
  errorMessage?: string;
  isTest: boolean;
  createdAt: Date;
}
