import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AI_TIER_DEFAULTS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_PRICING_PLANS,
  DEFAULT_PUBLIC_ASSISTANTS,
  DEFAULT_SAAS_PRODUCTS,
} from '../data/catalogDefaults';
import { db, handleFirestoreError, isMockMode, OperationType } from '../lib/firebase';
import {
  SCHEMA_LIMITS,
  type AIPlanTier,
  type AgencyLead,
  type AirtmPaymentRequest,
  type AirtmPaymentStatus,
  type Assistant,
  type AssistantChat,
  type AssistantKnowledge,
  type AssistantMessage,
  type AssistantSender,
  type BillingCycle,
  type CrmSyncLogRecord,
  type CrmSyncSource,
  type CrmTargetOutcomeStatus,
  type LeadStatus,
  type PaymentMethod,
  type PlanCategory,
  type PricingPlan,
  type ProductStatus,
  type RoiPlanId,
  type RoiReportRecord,
  type SaasProduct,
  type SubscriptionRecord,
  type SubscriptionStatus,
  type TrialClaimRecord,
  type TrialEligibilityResult,
  type UserAIQuota,
  type UserProfile,
  type WebhookDeliveryRecord,
  type WebhookDeliveryStatus,
  type WebhookEndpointRecord,
  type WebhookEventType,
} from '../types/domain';
import {
  generateWebhookSigningSecret,
  maskWebhookSecret,
  triggerOutboundWebhookEvent,
} from './webhookService';

import {
  DISPOSABLE_EMAIL_DOMAINS,
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  hashEmailClaimKey as hashEmailClaimKeyRaw,
  isDisposableEmail,
  normalizeEmail,
  normalizeEmailForTrialCheck,
} from '../utils/emailValidation';

export {
  DISPOSABLE_EMAIL_DOMAINS,
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  isDisposableEmail,
  normalizeEmail,
  normalizeEmailForTrialCheck,
};

export const AIRTM_RECIPIENT_EMAIL = 'mdniloyparves76@gmail.com';
export const BKASH_NAGAD_NUMBER = '+8801571236697';
export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
export const TRIAL_USED_BLOCKED_MESSAGE =
  'You have already used your 14-day free trial. Please select a paid plan and submit your AirTM Transaction ID to continue.';

const MOCK_STORAGE_KEYS = {
  PRODUCTS: 'growbizai_mock_products',
  PLANS: 'growbizai_mock_plans',
  SUBSCRIPTIONS: 'growbizai_mock_subscriptions',
  TRIAL_CLAIMS: 'growbizai_mock_trial_claims',
  AIRTM_PAYMENTS: 'growbizai_mock_airtm_payments',
  LEADS: 'growbizai_mock_leads',
  USERS: 'growbizai_mock_users',
  ASSISTANTS: 'growbizai_mock_assistants',
  KNOWLEDGE: 'growbizai_mock_knowledge',
  CHATS: 'growbizai_mock_chats',
  MESSAGES: 'growbizai_mock_messages',
  QUOTAS: 'growbizai_mock_quotas',
  ROI_REPORTS: 'growbizai_mock_roi_reports',
  CRM_SYNC_LOGS: 'growbizai_mock_crm_sync_logs',
  WEBHOOK_ENDPOINTS: 'growbizai_mock_webhook_endpoints',
  WEBHOOK_DELIVERIES: 'growbizai_mock_webhook_deliveries',
} as const;

function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, SCHEMA_LIMITS.ID_MAX);
  return cleaned || `item-${Date.now()}`;
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, SCHEMA_LIMITS.NAME_MAX);
  return cleaned || `product-${Date.now()}`;
}

function truncateStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export const WEBSITE_URL_PATTERN = /^https?:\/\/[^\s/$.?#].[^\s]*$/;

export function sanitizeWebsiteUrl(val: string | undefined): string {
  const trimmed = (val ?? '').trim().slice(0, 300);
  if (!trimmed) return '';
  if (trimmed.length < 10 || !WEBSITE_URL_PATTERN.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.hostname.includes('.') ? trimmed : '';
  } catch {
    return '';
  }
}

function parseTimestamp(value: unknown, fallback = new Date()): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return fallback;
}

function readMockList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T[];
  } catch {
    return fallback;
  }
}

function writeMockList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors in mock mode
  }
}

export function generateRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}-${Date.now()}-${rand}`);
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export function hashEmailClaimKey(email: string): string {
  return sanitizeId(hashEmailClaimKeyRaw(email));
}

export function isTrialSubscriptionRecord(sub: Pick<SubscriptionRecord, 'status' | 'paymentMethod' | 'trialStartDate'>): boolean {
  return (
    sub.paymentMethod === 'FREE_TRIAL' ||
    sub.status === 'TRIAL_ACTIVE' ||
    sub.status === 'TRIAL' ||
    sub.status === 'EXPIRED' ||
    Boolean(sub.trialStartDate)
  );
}

export function getTrialEndDate(sub: Pick<SubscriptionRecord, 'trialEndDate' | 'validUntil'>): Date {
  return sub.trialEndDate ?? sub.validUntil;
}

export function isTrialExpiredNow(
  sub: Pick<SubscriptionRecord, 'status' | 'trialEndDate' | 'validUntil'>,
  nowMs = Date.now(),
): boolean {
  if (sub.status === 'EXPIRED') return true;
  if (sub.status !== 'TRIAL_ACTIVE' && sub.status !== 'TRIAL') return false;
  return nowMs > getTrialEndDate(sub).getTime();
}

export function getTrialDaysLeft(
  sub: Pick<SubscriptionRecord, 'trialEndDate' | 'validUntil'>,
  nowMs = Date.now(),
): number {
  const diffMs = getTrialEndDate(sub).getTime() - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export async function ensureAdminMembershipDoc(uid: string, email: string): Promise<void> {
  if (isMockMode || !db) return;
  const cleanUid = sanitizeId(uid);
  const safeEmail = truncateStr(email, SCHEMA_LIMITS.EMAIL_MAX);
  const path = `admins/${cleanUid}`;
  try {
    const adminRef = doc(db, 'admins', cleanUid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        uid: cleanUid,
        email: safeEmail,
        grantedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// User Profiles
// -----------------------------------------------------------------------------
export async function getOrCreateUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const uid = sanitizeId(params.uid);
  const safeEmail = truncateStr(params.email, SCHEMA_LIMITS.EMAIL_MAX);
  if (isDisposableEmail(safeEmail)) {
    throw new Error(DISPOSABLE_EMAIL_ERROR_MESSAGE);
  }
  const normalizedEmail = normalizeEmailForTrialCheck(safeEmail);
  const safeDisplayName =
    truncateStr(params.displayName, SCHEMA_LIMITS.NAME_MAX) ||
    truncateStr(safeEmail.split('@')[0], SCHEMA_LIMITS.NAME_MAX) ||
    'Client';
  const path = `users/${uid}`;
  const isBootAdmin = isSuperAdminEmail(safeEmail) && params.emailVerified;

  if (isMockMode || !db) {
    const users = readMockList<UserProfile>(MOCK_STORAGE_KEYS.USERS, []);
    const existing = users.find((u) => u.uid === uid);
    if (existing) {
      const resolvedRole = isBootAdmin ? 'ADMIN' : existing.role;
      const needsNormUpdate = existing.normalizedEmail !== normalizedEmail;
      const hydrated: UserProfile = {
        ...existing,
        normalizedEmail,
        role: resolvedRole,
        createdAt: parseTimestamp(existing.createdAt),
        updatedAt:
          resolvedRole !== existing.role || needsNormUpdate
            ? new Date()
            : parseTimestamp(existing.updatedAt),
      };
      if (resolvedRole !== existing.role || needsNormUpdate) {
        writeMockList(
          MOCK_STORAGE_KEYS.USERS,
          users.map((u) => (u.uid === uid ? hydrated : u)),
        );
      }
      return hydrated;
    }
    const created: UserProfile = {
      uid,
      email: safeEmail,
      normalizedEmail,
      displayName: safeDisplayName,
      role: isBootAdmin ? 'ADMIN' : 'CLIENT',
      company: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    writeMockList(MOCK_STORAGE_KEYS.USERS, [...users, created]);
    return created;
  }

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const storedRole = data.role === 'ADMIN' ? 'ADMIN' : 'CLIENT';
      const resolvedRole = isBootAdmin ? 'ADMIN' : storedRole;

      const allowedKeys = new Set([
        'uid',
        'email',
        'normalizedEmail',
        'displayName',
        'role',
        'company',
        'createdAt',
        'updatedAt',
      ]);
      const hasUnexpectedKeys = Object.keys(data).some((k) => !allowedKeys.has(k));
      const missingNormalizedEmail =
        typeof data.normalizedEmail !== 'string' || !data.normalizedEmail;
      const needsRepair =
        hasUnexpectedKeys ||
        String(data.uid ?? '') !== uid ||
        String(data.email ?? '') !== safeEmail ||
        data.normalizedEmail !== normalizedEmail ||
        typeof data.displayName !== 'string' ||
        data.displayName.trim().length === 0 ||
        typeof data.company !== 'string' ||
        !(data.createdAt instanceof Timestamp);

      if (isBootAdmin && (storedRole !== 'ADMIN' || needsRepair)) {
        const cleanDisplayName =
          truncateStr(typeof data.displayName === 'string' ? data.displayName : '', SCHEMA_LIMITS.NAME_MAX) ||
          safeDisplayName;
        const cleanCompany =
          typeof data.company === 'string' ? truncateStr(data.company, SCHEMA_LIMITS.COMPANY_MAX) : '';
        await setDoc(userRef, {
          uid,
          email: safeEmail,
          normalizedEmail,
          displayName: cleanDisplayName,
          role: 'ADMIN',
          company: cleanCompany,
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (missingNormalizedEmail && normalizedEmail) {
        try {
          await updateDoc(userRef, {
            normalizedEmail,
            updatedAt: serverTimestamp(),
          });
        } catch (backfillErr) {
          console.warn('Skipped normalizedEmail backfill:', backfillErr);
        }
      }

      if (isBootAdmin) {
        await ensureAdminMembershipDoc(uid, safeEmail);
      }

      return {
        uid: String(data.uid ?? uid),
        email: String(data.email ?? safeEmail),
        normalizedEmail:
          typeof data.normalizedEmail === 'string' && data.normalizedEmail
            ? data.normalizedEmail
            : normalizedEmail,
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName
            : safeDisplayName,
        role: resolvedRole,
        company: typeof data.company === 'string' ? data.company : '',
        createdAt: parseTimestamp(data.createdAt),
        updatedAt: resolvedRole !== storedRole ? new Date() : parseTimestamp(data.updatedAt),
      };
    }

    const payload = {
      uid,
      email: safeEmail,
      normalizedEmail,
      displayName: safeDisplayName,
      role: isBootAdmin ? 'ADMIN' : 'CLIENT',
      company: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);

    if (isBootAdmin) {
      await ensureAdminMembershipDoc(uid, safeEmail);
    }

    return {
      uid: payload.uid,
      email: payload.email,
      normalizedEmail: payload.normalizedEmail,
      displayName: payload.displayName,
      role: payload.role as 'ADMIN' | 'CLIENT',
      company: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkAdminMembership(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (email && emailVerified && isSuperAdminEmail(email)) {
    return true;
  }
  if (isMockMode || !db) {
    const users = readMockList<UserProfile>(MOCK_STORAGE_KEYS.USERS, []);
    return users.some((u) => u.uid === uid && u.role === 'ADMIN');
  }
  const cleanUid = sanitizeId(uid);
  try {
    const adminSnap = await getDoc(doc(db, 'admins', cleanUid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function updateUserCompanyProfile(
  uid: string,
  displayName: string,
  company: string,
): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const safeName = truncateStr(displayName, SCHEMA_LIMITS.NAME_MAX) || 'Client';
  const safeCompany = truncateStr(company, SCHEMA_LIMITS.COMPANY_MAX);

  if (isMockMode || !db) {
    const users = readMockList<UserProfile>(MOCK_STORAGE_KEYS.USERS, []);
    const updated = users.map((u) =>
      u.uid === cleanUid ? { ...u, displayName: safeName, company: safeCompany, updatedAt: new Date() } : u,
    );
    writeMockList(MOCK_STORAGE_KEYS.USERS, updated);
    return;
  }

  try {
    await updateDoc(doc(db, 'users', cleanUid), {
      displayName: safeName,
      company: safeCompany,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${cleanUid}`);
  }
}

// -----------------------------------------------------------------------------
// SaaS Products Catalog
// -----------------------------------------------------------------------------
function mergeMissingRestoredStudioProducts(items: SaasProduct[]): {
  merged: SaasProduct[];
  hasUnseededDefaults: boolean;
} {
  const existingIds = new Set(items.map((p) => p.id));
  const additions = DEFAULT_SAAS_PRODUCTS.filter((p) => !existingIds.has(p.id));
  const merged = [...items, ...additions].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
  return {
    merged,
    hasUnseededDefaults: additions.length > 0,
  };
}

const LEXVAULT_LAUNCH_MS = new Date('2026-12-07T07:06:00Z').getTime();

function normalizeLegacyProductState(product: SaasProduct): SaasProduct {
  if (
    product.id === 'lexvault-ai' &&
    (product.status === 'COMING_SOON' || product.demoUrl === 'https://lexvault-demo.growbizai.io') &&
    product.updatedAt.getTime() < LEXVAULT_LAUNCH_MS
  ) {
    return {
      ...product,
      status: 'LIVE',
      demoUrl: '/lexvault-demo',
      appUrl: '/lexvault-demo',
    };
  }
  if (product.id === 'personal-ai-assistant' && product.startingPrice === 19) {
    return {
      ...product,
      startingPrice: 49,
    };
  }
  if (product.id === 'voxflow-ai' && product.startingPrice === 29) {
    return {
      ...product,
      startingPrice: 9,
    };
  }
  if (product.id === 'coachpulse-ai' && product.startingPrice === 19) {
    return {
      ...product,
      startingPrice: 9,
    };
  }
  if (product.id === 'growbiz-keyword-pro' && product.startingPrice === 19) {
    return {
      ...product,
      startingPrice: 9,
    };
  }
  if (
    product.id === 'medicore-hms' &&
    product.imageUrl === '/src/assets/images/product_medicore_hms_1796569722866.jpg'
  ) {
    return {
      ...product,
      imageUrl: '/assets/aistudio/MediCore_HMS_f5270c4a.jpeg',
    };
  }
  return product;
}

export async function fetchProducts(): Promise<{ items: SaasProduct[]; usingDefaults: boolean }> {
  if (isMockMode || !db) {
    const stored = readMockList<SaasProduct>(MOCK_STORAGE_KEYS.PRODUCTS, DEFAULT_SAAS_PRODUCTS);
    const parsed = stored.map((p) =>
      normalizeLegacyProductState({
        ...p,
        createdAt: parseTimestamp(p.createdAt),
        updatedAt: parseTimestamp(p.updatedAt),
      }),
    );
    const { merged, hasUnseededDefaults } = mergeMissingRestoredStudioProducts(parsed);
    return {
      items: merged,
      usingDefaults: stored === DEFAULT_SAAS_PRODUCTS || hasUnseededDefaults,
    };
  }

  const path = 'products';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: DEFAULT_SAAS_PRODUCTS, usingDefaults: true };
    }
    const items: SaasProduct[] = snap.docs.map((d) => {
      const data = d.data();
      return normalizeLegacyProductState({
        id: d.id,
        name: String(data.name ?? ''),
        slug: String(data.slug ?? d.id),
        category: String(data.category ?? 'SaaS Platform'),
        tagline: String(data.tagline ?? ''),
        description: String(data.description ?? ''),
        demoUrl: String(data.demoUrl ?? '#'),
        appUrl: String(data.appUrl ?? '#'),
        imageUrl: String(data.imageUrl ?? '/assets/aistudio/MediCore_HMS_f5270c4a.jpeg'),
        startingPrice: Number(data.startingPrice ?? 29),
        status: data.status === 'COMING_SOON' ? 'COMING_SOON' : 'LIVE',
        highlights: Array.isArray(data.highlights) ? data.highlights.map(String) : ['Automated workflow engine'],
        createdAt: parseTimestamp(data.createdAt),
        updatedAt: parseTimestamp(data.updatedAt),
      });
    });
    const { merged, hasUnseededDefaults } = mergeMissingRestoredStudioProducts(items);
    return { items: merged, usingDefaults: hasUnseededDefaults };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface ProductInput {
  id?: string;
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
}

export async function saveProduct(input: ProductInput, isEdit: boolean): Promise<SaasProduct> {
  const slug = sanitizeSlug(input.slug || input.name);
  const id = sanitizeId(input.id || slug);
  const safeHighlights = input.highlights
    .map((h) => truncateStr(h, SCHEMA_LIMITS.HIGHLIGHT_ITEM_MAX))
    .filter(Boolean)
    .slice(0, SCHEMA_LIMITS.HIGHLIGHT_COUNT_MAX);

  if (safeHighlights.length === 0) {
    safeHighlights.push('Enterprise cloud deployment');
  }

  const normalized = {
    name: truncateStr(input.name, SCHEMA_LIMITS.NAME_MAX),
    slug,
    category: truncateStr(input.category, SCHEMA_LIMITS.CATEGORY_MAX),
    tagline: truncateStr(input.tagline, SCHEMA_LIMITS.TAGLINE_MAX),
    description: truncateStr(input.description, SCHEMA_LIMITS.DESCRIPTION_MAX),
    demoUrl: truncateStr(input.demoUrl, SCHEMA_LIMITS.URL_MAX) || 'https://demo.growbizai.io',
    appUrl: truncateStr(input.appUrl, SCHEMA_LIMITS.URL_MAX) || 'https://app.growbizai.io',
    imageUrl:
      truncateStr(input.imageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX) ||
      '/assets/aistudio/MediCore_HMS_f5270c4a.jpeg',
    startingPrice: Math.max(0, Number(input.startingPrice) || 0),
    status: (input.status === 'COMING_SOON' ? 'COMING_SOON' : 'LIVE') as ProductStatus,
    highlights: safeHighlights,
  };

  if (isMockMode || !db) {
    const existing = readMockList<SaasProduct>(MOCK_STORAGE_KEYS.PRODUCTS, DEFAULT_SAAS_PRODUCTS);
    const now = new Date();
    const record: SaasProduct = {
      id,
      ...normalized,
      createdAt: existing.find((p) => p.id === id)?.createdAt ?? now,
      updatedAt: now,
    };
    const next = existing.some((p) => p.id === id)
      ? existing.map((p) => (p.id === id ? record : p))
      : [...existing, record];
    writeMockList(MOCK_STORAGE_KEYS.PRODUCTS, next);
    return record;
  }

  const path = `products/${id}`;
  try {
    const ref = doc(db, 'products', id);
    if (isEdit) {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          ...normalized,
          updatedAt: serverTimestamp(),
        });
        return {
          id,
          ...normalized,
          createdAt: parseTimestamp(existingSnap.data().createdAt),
          updatedAt: new Date(),
        };
      }
    }

    await setDoc(ref, {
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id,
      ...normalized,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const id = sanitizeId(productId);
  if (isMockMode || !db) {
    const existing = readMockList<SaasProduct>(MOCK_STORAGE_KEYS.PRODUCTS, DEFAULT_SAAS_PRODUCTS);
    writeMockList(
      MOCK_STORAGE_KEYS.PRODUCTS,
      existing.filter((p) => p.id !== id),
    );
    return;
  }

  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Pricing Plans
// -----------------------------------------------------------------------------
export async function fetchPlans(): Promise<{ items: PricingPlan[]; usingDefaults: boolean }> {
  if (isMockMode || !db) {
    const stored = readMockList<PricingPlan>(MOCK_STORAGE_KEYS.PLANS, DEFAULT_PRICING_PLANS);
    return {
      items: stored
        .map((p) => ({ ...p, updatedAt: parseTimestamp(p.updatedAt) }))
        .sort((a, b) => a.sortOrder - b.sortOrder),
      usingDefaults: stored === DEFAULT_PRICING_PLANS,
    };
  }

  const path = 'plans';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: DEFAULT_PRICING_PLANS, usingDefaults: true };
    }
    const items: PricingPlan[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        audience: String(data.audience ?? ''),
        category: data.category === 'AGENCY' ? 'AGENCY' : 'SAAS',
        monthlyPrice: Number(data.monthlyPrice ?? 0),
        yearlyPrice: Number(data.yearlyPrice ?? 0),
        trialDays: Number(data.trialDays ?? 0),
        isPopular: Boolean(data.isPopular),
        features: Array.isArray(data.features) ? data.features.map(String) : ['Standard access'],
        sortOrder: Number(data.sortOrder ?? 1),
        updatedAt: parseTimestamp(data.updatedAt),
      };
    });
    return { items, usingDefaults: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface PlanInput {
  id?: string;
  name: string;
  audience: string;
  category: PlanCategory;
  monthlyPrice: number;
  yearlyPrice: number;
  trialDays: number;
  isPopular: boolean;
  features: string[];
  sortOrder: number;
}

export async function savePlan(input: PlanInput): Promise<PricingPlan> {
  const id = sanitizeId(input.id || `${input.category.toLowerCase()}-${input.name.toLowerCase()}`);
  const safeFeatures = input.features
    .map((f) => truncateStr(f, SCHEMA_LIMITS.FEATURE_ITEM_MAX))
    .filter(Boolean)
    .slice(0, SCHEMA_LIMITS.FEATURE_COUNT_MAX);

  if (safeFeatures.length === 0) {
    safeFeatures.push('Core platform capabilities');
  }

  const normalized = {
    name: truncateStr(input.name, SCHEMA_LIMITS.PLAN_NAME_MAX),
    audience: truncateStr(input.audience, SCHEMA_LIMITS.AUDIENCE_MAX),
    category: (input.category === 'AGENCY' ? 'AGENCY' : 'SAAS') as PlanCategory,
    monthlyPrice: Math.max(0, Number(input.monthlyPrice) || 0),
    yearlyPrice: Math.max(0, Number(input.yearlyPrice) || 0),
    trialDays: Math.min(90, Math.max(0, Math.round(Number(input.trialDays) || 0))),
    isPopular: Boolean(input.isPopular),
    features: safeFeatures,
    sortOrder: Math.min(1000, Math.max(0, Math.round(Number(input.sortOrder) || 1))),
  };

  if (isMockMode || !db) {
    const existing = readMockList<PricingPlan>(MOCK_STORAGE_KEYS.PLANS, DEFAULT_PRICING_PLANS);
    const record: PricingPlan = { id, ...normalized, updatedAt: new Date() };
    const next = existing.some((p) => p.id === id)
      ? existing.map((p) => (p.id === id ? record : p))
      : [...existing, record];
    writeMockList(MOCK_STORAGE_KEYS.PLANS, next);
    return record;
  }

  const path = `plans/${id}`;
  try {
    await setDoc(doc(db, 'plans', id), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
    return { id, ...normalized, updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePlan(planId: string): Promise<void> {
  const id = sanitizeId(planId);
  if (isMockMode || !db) {
    const existing = readMockList<PricingPlan>(MOCK_STORAGE_KEYS.PLANS, DEFAULT_PRICING_PLANS);
    writeMockList(
      MOCK_STORAGE_KEYS.PLANS,
      existing.filter((p) => p.id !== id),
    );
    return;
  }

  const path = `plans/${id}`;
  try {
    await deleteDoc(doc(db, 'plans', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Subscriptions
// -----------------------------------------------------------------------------
export interface CreateSubscriptionInput {
  userId: string;
  userEmail: string;
  emailVerified?: boolean;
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
  trialDays: number;
  paymentMethod?: PaymentMethod;
  recipientAccount?: string;
  senderAccount?: string;
  airtmRecipientEmail?: string;
  clientAirtmEmail?: string;
  airtmTransactionId?: string;
}

export async function checkTrialEligibility(params: {
  userId?: string;
  userEmail?: string;
  clientAirtmEmail?: string;
  productId?: string;
}): Promise<TrialEligibilityResult> {
  if (isDisposableEmail(params.userEmail) || isDisposableEmail(params.clientAirtmEmail)) {
    return {
      eligible: false,
      isDisposableBlocked: true,
      reason: DISPOSABLE_EMAIL_ERROR_MESSAGE,
    };
  }

  const cleanUid =
    params.userId && params.userId !== 'guest' ? sanitizeId(params.userId) : '';
  const normUserEmail = normalizeEmailForTrialCheck(params.userEmail);
  const normClientAirtm = normalizeEmailForTrialCheck(params.clientAirtmEmail);

  const emailSet = new Set<string>();
  if (normUserEmail) emailSet.add(normUserEmail);
  if (normClientAirtm) emailSet.add(normClientAirtm);

  if (isMockMode || !db) {
    const subs = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []).map((s) =>
      parseSubscriptionDoc(s.id, s as unknown as Record<string, unknown>),
    );
    const payments = readMockList<AirtmPaymentRequest>(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, []);
    const claims = readMockList<TrialClaimRecord>(MOCK_STORAGE_KEYS.TRIAL_CLAIMS, []);

    const matchedTrialSub = subs.find((s) => {
      if (!isTrialSubscriptionRecord(s)) return false;
      if (cleanUid && s.userId === cleanUid) return true;
      if (s.normalizedEmail && emailSet.has(normalizeEmailForTrialCheck(s.normalizedEmail))) {
        return true;
      }
      if (emailSet.has(normalizeEmailForTrialCheck(s.userEmail))) return true;
      if (s.clientAirtmEmail && emailSet.has(normalizeEmailForTrialCheck(s.clientAirtmEmail))) {
        return true;
      }
      return false;
    });
    if (matchedTrialSub) {
      return {
        eligible: false,
        reason: TRIAL_USED_BLOCKED_MESSAGE,
        existingTrialSubscription: matchedTrialSub,
      };
    }

    const trialUserIds = new Set(subs.filter(isTrialSubscriptionRecord).map((s) => s.userId));
    const matchedPaymentWithTrial = payments.find((p) => {
      const pMatchesIdentity =
        (cleanUid && p.userId === cleanUid) ||
        emailSet.has(normalizeEmailForTrialCheck(p.userEmail)) ||
        emailSet.has(normalizeEmailForTrialCheck(p.clientAirtmEmail));
      if (!pMatchesIdentity) return false;
      return (
        p.amountUsd === 0 ||
        trialUserIds.has(p.userId) ||
        (Boolean(p.subscriptionId) && subs.some((s) => s.id === p.subscriptionId && isTrialSubscriptionRecord(s)))
      );
    });
    if (matchedPaymentWithTrial) {
      return {
        eligible: false,
        reason: TRIAL_USED_BLOCKED_MESSAGE,
      };
    }

    const claimKeys = new Set<string>();
    if (cleanUid) claimKeys.add(cleanUid);
    for (const em of emailSet) {
      claimKeys.add(hashEmailClaimKey(em));
    }
    if (claims.some((c) => claimKeys.has(c.id) || (cleanUid && c.userId === cleanUid))) {
      return {
        eligible: false,
        reason: TRIAL_USED_BLOCKED_MESSAGE,
      };
    }

    return { eligible: true };
  }

  const firestore = db;
  try {
    // 1. Check O(1) anti-abuse trialClaims markers for UID and canonically normalized emails
    const claimKeysToCheck = new Set<string>();
    if (cleanUid) claimKeysToCheck.add(cleanUid);
    for (const em of emailSet) {
      claimKeysToCheck.add(hashEmailClaimKey(em));
    }

    if (claimKeysToCheck.size > 0) {
      const claimSnaps = await Promise.all(
        Array.from(claimKeysToCheck).map((key) => getDoc(doc(firestore, 'trialClaims', key))),
      );
      if (claimSnaps.some((snap) => snap.exists())) {
        return {
          eligible: false,
          reason: TRIAL_USED_BLOCKED_MESSAGE,
        };
      }
    }

    // 2. Check authenticated user's subscriptions and payment requests directly
    if (cleanUid) {
      const [subSnap, paySnap] = await Promise.all([
        getDocs(query(collection(firestore, 'subscriptions'), where('userId', '==', cleanUid), limit(50))),
        getDocs(query(collection(firestore, 'airtmPayments'), where('userId', '==', cleanUid), limit(50))),
      ]);

      const userSubs = subSnap.docs.map((d) => parseSubscriptionDoc(d.id, d.data()));
      const existingTrial = userSubs.find((s) => isTrialSubscriptionRecord(s));
      if (existingTrial) {
        return {
          eligible: false,
          reason: TRIAL_USED_BLOCKED_MESSAGE,
          existingTrialSubscription: existingTrial,
        };
      }

      // Cross-check any normalized emails discovered on user's past subscriptions / payments
      const discoveredEmailKeys = new Set<string>();
      for (const s of userSubs) {
        const uEm = normalizeEmailForTrialCheck(s.normalizedEmail || s.userEmail);
        const cEm = normalizeEmailForTrialCheck(s.clientAirtmEmail);
        if (uEm) discoveredEmailKeys.add(hashEmailClaimKey(uEm));
        if (cEm) discoveredEmailKeys.add(hashEmailClaimKey(cEm));
      }
      for (const d of paySnap.docs) {
        const p = parseAirtmPaymentDoc(d.id, d.data());
        if (p.amountUsd === 0) {
          return {
            eligible: false,
            reason: TRIAL_USED_BLOCKED_MESSAGE,
          };
        }
        const uEm = normalizeEmailForTrialCheck(p.userEmail);
        const cEm = normalizeEmailForTrialCheck(p.clientAirtmEmail);
        if (uEm) discoveredEmailKeys.add(hashEmailClaimKey(uEm));
        if (cEm) discoveredEmailKeys.add(hashEmailClaimKey(cEm));
      }

      const extraChecks = Array.from(discoveredEmailKeys).filter((k) => !claimKeysToCheck.has(k));
      if (extraChecks.length > 0) {
        const extraSnaps = await Promise.all(
          extraChecks.map((key) => getDoc(doc(firestore, 'trialClaims', key))),
        );
        if (extraSnaps.some((snap) => snap.exists())) {
          return {
            eligible: false,
            reason: TRIAL_USED_BLOCKED_MESSAGE,
          };
        }
      }
    }

    return { eligible: true };
  } catch (error) {
    console.warn('Trial eligibility check fallback:', error);
    return { eligible: true };
  }
}

export async function createSubscription(input: CreateSubscriptionInput): Promise<SubscriptionRecord> {
  const id = generateRecordId('sub');
  const now = new Date();
  const isPaidGateway =
    input.paymentMethod === 'AIRTM' ||
    input.paymentMethod === 'BKASH' ||
    input.paymentMethod === 'NAGAD';
  const isTrialRequest = input.paymentMethod === 'FREE_TRIAL' || (!isPaidGateway && input.trialDays > 0);

  const cleanUid = sanitizeId(input.userId);
  const cleanUserEmail = truncateStr(input.userEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const normalizedUserEmail = normalizeEmailForTrialCheck(cleanUserEmail);
  const cleanClientAirtm = truncateStr(input.clientAirtmEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const cleanAirtmTx = truncateStr(input.airtmTransactionId, SCHEMA_LIMITS.AIRTM_TX_MAX);
  const cleanAirtmRecipient = truncateStr(
    input.airtmRecipientEmail || (input.paymentMethod === 'AIRTM' ? AIRTM_RECIPIENT_EMAIL : ''),
    SCHEMA_LIMITS.EMAIL_MAX,
  );
  const cleanRecipientAccount = truncateStr(
    input.recipientAccount ||
      (input.paymentMethod === 'BKASH' || input.paymentMethod === 'NAGAD'
        ? BKASH_NAGAD_NUMBER
        : input.paymentMethod === 'AIRTM'
          ? AIRTM_RECIPIENT_EMAIL
          : ''),
    SCHEMA_LIMITS.EMAIL_MAX,
  );
  const cleanSenderAccount = truncateStr(
    input.senderAccount || (input.paymentMethod === 'AIRTM' ? cleanClientAirtm : ''),
    SCHEMA_LIMITS.EMAIL_MAX,
  );
  const cleanProductId = sanitizeId(input.productId);

  if (isTrialRequest) {
    if (!cleanUid || cleanUid === 'guest' || input.emailVerified === false) {
      throw new Error('Sign in with Google to Start 14-Day Free Trial');
    }
    if (isDisposableEmail(cleanUserEmail) || isDisposableEmail(cleanClientAirtm)) {
      throw new Error(DISPOSABLE_EMAIL_ERROR_MESSAGE);
    }

    const eligibility = await checkTrialEligibility({
      userId: cleanUid,
      userEmail: cleanUserEmail,
      clientAirtmEmail: cleanClientAirtm,
      productId: cleanProductId,
    });
    if (!eligibility.eligible) {
      throw new Error(eligibility.reason ?? TRIAL_USED_BLOCKED_MESSAGE);
    }
  }

  const trialStartDate = isTrialRequest ? now : undefined;
  const trialEndDate = isTrialRequest
    ? new Date(now.getTime() + FOURTEEN_DAYS_MS)
    : undefined;
  const normalizedBillingCycle: BillingCycle =
    input.billingCycle === 'LIFETIME'
      ? 'LIFETIME'
      : input.billingCycle === 'YEARLY'
        ? 'YEARLY'
        : 'MONTHLY';
  const paidDays =
    normalizedBillingCycle === 'LIFETIME' ? 36500 : normalizedBillingCycle === 'YEARLY' ? 365 : 30;
  const validUntilDate = trialEndDate ?? new Date(now.getTime() + paidDays * 24 * 60 * 60 * 1000);
  const initialStatus: SubscriptionStatus = isTrialRequest ? 'TRIAL_ACTIVE' : 'PENDING';

  const cleanWebsiteUrl = sanitizeWebsiteUrl(input.websiteUrl);
  const normalized = {
    userId: cleanUid,
    userEmail: cleanUserEmail,
    ...(normalizedUserEmail ? { normalizedEmail: normalizedUserEmail } : {}),
    userName: truncateStr(input.userName, SCHEMA_LIMITS.NAME_MAX) || 'Client',
    companyName: truncateStr(input.companyName, SCHEMA_LIMITS.COMPANY_MAX),
    ...(cleanWebsiteUrl ? { websiteUrl: cleanWebsiteUrl } : {}),
    productId: cleanProductId,
    productName: truncateStr(input.productName, SCHEMA_LIMITS.NAME_MAX),
    appUrl: truncateStr(input.appUrl, SCHEMA_LIMITS.URL_MAX),
    planId: sanitizeId(input.planId),
    planName: truncateStr(input.planName, SCHEMA_LIMITS.PLAN_NAME_MAX),
    billingCycle: normalizedBillingCycle,
    amountUsd: Math.max(0, Number(input.amountUsd) || 0),
    status: initialStatus,
    ...(isTrialRequest
      ? { paymentMethod: 'FREE_TRIAL' as PaymentMethod }
      : input.paymentMethod
        ? { paymentMethod: input.paymentMethod }
        : {}),
    ...(cleanRecipientAccount ? { recipientAccount: cleanRecipientAccount } : {}),
    ...(cleanSenderAccount ? { senderAccount: cleanSenderAccount } : {}),
    ...(cleanAirtmRecipient ? { airtmRecipientEmail: cleanAirtmRecipient } : {}),
    ...(cleanClientAirtm ? { clientAirtmEmail: cleanClientAirtm } : {}),
    ...(cleanAirtmTx ? { airtmTransactionId: cleanAirtmTx } : {}),
  };

  const claimIds = new Set<string>();
  if (isTrialRequest) {
    claimIds.add(cleanUid);
    if (normalizedUserEmail) {
      claimIds.add(hashEmailClaimKey(normalizedUserEmail));
    }
    if (normalizeEmailForTrialCheck(cleanClientAirtm)) {
      claimIds.add(hashEmailClaimKey(cleanClientAirtm));
    }
  }

  if (isMockMode || !db) {
    const existing = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    const record: SubscriptionRecord = {
      id,
      ...normalized,
      ...(trialStartDate ? { trialStartDate } : {}),
      ...(trialEndDate ? { trialEndDate } : {}),
      validUntil: validUntilDate,
      createdAt: now,
      updatedAt: now,
    };
    writeMockList(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, [record, ...existing]);

    if (isTrialRequest && claimIds.size > 0) {
      const existingClaims = readMockList<TrialClaimRecord>(MOCK_STORAGE_KEYS.TRIAL_CLAIMS, []);
      const newClaims: TrialClaimRecord[] = Array.from(claimIds).map((cid) => ({
        id: cid,
        userId: cleanUid,
        productId: cleanProductId,
        createdAt: now,
      }));
      writeMockList(MOCK_STORAGE_KEYS.TRIAL_CLAIMS, [...newClaims, ...existingClaims]);
    }

    if (isTrialRequest) {
      void triggerOutboundWebhookEvent('saas.trial.started', {
        subscriptionId: record.id,
        productId: record.productId,
        productName: record.productName,
        planId: record.planId,
        planName: record.planName,
        billingCycle: record.billingCycle,
        amountUsd: record.amountUsd,
        userEmail: record.userEmail,
        userName: record.userName,
        status: record.status,
      });
    }

    return record;
  }

  const path = `subscriptions/${id}`;
  try {
    if (isTrialRequest && trialEndDate) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'subscriptions', id), {
        ...normalized,
        trialStartDate: serverTimestamp(),
        trialEndDate: Timestamp.fromDate(trialEndDate),
        validUntil: Timestamp.fromDate(trialEndDate),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const cid of claimIds) {
        batch.set(doc(db, 'trialClaims', cid), {
          id: cid,
          userId: cleanUid,
          productId: cleanProductId,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await setDoc(doc(db, 'subscriptions', id), {
        ...normalized,
        validUntil: Timestamp.fromDate(validUntilDate),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (isTrialRequest) {
      void triggerOutboundWebhookEvent('saas.trial.started', {
        subscriptionId: id,
        productId: normalized.productId,
        productName: normalized.productName,
        planId: normalized.planId,
        planName: normalized.planName,
        billingCycle: normalized.billingCycle,
        amountUsd: normalized.amountUsd,
        userEmail: normalized.userEmail,
        userName: normalized.userName,
        status: normalized.status,
      });
    }

    return {
      id,
      ...normalized,
      ...(trialStartDate ? { trialStartDate } : {}),
      ...(trialEndDate ? { trialEndDate } : {}),
      validUntil: validUntilDate,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function parseSubscriptionDoc(id: string, data: Record<string, unknown>): SubscriptionRecord {
  const userEmail = String(data.userEmail ?? '');
  return {
    id,
    userId: String(data.userId ?? ''),
    userEmail,
    normalizedEmail:
      typeof data.normalizedEmail === 'string' && data.normalizedEmail
        ? data.normalizedEmail
        : normalizeEmailForTrialCheck(userEmail),
    userName: String(data.userName ?? ''),
    companyName: typeof data.companyName === 'string' ? data.companyName : '',
    ...(typeof data.websiteUrl === 'string' && data.websiteUrl
      ? { websiteUrl: data.websiteUrl }
      : {}),
    productId: String(data.productId ?? ''),
    productName: String(data.productName ?? ''),
    appUrl: String(data.appUrl ?? ''),
    planId: String(data.planId ?? ''),
    planName: String(data.planName ?? ''),
    billingCycle: (data.billingCycle === 'LIFETIME'
      ? 'LIFETIME'
      : data.billingCycle === 'YEARLY'
        ? 'YEARLY'
        : 'MONTHLY') as BillingCycle,
    amountUsd: Number(data.amountUsd ?? 0),
    status: (data.status as SubscriptionStatus) ?? 'PENDING',
    ...(data.paymentMethod === 'AIRTM' ||
    data.paymentMethod === 'BKASH' ||
    data.paymentMethod === 'NAGAD' ||
    data.paymentMethod === 'FREE_TRIAL'
      ? { paymentMethod: data.paymentMethod as PaymentMethod }
      : {}),
    ...(typeof data.recipientAccount === 'string'
      ? { recipientAccount: data.recipientAccount }
      : {}),
    ...(typeof data.senderAccount === 'string'
      ? { senderAccount: data.senderAccount }
      : {}),
    ...(typeof data.airtmRecipientEmail === 'string'
      ? { airtmRecipientEmail: data.airtmRecipientEmail }
      : {}),
    ...(typeof data.clientAirtmEmail === 'string'
      ? { clientAirtmEmail: data.clientAirtmEmail }
      : {}),
    ...(typeof data.airtmTransactionId === 'string'
      ? { airtmTransactionId: data.airtmTransactionId }
      : {}),
    ...(data.trialStartDate ? { trialStartDate: parseTimestamp(data.trialStartDate) } : {}),
    ...(data.trialEndDate ? { trialEndDate: parseTimestamp(data.trialEndDate) } : {}),
    validUntil: parseTimestamp(data.validUntil),
    createdAt: parseTimestamp(data.createdAt),
    updatedAt: parseTimestamp(data.updatedAt),
  };
}

async function syncExpiredTrialSubscriptions(
  records: SubscriptionRecord[],
): Promise<SubscriptionRecord[]> {
  const nowMs = Date.now();
  const expiredIds = new Set<string>();

  const updated = records.map((sub) => {
    if (
      (sub.status === 'TRIAL_ACTIVE' || sub.status === 'TRIAL') &&
      nowMs > getTrialEndDate(sub).getTime()
    ) {
      expiredIds.add(sub.id);
      return {
        ...sub,
        status: 'EXPIRED' as SubscriptionStatus,
        updatedAt: new Date(nowMs),
      };
    }
    return sub;
  });

  if (expiredIds.size === 0) return updated;

  if (isMockMode || !db) {
    const all = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.SUBSCRIPTIONS,
      all.map((s) =>
        expiredIds.has(s.id)
          ? { ...s, status: 'EXPIRED' as SubscriptionStatus, updatedAt: new Date(nowMs) }
          : s,
      ),
    );
    return updated;
  }

  await Promise.all(
    Array.from(expiredIds).map(async (subId) => {
      try {
        await updateDoc(doc(db!, 'subscriptions', subId), {
          status: 'EXPIRED',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn(`Deferred status sync to EXPIRED for ${subId}:`, err);
      }
    }),
  );

  return updated;
}

export async function fetchUserSubscriptions(userId: string): Promise<SubscriptionRecord[]> {
  const cleanUid = sanitizeId(userId);

  if (isMockMode || !db) {
    const all = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    const userSubs = all
      .filter((s) => s.userId === cleanUid)
      .map((s) => parseSubscriptionDoc(s.id, s as unknown as Record<string, unknown>));
    return await syncExpiredTrialSubscriptions(userSubs);
  }

  const path = 'subscriptions';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', cleanUid),
      limit(50),
    );
    const snap = await getDocs(q);
    const parsed = snap.docs
      .map((d) => parseSubscriptionDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return await syncExpiredTrialSubscriptions(parsed);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllSubscriptions(): Promise<SubscriptionRecord[]> {
  if (isMockMode || !db) {
    const all = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    const parsed = all.map((s) =>
      parseSubscriptionDoc(s.id, s as unknown as Record<string, unknown>),
    );
    return await syncExpiredTrialSubscriptions(parsed);
  }

  const path = 'subscriptions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    const parsed = snap.docs.map((d) => parseSubscriptionDoc(d.id, d.data()));
    return await syncExpiredTrialSubscriptions(parsed);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function cancelOwnSubscription(subscriptionId: string): Promise<void> {
  const id = sanitizeId(subscriptionId);
  if (isMockMode || !db) {
    const all = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.SUBSCRIPTIONS,
      all.map((s) => (s.id === id ? { ...s, status: 'CANCELLED', updatedAt: new Date() } : s)),
    );
    return;
  }

  const path = `subscriptions/${id}`;
  try {
    await updateDoc(doc(db, 'subscriptions', id), {
      status: 'CANCELLED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateSubscription(
  subscriptionId: string,
  updates: { status?: SubscriptionStatus; validUntil?: Date },
): Promise<void> {
  const id = sanitizeId(subscriptionId);
  if (isMockMode || !db) {
    const all = readMockList<SubscriptionRecord>(MOCK_STORAGE_KEYS.SUBSCRIPTIONS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.SUBSCRIPTIONS,
      all.map((s) =>
        s.id === id
          ? {
              ...s,
              ...(updates.status ? { status: updates.status } : {}),
              ...(updates.validUntil ? { validUntil: updates.validUntil } : {}),
              updatedAt: new Date(),
            }
          : s,
      ),
    );
    return;
  }

  const path = `subscriptions/${id}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status) payload.status = updates.status;
    if (updates.validUntil) payload.validUntil = Timestamp.fromDate(updates.validUntil);
    await updateDoc(doc(db, 'subscriptions', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Agency Leads
// -----------------------------------------------------------------------------
export interface CreateLeadInput {
  name: string;
  email: string;
  company?: string;
  serviceInterest: string;
  budgetRange: string;
  message: string;
}

export async function submitLead(input: CreateLeadInput): Promise<AgencyLead> {
  const id = generateRecordId('lead');
  const now = new Date();
  const normalized = {
    name: truncateStr(input.name, SCHEMA_LIMITS.NAME_MAX),
    email: truncateStr(input.email, SCHEMA_LIMITS.EMAIL_MAX),
    company: truncateStr(input.company, SCHEMA_LIMITS.COMPANY_MAX),
    serviceInterest: truncateStr(input.serviceInterest, SCHEMA_LIMITS.SERVICE_MAX),
    budgetRange: truncateStr(input.budgetRange, SCHEMA_LIMITS.BUDGET_MAX),
    message: truncateStr(input.message, SCHEMA_LIMITS.LEAD_MESSAGE_MAX),
    status: 'NEW' as LeadStatus,
  };

  if (isMockMode || !db) {
    const existing = readMockList<AgencyLead>(MOCK_STORAGE_KEYS.LEADS, []);
    const record: AgencyLead = { id, ...normalized, createdAt: now, updatedAt: now };
    writeMockList(MOCK_STORAGE_KEYS.LEADS, [record, ...existing]);
    void triggerOutboundWebhookEvent('lead.created', {
      leadId: record.id,
      name: record.name,
      email: record.email,
      company: record.company,
      serviceInterest: record.serviceInterest,
      budgetRange: record.budgetRange,
      status: record.status,
    });
    return record;
  }

  const path = `leads/${id}`;
  try {
    await setDoc(doc(db, 'leads', id), {
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void triggerOutboundWebhookEvent('lead.created', {
      leadId: id,
      name: normalized.name,
      email: normalized.email,
      company: normalized.company,
      serviceInterest: normalized.serviceInterest,
      budgetRange: normalized.budgetRange,
      status: normalized.status,
    });
    return { id, ...normalized, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllLeads(): Promise<AgencyLead[]> {
  if (isMockMode || !db) {
    const stored = readMockList<AgencyLead>(MOCK_STORAGE_KEYS.LEADS, []);
    return stored.map((l) => ({
      ...l,
      createdAt: parseTimestamp(l.createdAt),
      updatedAt: parseTimestamp(l.updatedAt),
    }));
  }

  const path = 'leads';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        company: typeof data.company === 'string' ? data.company : '',
        serviceInterest: String(data.serviceInterest ?? ''),
        budgetRange: String(data.budgetRange ?? ''),
        message: String(data.message ?? ''),
        status: (data.status as LeadStatus) ?? 'NEW',
        createdAt: parseTimestamp(data.createdAt),
        updatedAt: parseTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateLeadStatus(leadId: string, status: LeadStatus): Promise<void> {
  const id = sanitizeId(leadId);
  if (isMockMode || !db) {
    const stored = readMockList<AgencyLead>(MOCK_STORAGE_KEYS.LEADS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.LEADS,
      stored.map((l) => (l.id === id ? { ...l, status, updatedAt: new Date() } : l)),
    );
    return;
  }

  const path = `leads/${id}`;
  try {
    await updateDoc(doc(db, 'leads', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeLead(leadId: string): Promise<void> {
  const id = sanitizeId(leadId);
  if (isMockMode || !db) {
    const stored = readMockList<AgencyLead>(MOCK_STORAGE_KEYS.LEADS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.LEADS,
      stored.filter((l) => l.id !== id),
    );
    return;
  }

  const path = `leads/${id}`;
  try {
    await deleteDoc(doc(db, 'leads', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Explicit Admin Seed Utility (Triggered manually by Admin action only)
// -----------------------------------------------------------------------------
export async function seedDefaultCatalogToFirestore(): Promise<void> {
  if (isMockMode || !db) {
    writeMockList(MOCK_STORAGE_KEYS.PRODUCTS, DEFAULT_SAAS_PRODUCTS);
    writeMockList(MOCK_STORAGE_KEYS.PLANS, DEFAULT_PRICING_PLANS);
    return;
  }

  try {
    const existingSnap = await getDocs(query(collection(db, 'products'), limit(100)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    for (const product of DEFAULT_SAAS_PRODUCTS) {
      const id = sanitizeId(product.id);
      if (existingIds.has(id)) continue;
      const ref = doc(db, 'products', id);
      batch.set(ref, {
        name: truncateStr(product.name, SCHEMA_LIMITS.NAME_MAX),
        slug: sanitizeSlug(product.slug || id),
        category: truncateStr(product.category, SCHEMA_LIMITS.CATEGORY_MAX),
        tagline: truncateStr(product.tagline, SCHEMA_LIMITS.TAGLINE_MAX),
        description: truncateStr(product.description, SCHEMA_LIMITS.DESCRIPTION_MAX),
        demoUrl: truncateStr(product.demoUrl, SCHEMA_LIMITS.URL_MAX),
        appUrl: truncateStr(product.appUrl, SCHEMA_LIMITS.URL_MAX),
        imageUrl: truncateStr(product.imageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX),
        startingPrice: Math.max(0, Number(product.startingPrice) || 0),
        status: product.status === 'COMING_SOON' ? 'COMING_SOON' : 'LIVE',
        highlights: product.highlights
          .map((h) => truncateStr(h, SCHEMA_LIMITS.HIGHLIGHT_ITEM_MAX))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.HIGHLIGHT_COUNT_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const plan of DEFAULT_PRICING_PLANS) {
      const ref = doc(db, 'plans', sanitizeId(plan.id));
      batch.set(ref, {
        name: truncateStr(plan.name, SCHEMA_LIMITS.PLAN_NAME_MAX),
        audience: truncateStr(plan.audience, SCHEMA_LIMITS.AUDIENCE_MAX),
        category: plan.category === 'AGENCY' ? 'AGENCY' : 'SAAS',
        monthlyPrice: Math.max(0, Number(plan.monthlyPrice) || 0),
        yearlyPrice: Math.max(0, Number(plan.yearlyPrice) || 0),
        trialDays: Math.min(90, Math.max(0, Math.round(Number(plan.trialDays) || 0))),
        isPopular: Boolean(plan.isPopular),
        features: plan.features
          .map((f) => truncateStr(f, SCHEMA_LIMITS.FEATURE_ITEM_MAX))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.FEATURE_COUNT_MAX),
        sortOrder: Math.min(1000, Math.max(0, Math.round(Number(plan.sortOrder) || 1))),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products+plans');
  }
}

// -----------------------------------------------------------------------------
// Personal AI Assistant SaaS & Unified Admin Controls
// -----------------------------------------------------------------------------
export async function fetchAllUsers(): Promise<UserProfile[]> {
  if (isMockMode || !db) {
    const users = readMockList<UserProfile>(MOCK_STORAGE_KEYS.USERS, []);
    return users.map((u) => ({
      ...u,
      createdAt: parseTimestamp(u.createdAt),
      updatedAt: parseTimestamp(u.updatedAt),
    }));
  }

  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const email = String(data.email ?? '');
      return {
        uid: String(data.uid ?? d.id),
        email,
        normalizedEmail:
          typeof data.normalizedEmail === 'string' && data.normalizedEmail
            ? data.normalizedEmail
            : normalizeEmailForTrialCheck(email),
        displayName: String(data.displayName ?? 'Client'),
        role: data.role === 'ADMIN' ? 'ADMIN' : 'CLIENT',
        company: typeof data.company === 'string' ? data.company : '',
        createdAt: parseTimestamp(data.createdAt),
        updatedAt: parseTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function parseAssistantDoc(id: string, data: Record<string, unknown>): Assistant {
  return {
    id: String(data.id ?? id),
    user_id: String(data.user_id ?? ''),
    name: String(data.name ?? 'AI Assistant'),
    role_title: String(data.role_title ?? 'Personal Assistant'),
    system_prompt: String(data.system_prompt ?? ''),
    welcome_message: String(data.welcome_message ?? ''),
    is_public_template: Boolean(data.is_public_template),
    created_at: parseTimestamp(data.created_at),
    updated_at: parseTimestamp(data.updated_at),
  };
}

export async function fetchAssistants(userId: string): Promise<{
  publicTemplates: Assistant[];
  customAssistants: Assistant[];
  usingDefaultTemplates: boolean;
}> {
  const cleanUid = sanitizeId(userId);

  if (isMockMode || !db) {
    const all = readMockList<Assistant>(MOCK_STORAGE_KEYS.ASSISTANTS, DEFAULT_PUBLIC_ASSISTANTS).map(
      (a) => ({
        ...a,
        created_at: parseTimestamp(a.created_at),
        updated_at: parseTimestamp(a.updated_at),
      }),
    );
    const publicTemplates = all.filter((a) => a.is_public_template);
    const customAssistants = all.filter((a) => !a.is_public_template && a.user_id === cleanUid);
    return {
      publicTemplates: publicTemplates.length > 0 ? publicTemplates : DEFAULT_PUBLIC_ASSISTANTS,
      customAssistants,
      usingDefaultTemplates: publicTemplates.length === 0,
    };
  }

  const path = 'assistants';
  try {
    const [pubSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('is_public_template', '==', true), limit(50))),
      getDocs(query(collection(db, path), where('user_id', '==', cleanUid), limit(50))),
    ]);

    const byId = new Map<string, Assistant>();
    for (const d of pubSnap.docs) {
      byId.set(d.id, parseAssistantDoc(d.id, d.data()));
    }
    for (const d of ownSnap.docs) {
      byId.set(d.id, parseAssistantDoc(d.id, d.data()));
    }

    const allDocs = Array.from(byId.values());
    const dbPublic = allDocs
      .filter((a) => a.is_public_template)
      .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
    const customAssistants = allDocs
      .filter((a) => !a.is_public_template && a.user_id === cleanUid)
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());

    return {
      publicTemplates: dbPublic.length > 0 ? dbPublic : DEFAULT_PUBLIC_ASSISTANTS,
      customAssistants,
      usingDefaultTemplates: dbPublic.length === 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAssistantsForAdmin(): Promise<{
  items: Assistant[];
  usingDefaults: boolean;
}> {
  if (isMockMode || !db) {
    const stored = readMockList<Assistant>(MOCK_STORAGE_KEYS.ASSISTANTS, DEFAULT_PUBLIC_ASSISTANTS);
    const items = stored.map((a) => ({
      ...a,
      created_at: parseTimestamp(a.created_at),
      updated_at: parseTimestamp(a.updated_at),
    }));
    const hasPublic = items.some((a) => a.is_public_template);
    return {
      items: hasPublic ? items : [...DEFAULT_PUBLIC_ASSISTANTS, ...items],
      usingDefaults: !hasPublic,
    };
  }

  const path = 'assistants';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    const items = snap.docs
      .map((d) => parseAssistantDoc(d.id, d.data()))
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());
    const hasPublic = items.some((a) => a.is_public_template);
    return {
      items: hasPublic ? items : [...DEFAULT_PUBLIC_ASSISTANTS, ...items],
      usingDefaults: !hasPublic,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedDefaultAssistantsToFirestore(adminUid: string): Promise<void> {
  const cleanAdminUid = sanitizeId(adminUid);
  if (isMockMode || !db) {
    const existing = readMockList<Assistant>(MOCK_STORAGE_KEYS.ASSISTANTS, []);
    const customOnly = existing.filter((a) => !a.is_public_template);
    writeMockList(MOCK_STORAGE_KEYS.ASSISTANTS, [
      ...DEFAULT_PUBLIC_ASSISTANTS.map((tpl) => ({ ...tpl, user_id: cleanAdminUid })),
      ...customOnly,
    ]);
    return;
  }

  try {
    const existingSnap = await getDocs(
      query(collection(db, 'assistants'), where('is_public_template', '==', true), limit(50)),
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    for (const tpl of DEFAULT_PUBLIC_ASSISTANTS) {
      const id = sanitizeId(tpl.id);
      const ref = doc(db, 'assistants', id);
      if (existingIds.has(id)) {
        batch.update(ref, {
          name: tpl.name,
          role_title: tpl.role_title,
          system_prompt: tpl.system_prompt,
          welcome_message: tpl.welcome_message,
          is_public_template: true,
          updated_at: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          id,
          user_id: cleanAdminUid,
          name: tpl.name,
          role_title: tpl.role_title,
          system_prompt: tpl.system_prompt,
          welcome_message: tpl.welcome_message,
          is_public_template: true,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'assistants');
  }
}

export interface AssistantInput {
  id?: string;
  name: string;
  role_title: string;
  system_prompt: string;
  welcome_message: string;
  is_public_template: boolean;
}

export async function saveAssistant(
  input: AssistantInput,
  actorUid: string,
  isEdit: boolean,
  isAdmin: boolean,
): Promise<Assistant> {
  const cleanUid = sanitizeId(actorUid);
  const id = sanitizeId(input.id || generateRecordId(input.is_public_template ? 'tpl' : 'asst'));
  const normalized = {
    name: truncateStr(input.name, SCHEMA_LIMITS.ASSISTANT_NAME_MAX) || 'AI Assistant',
    role_title: truncateStr(input.role_title, SCHEMA_LIMITS.ASSISTANT_ROLE_MAX) || 'Specialist',
    system_prompt:
      truncateStr(input.system_prompt, SCHEMA_LIMITS.SYSTEM_PROMPT_MAX) ||
      'Be helpful, accurate, and concise.',
    welcome_message:
      truncateStr(input.welcome_message, SCHEMA_LIMITS.WELCOME_MESSAGE_MAX) ||
      'How can I help you today?',
  };
  const isPublic = isAdmin ? Boolean(input.is_public_template) : false;

  if (isMockMode || !db) {
    const existing = readMockList<Assistant>(MOCK_STORAGE_KEYS.ASSISTANTS, DEFAULT_PUBLIC_ASSISTANTS);
    const now = new Date();
    const prev = existing.find((a) => a.id === id);
    const record: Assistant = {
      id,
      user_id: prev?.user_id ?? cleanUid,
      ...normalized,
      is_public_template: isPublic,
      created_at: prev ? parseTimestamp(prev.created_at) : now,
      updated_at: now,
    };
    const next = existing.some((a) => a.id === id)
      ? existing.map((a) => (a.id === id ? record : a))
      : [record, ...existing];
    writeMockList(MOCK_STORAGE_KEYS.ASSISTANTS, next);
    return record;
  }

  const path = `assistants/${id}`;
  try {
    const ref = doc(db, 'assistants', id);
    if (isEdit) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const updatePayload: Record<string, unknown> = {
          ...normalized,
          updated_at: serverTimestamp(),
        };
        if (isAdmin) {
          updatePayload.is_public_template = isPublic;
        }
        await updateDoc(ref, updatePayload);
        return {
          id,
          user_id: String(snap.data().user_id ?? cleanUid),
          ...normalized,
          is_public_template: isAdmin ? isPublic : Boolean(snap.data().is_public_template),
          created_at: parseTimestamp(snap.data().created_at),
          updated_at: new Date(),
        };
      }
    }

    await setDoc(ref, {
      id,
      user_id: cleanUid,
      ...normalized,
      is_public_template: isPublic,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return {
      id,
      user_id: cleanUid,
      ...normalized,
      is_public_template: isPublic,
      created_at: new Date(),
      updated_at: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function ensureAssistantExistsForChat(
  assistant: Assistant,
  actorUid: string,
  isAdmin: boolean,
): Promise<Assistant> {
  if (isMockMode || !db) return assistant;
  const cleanId = sanitizeId(assistant.id);
  const cleanUid = sanitizeId(actorUid);

  try {
    // Unseeded built-in system templates only exist in memory until an admin publishes them.
    if (assistant.user_id === 'growbizai-system' && !isAdmin) {
      const targetId = sanitizeId(`asst-${cleanUid.slice(0, 10)}-${cleanId}`);
      const ownSnap = await getDocs(
        query(collection(db, 'assistants'), where('user_id', '==', cleanUid), limit(50)),
      );
      const existingClone = ownSnap.docs.find((d) => d.id === targetId);
      if (existingClone) {
        return parseAssistantDoc(existingClone.id, existingClone.data());
      }
      return await saveAssistant(
        {
          id: targetId,
          name: assistant.name,
          role_title: assistant.role_title,
          system_prompt: assistant.system_prompt,
          welcome_message: assistant.welcome_message,
          is_public_template: false,
        },
        cleanUid,
        false,
        false,
      );
    }

    const snap = await getDoc(doc(db, 'assistants', cleanId));
    if (snap.exists()) {
      return parseAssistantDoc(snap.id, snap.data());
    }

    const targetId = isAdmin
      ? cleanId
      : sanitizeId(`asst-${cleanUid.slice(0, 10)}-${cleanId}`);
    return await saveAssistant(
      {
        id: targetId,
        name: assistant.name,
        role_title: assistant.role_title,
        system_prompt: assistant.system_prompt,
        welcome_message: assistant.welcome_message,
        is_public_template: isAdmin ? assistant.is_public_template : false,
      },
      cleanUid,
      false,
      isAdmin,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `assistants/${cleanId}`);
  }
}

export async function deleteAssistant(assistantId: string): Promise<void> {
  const id = sanitizeId(assistantId);
  if (isMockMode || !db) {
    const existing = readMockList<Assistant>(MOCK_STORAGE_KEYS.ASSISTANTS, DEFAULT_PUBLIC_ASSISTANTS);
    writeMockList(
      MOCK_STORAGE_KEYS.ASSISTANTS,
      existing.filter((a) => a.id !== id),
    );
    return;
  }

  const path = `assistants/${id}`;
  try {
    await deleteDoc(doc(db, 'assistants', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Assistant Knowledge Base
// -----------------------------------------------------------------------------
function parseKnowledgeDoc(id: string, data: Record<string, unknown>): AssistantKnowledge {
  return {
    id: String(data.id ?? id),
    assistant_id: String(data.assistant_id ?? ''),
    user_id: String(data.user_id ?? ''),
    is_public: Boolean(data.is_public),
    title: String(data.title ?? ''),
    content_text: String(data.content_text ?? ''),
    created_at: parseTimestamp(data.created_at),
  };
}

export async function fetchAssistantKnowledge(
  assistantId: string,
  userId: string,
  isAdmin: boolean,
): Promise<AssistantKnowledge[]> {
  const cleanAssistantId = sanitizeId(assistantId);
  const cleanUid = sanitizeId(userId);

  if (isMockMode || !db) {
    const all = readMockList<AssistantKnowledge>(MOCK_STORAGE_KEYS.KNOWLEDGE, []);
    return all
      .filter(
        (k) =>
          k.assistant_id === cleanAssistantId &&
          (isAdmin || k.is_public || k.user_id === cleanUid),
      )
      .map((k) => ({ ...k, created_at: parseTimestamp(k.created_at) }))
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
  }

  const path = 'assistantKnowledge';
  try {
    if (isAdmin) {
      const snap = await getDocs(
        query(collection(db, path), where('assistant_id', '==', cleanAssistantId), limit(100)),
      );
      return snap.docs
        .map((d) => parseKnowledgeDoc(d.id, d.data()))
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    }

    const [pubSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('is_public', '==', true), limit(100))),
      getDocs(query(collection(db, path), where('user_id', '==', cleanUid), limit(100))),
    ]);

    const byId = new Map<string, AssistantKnowledge>();
    for (const d of [...pubSnap.docs, ...ownSnap.docs]) {
      const item = parseKnowledgeDoc(d.id, d.data());
      if (item.assistant_id === cleanAssistantId) {
        byId.set(item.id, item);
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => b.created_at.getTime() - a.created_at.getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAssistantKnowledge(params: {
  assistant_id: string;
  user_id: string;
  is_public: boolean;
  title: string;
  content_text: string;
}): Promise<AssistantKnowledge> {
  const id = generateRecordId('know');
  const now = new Date();
  const payload = {
    id,
    assistant_id: sanitizeId(params.assistant_id),
    user_id: sanitizeId(params.user_id),
    is_public: Boolean(params.is_public),
    title: truncateStr(params.title, SCHEMA_LIMITS.KNOWLEDGE_TITLE_MAX) || 'Knowledge Note',
    content_text: truncateStr(params.content_text, SCHEMA_LIMITS.KNOWLEDGE_CONTENT_MAX),
  };

  if (isMockMode || !db) {
    const existing = readMockList<AssistantKnowledge>(MOCK_STORAGE_KEYS.KNOWLEDGE, []);
    const record: AssistantKnowledge = { ...payload, created_at: now };
    writeMockList(MOCK_STORAGE_KEYS.KNOWLEDGE, [record, ...existing]);
    return record;
  }

  const path = `assistantKnowledge/${id}`;
  try {
    await setDoc(doc(db, 'assistantKnowledge', id), {
      ...payload,
      created_at: serverTimestamp(),
    });
    return { ...payload, created_at: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAssistantKnowledge(knowledgeId: string): Promise<void> {
  const id = sanitizeId(knowledgeId);
  if (isMockMode || !db) {
    const existing = readMockList<AssistantKnowledge>(MOCK_STORAGE_KEYS.KNOWLEDGE, []);
    writeMockList(
      MOCK_STORAGE_KEYS.KNOWLEDGE,
      existing.filter((k) => k.id !== id),
    );
    return;
  }

  const path = `assistantKnowledge/${id}`;
  try {
    await deleteDoc(doc(db, 'assistantKnowledge', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Assistant Chats & Messages
// -----------------------------------------------------------------------------
export async function fetchUserAssistantChats(userId: string): Promise<AssistantChat[]> {
  const cleanUid = sanitizeId(userId);
  if (isMockMode || !db) {
    const all = readMockList<AssistantChat>(MOCK_STORAGE_KEYS.CHATS, []);
    return all
      .filter((c) => c.user_id === cleanUid)
      .map((c) => ({ ...c, updated_at: parseTimestamp(c.updated_at) }))
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());
  }

  const path = 'assistantChats';
  try {
    const q = query(collection(db, path), where('user_id', '==', cleanUid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          user_id: String(data.user_id ?? cleanUid),
          assistant_id: String(data.assistant_id ?? ''),
          assistant_name: String(data.assistant_name ?? 'AI Assistant'),
          title: String(data.title ?? 'New Conversation'),
          updated_at: parseTimestamp(data.updated_at),
        };
      })
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAssistantChat(params: {
  user_id: string;
  assistant_id: string;
  assistant_name: string;
  title: string;
}): Promise<AssistantChat> {
  const id = generateRecordId('chat');
  const now = new Date();
  const payload = {
    id,
    user_id: sanitizeId(params.user_id),
    assistant_id: sanitizeId(params.assistant_id),
    assistant_name:
      truncateStr(params.assistant_name, SCHEMA_LIMITS.ASSISTANT_NAME_MAX) || 'AI Assistant',
    title: truncateStr(params.title, SCHEMA_LIMITS.CHAT_TITLE_MAX) || 'New Chat',
  };

  if (isMockMode || !db) {
    const existing = readMockList<AssistantChat>(MOCK_STORAGE_KEYS.CHATS, []);
    const record: AssistantChat = { ...payload, updated_at: now };
    writeMockList(MOCK_STORAGE_KEYS.CHATS, [record, ...existing]);
    return record;
  }

  const path = `assistantChats/${id}`;
  try {
    await setDoc(doc(db, 'assistantChats', id), {
      ...payload,
      updated_at: serverTimestamp(),
    });
    return { ...payload, updated_at: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssistantChatMeta(
  chatId: string,
  updates: { title?: string; assistant_name?: string },
): Promise<void> {
  const id = sanitizeId(chatId);
  if (isMockMode || !db) {
    const existing = readMockList<AssistantChat>(MOCK_STORAGE_KEYS.CHATS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.CHATS,
      existing.map((c) =>
        c.id === id
          ? {
              ...c,
              ...(updates.title
                ? { title: truncateStr(updates.title, SCHEMA_LIMITS.CHAT_TITLE_MAX) }
                : {}),
              ...(updates.assistant_name
                ? {
                    assistant_name: truncateStr(
                      updates.assistant_name,
                      SCHEMA_LIMITS.ASSISTANT_NAME_MAX,
                    ),
                  }
                : {}),
              updated_at: new Date(),
            }
          : c,
      ),
    );
    return;
  }

  const path = `assistantChats/${id}`;
  try {
    const payload: Record<string, unknown> = {
      updated_at: serverTimestamp(),
    };
    if (updates.title) {
      payload.title = truncateStr(updates.title, SCHEMA_LIMITS.CHAT_TITLE_MAX);
    }
    if (updates.assistant_name) {
      payload.assistant_name = truncateStr(
        updates.assistant_name,
        SCHEMA_LIMITS.ASSISTANT_NAME_MAX,
      );
    }
    await updateDoc(doc(db, 'assistantChats', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAssistantChat(chatId: string, userId: string): Promise<void> {
  const id = sanitizeId(chatId);
  const cleanUid = sanitizeId(userId);
  if (isMockMode || !db) {
    const chats = readMockList<AssistantChat>(MOCK_STORAGE_KEYS.CHATS, []);
    const messages = readMockList<AssistantMessage>(MOCK_STORAGE_KEYS.MESSAGES, []);
    writeMockList(
      MOCK_STORAGE_KEYS.CHATS,
      chats.filter((c) => c.id !== id),
    );
    writeMockList(
      MOCK_STORAGE_KEYS.MESSAGES,
      messages.filter((m) => m.chat_id !== id),
    );
    return;
  }

  const path = `assistantChats/${id}`;
  try {
    const msgSnap = await getDocs(
      query(
        collection(db, 'assistantMessages'),
        where('user_id', '==', cleanUid),
        where('chat_id', '==', id),
        limit(200),
      ),
    );
    const batch = writeBatch(db);
    for (const d of msgSnap.docs) {
      batch.delete(d.ref);
    }
    batch.delete(doc(db, 'assistantChats', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchChatMessages(
  chatId: string,
  userId: string,
): Promise<AssistantMessage[]> {
  const cleanChatId = sanitizeId(chatId);
  const cleanUid = sanitizeId(userId);

  if (isMockMode || !db) {
    const all = readMockList<AssistantMessage>(MOCK_STORAGE_KEYS.MESSAGES, []);
    return all
      .filter((m) => m.chat_id === cleanChatId && m.user_id === cleanUid)
      .map((m) => ({ ...m, created_at: parseTimestamp(m.created_at) }))
      .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
  }

  const path = 'assistantMessages';
  try {
    const q = query(
      collection(db, path),
      where('user_id', '==', cleanUid),
      where('chat_id', '==', cleanChatId),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          chat_id: String(data.chat_id ?? cleanChatId),
          user_id: String(data.user_id ?? cleanUid),
          sender: (data.sender === 'ai' ? 'ai' : 'user') as AssistantSender,
          text: String(data.text ?? ''),
          created_at: parseTimestamp(data.created_at),
        };
      })
      .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatMessage(params: {
  chat_id: string;
  user_id: string;
  sender: AssistantSender;
  text: string;
}): Promise<AssistantMessage> {
  const id = generateRecordId('msg');
  const now = new Date();
  const payload = {
    id,
    chat_id: sanitizeId(params.chat_id),
    user_id: sanitizeId(params.user_id),
    sender: (params.sender === 'ai' ? 'ai' : 'user') as AssistantSender,
    text: truncateStr(params.text, SCHEMA_LIMITS.AI_MESSAGE_TEXT_MAX) || '...',
  };

  if (isMockMode || !db) {
    const existing = readMockList<AssistantMessage>(MOCK_STORAGE_KEYS.MESSAGES, []);
    const record: AssistantMessage = { ...payload, created_at: now };
    writeMockList(MOCK_STORAGE_KEYS.MESSAGES, [...existing, record]);
    return record;
  }

  const path = `assistantMessages/${id}`;
  try {
    await setDoc(doc(db, 'assistantMessages', id), {
      ...payload,
      created_at: serverTimestamp(),
    });
    return { ...payload, created_at: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// User AI Quota & Access Control
// -----------------------------------------------------------------------------
function parseUserAIQuotaDoc(id: string, data: Record<string, unknown>): UserAIQuota {
  const rawTier = data.plan_tier;
  const plan_tier: AIPlanTier =
    rawTier === 'Pro' || rawTier === 'AgencyClient' ? rawTier : 'Free';
  return {
    id: String(data.id ?? id),
    user_id: String(data.user_id ?? id),
    user_email: String(data.user_email ?? ''),
    user_name: String(data.user_name ?? 'Client'),
    plan_tier,
    monthly_limit: Math.max(0, Number(data.monthly_limit ?? AI_TIER_DEFAULTS[plan_tier])),
    messages_used: Math.max(0, Number(data.messages_used ?? 0)),
    is_enabled: data.is_enabled !== false,
    updated_at: parseTimestamp(data.updated_at),
  };
}

export async function getOrCreateUserAIQuota(profile: UserProfile): Promise<UserAIQuota> {
  const cleanUid = sanitizeId(profile.uid);
  const safeEmail = truncateStr(profile.email, SCHEMA_LIMITS.EMAIL_MAX);
  const safeName = truncateStr(profile.displayName || 'Client', SCHEMA_LIMITS.NAME_MAX);

  if (isMockMode || !db) {
    const existing = readMockList<UserAIQuota>(MOCK_STORAGE_KEYS.QUOTAS, []);
    const found = existing.find((q) => q.user_id === cleanUid);
    if (found) {
      return { ...found, updated_at: parseTimestamp(found.updated_at) };
    }
    const created: UserAIQuota = {
      id: cleanUid,
      user_id: cleanUid,
      user_email: safeEmail,
      user_name: safeName,
      plan_tier: 'Free',
      monthly_limit: AI_TIER_DEFAULTS.Free,
      messages_used: 0,
      is_enabled: true,
      updated_at: new Date(),
    };
    writeMockList(MOCK_STORAGE_KEYS.QUOTAS, [created, ...existing]);
    return created;
  }

  const path = `userAIQuota/${cleanUid}`;
  try {
    const ref = doc(db, 'userAIQuota', cleanUid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return parseUserAIQuotaDoc(snap.id, snap.data());
    }

    const payload = {
      id: cleanUid,
      user_id: cleanUid,
      user_email: safeEmail,
      user_name: safeName,
      plan_tier: 'Free' as AIPlanTier,
      monthly_limit: AI_TIER_DEFAULTS.Free,
      messages_used: 0,
      is_enabled: true,
    };

    await setDoc(ref, {
      ...payload,
      updated_at: serverTimestamp(),
    });

    return {
      ...payload,
      updated_at: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function incrementUserAIQuotaUsage(
  userId: string,
  userEmail: string,
  userName: string,
): Promise<UserAIQuota> {
  const cleanUid = sanitizeId(userId);
  const safeEmail = truncateStr(userEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const safeName = truncateStr(userName || 'Client', SCHEMA_LIMITS.NAME_MAX);

  if (isMockMode || !db) {
    const existing = readMockList<UserAIQuota>(MOCK_STORAGE_KEYS.QUOTAS, []);
    let target = existing.find((q) => q.user_id === cleanUid);
    if (!target) {
      target = {
        id: cleanUid,
        user_id: cleanUid,
        user_email: safeEmail,
        user_name: safeName,
        plan_tier: 'Free',
        monthly_limit: AI_TIER_DEFAULTS.Free,
        messages_used: 0,
        is_enabled: true,
        updated_at: new Date(),
      };
    }
    const updated: UserAIQuota = {
      ...target,
      user_email: safeEmail,
      user_name: safeName,
      messages_used: target.messages_used + 1,
      updated_at: new Date(),
    };
    const next = existing.some((q) => q.user_id === cleanUid)
      ? existing.map((q) => (q.user_id === cleanUid ? updated : q))
      : [updated, ...existing];
    writeMockList(MOCK_STORAGE_KEYS.QUOTAS, next);
    return updated;
  }

  const path = `userAIQuota/${cleanUid}`;
  try {
    const ref = doc(db, 'userAIQuota', cleanUid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('AI quota record not initialized.');
    }
    const current = parseUserAIQuotaDoc(snap.id, snap.data());
    const nextUsed = current.messages_used + 1;

    await updateDoc(ref, {
      messages_used: nextUsed,
      updated_at: serverTimestamp(),
    });

    return {
      ...current,
      messages_used: nextUsed,
      updated_at: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUserAIQuotas(): Promise<UserAIQuota[]> {
  if (isMockMode || !db) {
    const stored = readMockList<UserAIQuota>(MOCK_STORAGE_KEYS.QUOTAS, []);
    return stored.map((q) => ({ ...q, updated_at: parseTimestamp(q.updated_at) }));
  }

  const path = 'userAIQuota';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => parseUserAIQuotaDoc(d.id, d.data()))
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTotalAssistantMessagesCountForAdmin(): Promise<number> {
  if (isMockMode || !db) {
    const msgs = readMockList<AssistantMessage>(MOCK_STORAGE_KEYS.MESSAGES, []);
    return msgs.length;
  }

  const path = 'assistantMessages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpsertUserAIQuota(params: {
  user_id: string;
  user_email: string;
  user_name: string;
  plan_tier: AIPlanTier;
  monthly_limit: number;
  messages_used: number;
  is_enabled: boolean;
}): Promise<UserAIQuota> {
  const cleanUid = sanitizeId(params.user_id);
  const payload = {
    id: cleanUid,
    user_id: cleanUid,
    user_email: truncateStr(params.user_email, SCHEMA_LIMITS.EMAIL_MAX),
    user_name: truncateStr(params.user_name || 'Client', SCHEMA_LIMITS.NAME_MAX),
    plan_tier: params.plan_tier,
    monthly_limit: Math.min(1000000, Math.max(0, Math.round(Number(params.monthly_limit) || 0))),
    messages_used: Math.min(1000000, Math.max(0, Math.round(Number(params.messages_used) || 0))),
    is_enabled: Boolean(params.is_enabled),
  };

  if (isMockMode || !db) {
    const existing = readMockList<UserAIQuota>(MOCK_STORAGE_KEYS.QUOTAS, []);
    const record: UserAIQuota = { ...payload, updated_at: new Date() };
    const next = existing.some((q) => q.user_id === cleanUid)
      ? existing.map((q) => (q.user_id === cleanUid ? record : q))
      : [record, ...existing];
    writeMockList(MOCK_STORAGE_KEYS.QUOTAS, next);
    return record;
  }

  const path = `userAIQuota/${cleanUid}`;
  try {
    await setDoc(doc(db, 'userAIQuota', cleanUid), {
      ...payload,
      updated_at: serverTimestamp(),
    });
    return {
      ...payload,
      updated_at: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// AirTM Payment Requests & Admin Verification Queue
// -----------------------------------------------------------------------------
export interface CreateAirtmPaymentInput {
  userId?: string;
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
  paymentMethod?: 'AIRTM' | 'BKASH' | 'NAGAD';
  recipientAccount?: string;
  senderAccount?: string;
  clientAirtmEmail?: string;
  transactionId: string;
}

function parseAirtmPaymentDoc(id: string, data: Record<string, unknown>): AirtmPaymentRequest {
  const rawStatus = data.status;
  const status: AirtmPaymentStatus =
    rawStatus === 'VERIFIED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING_VERIFICATION';
  const paymentMethod: 'AIRTM' | 'BKASH' | 'NAGAD' =
    data.paymentMethod === 'BKASH' || data.paymentMethod === 'NAGAD'
      ? data.paymentMethod
      : 'AIRTM';
  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? 'guest'),
    ...(typeof data.subscriptionId === 'string' && data.subscriptionId
      ? { subscriptionId: data.subscriptionId }
      : {}),
    userEmail: String(data.userEmail ?? ''),
    userName: String(data.userName ?? 'Client'),
    ...(typeof data.companyName === 'string' && data.companyName
      ? { companyName: data.companyName }
      : {}),
    ...(typeof data.websiteUrl === 'string' && data.websiteUrl
      ? { websiteUrl: data.websiteUrl }
      : {}),
    productId: String(data.productId ?? ''),
    productName: String(data.productName ?? ''),
    planId: String(data.planId ?? ''),
    planName: String(data.planName ?? ''),
    billingCycle: (data.billingCycle === 'LIFETIME'
      ? 'LIFETIME'
      : data.billingCycle === 'YEARLY'
        ? 'YEARLY'
        : 'MONTHLY') as BillingCycle,
    amountUsd: Math.max(0, Number(data.amountUsd ?? 0)),
    paymentMethod,
    recipientAccount: String(
      data.recipientAccount ??
        (paymentMethod === 'BKASH' || paymentMethod === 'NAGAD'
          ? BKASH_NAGAD_NUMBER
          : data.airtmRecipientEmail ?? AIRTM_RECIPIENT_EMAIL),
    ),
    senderAccount: String(data.senderAccount ?? data.clientAirtmEmail ?? ''),
    ...(typeof data.airtmRecipientEmail === 'string'
      ? { airtmRecipientEmail: data.airtmRecipientEmail }
      : {}),
    ...(typeof data.clientAirtmEmail === 'string'
      ? { clientAirtmEmail: data.clientAirtmEmail }
      : {}),
    transactionId: String(data.transactionId ?? ''),
    status,
    ...(typeof data.adminNotes === 'string' && data.adminNotes
      ? { adminNotes: data.adminNotes }
      : {}),
    createdAt: parseTimestamp(data.createdAt),
    updatedAt: parseTimestamp(data.updatedAt),
  };
}

export async function createAirtmPaymentRequest(
  input: CreateAirtmPaymentInput,
): Promise<AirtmPaymentRequest> {
  const id = generateRecordId('airtm');
  const now = new Date();
  const method: 'AIRTM' | 'BKASH' | 'NAGAD' =
    input.paymentMethod === 'BKASH' || input.paymentMethod === 'NAGAD'
      ? input.paymentMethod
      : 'AIRTM';
  const cleanUserId =
    input.userId && input.userId !== 'guest' ? sanitizeId(input.userId) : 'guest';
  const cleanSubId = input.subscriptionId ? sanitizeId(input.subscriptionId) : '';
  const cleanCompany = truncateStr(input.companyName, SCHEMA_LIMITS.COMPANY_MAX);
  const cleanWebsiteUrl = sanitizeWebsiteUrl(input.websiteUrl);
  const cleanClientAirtm = truncateStr(input.clientAirtmEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const cleanSenderAccount = truncateStr(
    input.senderAccount || cleanClientAirtm,
    SCHEMA_LIMITS.EMAIL_MAX,
  );
  const cleanUserEmail =
    truncateStr(input.userEmail, SCHEMA_LIMITS.EMAIL_MAX) || cleanClientAirtm;
  const cleanUserName =
    truncateStr(input.userName, SCHEMA_LIMITS.NAME_MAX) ||
    truncateStr(cleanUserEmail.split('@')[0], SCHEMA_LIMITS.NAME_MAX) ||
    'Client';
  const recipientAccount =
    method === 'BKASH' || method === 'NAGAD' ? BKASH_NAGAD_NUMBER : AIRTM_RECIPIENT_EMAIL;

  const payload = {
    id,
    userId: cleanUserId,
    ...(cleanSubId ? { subscriptionId: cleanSubId } : {}),
    userEmail: cleanUserEmail,
    userName: cleanUserName,
    ...(cleanCompany ? { companyName: cleanCompany } : {}),
    ...(cleanWebsiteUrl ? { websiteUrl: cleanWebsiteUrl } : {}),
    productId: sanitizeId(input.productId),
    productName: truncateStr(input.productName, SCHEMA_LIMITS.NAME_MAX) || 'GrowBizAI Plan',
    planId: sanitizeId(input.planId),
    planName: truncateStr(input.planName, SCHEMA_LIMITS.PLAN_NAME_MAX) || 'Subscription',
    billingCycle: (input.billingCycle === 'LIFETIME'
      ? 'LIFETIME'
      : input.billingCycle === 'YEARLY'
        ? 'YEARLY'
        : 'MONTHLY') as BillingCycle,
    amountUsd: Math.min(1000000, Math.max(0, Number(input.amountUsd) || 0)),
    paymentMethod: method,
    recipientAccount,
    senderAccount: cleanSenderAccount,
    ...(method === 'AIRTM'
      ? {
          airtmRecipientEmail: AIRTM_RECIPIENT_EMAIL,
          clientAirtmEmail: cleanClientAirtm || cleanUserEmail,
        }
      : {}),
    transactionId: truncateStr(input.transactionId, SCHEMA_LIMITS.AIRTM_TX_MAX),
    status: 'PENDING_VERIFICATION' as AirtmPaymentStatus,
  };

  if (isMockMode || !db) {
    const existing = readMockList<AirtmPaymentRequest>(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, []);
    const record: AirtmPaymentRequest = {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    writeMockList(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, [record, ...existing]);
    void triggerOutboundWebhookEvent('saas.purchase.submitted', {
      paymentId: record.id,
      subscriptionId: record.subscriptionId,
      productId: record.productId,
      productName: record.productName,
      planId: record.planId,
      planName: record.planName,
      billingCycle: record.billingCycle,
      amountUsd: record.amountUsd,
      paymentMethod: record.paymentMethod,
      transactionId: record.transactionId,
      userEmail: record.userEmail,
      userName: record.userName,
      companyName: record.companyName,
      ...(record.websiteUrl ? { websiteUrl: record.websiteUrl } : {}),
      status: record.status,
    });
    return record;
  }

  const path = `airtmPayments/${id}`;
  try {
    await setDoc(doc(db, 'airtmPayments', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void triggerOutboundWebhookEvent('saas.purchase.submitted', {
      paymentId: payload.id,
      subscriptionId: payload.subscriptionId,
      productId: payload.productId,
      productName: payload.productName,
      planId: payload.planId,
      planName: payload.planName,
      billingCycle: payload.billingCycle,
      amountUsd: payload.amountUsd,
      paymentMethod: payload.paymentMethod,
      transactionId: payload.transactionId,
      userEmail: payload.userEmail,
      userName: payload.userName,
      companyName: payload.companyName,
      ...(payload.websiteUrl ? { websiteUrl: payload.websiteUrl } : {}),
      status: payload.status,
    });
    return {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllAirtmPayments(): Promise<AirtmPaymentRequest[]> {
  if (isMockMode || !db) {
    const stored = readMockList<AirtmPaymentRequest>(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, []);
    return stored
      .map((p) => ({
        ...p,
        createdAt: parseTimestamp(p.createdAt),
        updatedAt: parseTimestamp(p.updatedAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'airtmPayments';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseAirtmPaymentDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserAirtmPayments(userId: string): Promise<AirtmPaymentRequest[]> {
  const cleanUid = sanitizeId(userId);
  if (!cleanUid || cleanUid === 'guest') return [];

  if (isMockMode || !db) {
    const stored = readMockList<AirtmPaymentRequest>(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, []);
    return stored
      .filter((p) => p.userId === cleanUid)
      .map((p) => ({
        ...p,
        createdAt: parseTimestamp(p.createdAt),
        updatedAt: parseTimestamp(p.updatedAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'airtmPayments';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', cleanUid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => parseAirtmPaymentDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminVerifyOrRejectAirtmPayment(
  paymentId: string,
  decision: 'VERIFIED' | 'REJECTED',
  options?: {
    subscriptionId?: string;
    billingCycle?: BillingCycle;
    adminNotes?: string;
  },
): Promise<void> {
  const id = sanitizeId(paymentId);
  const safeNotes = truncateStr(options?.adminNotes, SCHEMA_LIMITS.ADMIN_NOTES_MAX);

  if (isMockMode || !db) {
    const stored = readMockList<AirtmPaymentRequest>(MOCK_STORAGE_KEYS.AIRTM_PAYMENTS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.AIRTM_PAYMENTS,
      stored.map((p) =>
        p.id === id
          ? {
              ...p,
              status: decision,
              ...(safeNotes ? { adminNotes: safeNotes } : {}),
              updatedAt: new Date(),
            }
          : p,
      ),
    );
  } else {
    const path = `airtmPayments/${id}`;
    try {
      const payload: Record<string, unknown> = {
        status: decision,
        updatedAt: serverTimestamp(),
      };
      if (safeNotes) {
        payload.adminNotes = safeNotes;
      }
      await updateDoc(doc(db, 'airtmPayments', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  if (decision === 'VERIFIED' && options?.subscriptionId) {
    const days =
      options.billingCycle === 'LIFETIME' ? 36500 : options.billingCycle === 'YEARLY' ? 365 : 30;
    const validUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await adminUpdateSubscription(options.subscriptionId, {
      status: 'ACTIVE',
      validUntil,
    });
  }

  if (decision === 'VERIFIED') {
    void triggerOutboundWebhookEvent('saas.purchase.verified', {
      paymentId: id,
      subscriptionId: options?.subscriptionId ?? '',
      billingCycle: options?.billingCycle ?? 'MONTHLY',
      status: 'VERIFIED',
      ...(safeNotes ? { adminNotes: safeNotes } : {}),
    });
  }
}

// -----------------------------------------------------------------------------
// Saved ROI Reports
// -----------------------------------------------------------------------------
export interface SaveRoiReportInput {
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
}

function normalizeRoiPlanId(raw: unknown): RoiPlanId {
  if (raw === 'growth-suite' || raw === 'agency-sprint') return raw;
  return 'saas-starter';
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function parseRoiReportDoc(id: string, data: Record<string, unknown>): RoiReportRecord {
  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    title: String(data.title ?? 'Saved ROI Scenario'),
    presetId: String(data.presetId ?? 'custom'),
    presetLabel: String(data.presetLabel ?? 'AI Automation Workflow'),
    planId: normalizeRoiPlanId(data.planId),
    planLabel: String(data.planLabel ?? 'SaaS Platform ($49/mo)'),
    planMonthlyCost: clampNum(data.planMonthlyCost, 0, 100000, 49),
    teamSize: clampNum(data.teamSize, 1, 50, 4),
    weeklyHoursPerPerson: clampNum(data.weeklyHoursPerPerson, 2, 40, 14),
    hourlyRate: clampNum(data.hourlyRate, 10, 120, 28),
    automationPct: clampNum(data.automationPct, 50, 90, 80),
    manualMonthlyHours: clampNum(data.manualMonthlyHours, 0, 500000, 0),
    manualMonthlyCost: clampNum(data.manualMonthlyCost, 0, 50000000, 0),
    hoursSavedMonthly: clampNum(data.hoursSavedMonthly, 0, 500000, 0),
    grossMonthlySavings: clampNum(data.grossMonthlySavings, 0, 50000000, 0),
    netMonthlySavings: clampNum(data.netMonthlySavings, -1000000, 50000000, 0),
    annualNetSavings: clampNum(data.annualNetSavings, -12000000, 600000000, 0),
    paybackDays: clampNum(data.paybackDays, 0, 3650, 0),
    roiPercent: clampNum(data.roiPercent, -100, 100000, 0),
    ...(typeof data.notes === 'string' && data.notes ? { notes: data.notes } : {}),
    createdAt: parseTimestamp(data.createdAt),
    updatedAt: parseTimestamp(data.updatedAt),
  };
}

export async function saveRoiReport(input: SaveRoiReportInput): Promise<RoiReportRecord> {
  const id = generateRecordId('roi');
  const now = new Date();
  const cleanUserId = sanitizeId(input.userId);
  const cleanEmail = truncateStr(input.userEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const cleanTitle =
    truncateStr(input.title, SCHEMA_LIMITS.ROI_TITLE_MAX) ||
    `${truncateStr(input.presetLabel, 60) || 'AI Workflow'} ROI Scenario`;
  const cleanNotes = truncateStr(input.notes, SCHEMA_LIMITS.ROI_NOTES_MAX);

  const payload = {
    id,
    userId: cleanUserId,
    userEmail: cleanEmail,
    title: cleanTitle.length >= 2 ? cleanTitle : 'ROI Scenario',
    presetId: truncateStr(input.presetId, 60) || 'custom',
    presetLabel: truncateStr(input.presetLabel, 100) || 'AI Automation Workflow',
    planId: normalizeRoiPlanId(input.planId),
    planLabel: truncateStr(input.planLabel, 100) || 'SaaS Platform ($49/mo)',
    planMonthlyCost: clampNum(input.planMonthlyCost, 0, 100000, 49),
    teamSize: clampNum(input.teamSize, 1, 50, 4),
    weeklyHoursPerPerson: clampNum(input.weeklyHoursPerPerson, 2, 40, 14),
    hourlyRate: clampNum(input.hourlyRate, 10, 120, 28),
    automationPct: clampNum(input.automationPct, 50, 90, 80),
    manualMonthlyHours: clampNum(input.manualMonthlyHours, 0, 500000, 0),
    manualMonthlyCost: clampNum(input.manualMonthlyCost, 0, 50000000, 0),
    hoursSavedMonthly: clampNum(input.hoursSavedMonthly, 0, 500000, 0),
    grossMonthlySavings: clampNum(input.grossMonthlySavings, 0, 50000000, 0),
    netMonthlySavings: clampNum(input.netMonthlySavings, -1000000, 50000000, 0),
    annualNetSavings: clampNum(input.annualNetSavings, -12000000, 600000000, 0),
    paybackDays: clampNum(input.paybackDays, 0, 3650, 0),
    roiPercent: clampNum(input.roiPercent, -100, 100000, 0),
    ...(cleanNotes ? { notes: cleanNotes } : {}),
  };

  if (isMockMode || !db) {
    const existing = readMockList<RoiReportRecord>(MOCK_STORAGE_KEYS.ROI_REPORTS, []);
    const record: RoiReportRecord = {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    writeMockList(MOCK_STORAGE_KEYS.ROI_REPORTS, [record, ...existing]);
    return record;
  }

  const path = `roiReports/${id}`;
  try {
    await setDoc(doc(db, 'roiReports', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserRoiReports(userId: string): Promise<RoiReportRecord[]> {
  const cleanUid = sanitizeId(userId);
  if (!cleanUid || cleanUid === 'guest') return [];

  if (isMockMode || !db) {
    const existing = readMockList<RoiReportRecord>(MOCK_STORAGE_KEYS.ROI_REPORTS, []);
    return existing
      .filter((r) => r.userId === cleanUid)
      .map((r) => ({
        ...r,
        createdAt: parseTimestamp(r.createdAt),
        updatedAt: parseTimestamp(r.updatedAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'roiReports';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', cleanUid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => parseRoiReportDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateRoiReport(
  reportId: string,
  updates: { title?: string; notes?: string },
): Promise<void> {
  const id = sanitizeId(reportId);
  const cleanTitle =
    updates.title !== undefined ? truncateStr(updates.title, SCHEMA_LIMITS.ROI_TITLE_MAX) : undefined;
  const cleanNotes =
    updates.notes !== undefined ? truncateStr(updates.notes, SCHEMA_LIMITS.ROI_NOTES_MAX) : undefined;

  if (isMockMode || !db) {
    const existing = readMockList<RoiReportRecord>(MOCK_STORAGE_KEYS.ROI_REPORTS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.ROI_REPORTS,
      existing.map((r) =>
        r.id === id
          ? {
              ...r,
              ...(cleanTitle && cleanTitle.length >= 2 ? { title: cleanTitle } : {}),
              ...(cleanNotes !== undefined ? { notes: cleanNotes } : {}),
              updatedAt: new Date(),
            }
          : r,
      ),
    );
    return;
  }

  const path = `roiReports/${id}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (cleanTitle && cleanTitle.length >= 2) {
      payload.title = cleanTitle;
    }
    if (cleanNotes !== undefined) {
      payload.notes = cleanNotes;
    }
    await updateDoc(doc(db, 'roiReports', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRoiReport(reportId: string): Promise<void> {
  const id = sanitizeId(reportId);
  if (isMockMode || !db) {
    const existing = readMockList<RoiReportRecord>(MOCK_STORAGE_KEYS.ROI_REPORTS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.ROI_REPORTS,
      existing.filter((r) => r.id !== id),
    );
    return;
  }

  const path = `roiReports/${id}`;
  try {
    await deleteDoc(doc(db, 'roiReports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// CRM Sync Audit Logs
// -----------------------------------------------------------------------------
export interface RecordCrmSyncLogInput {
  id?: string;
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
}

function normalizeCrmOutcomeStatus(raw: unknown): CrmTargetOutcomeStatus {
  if (raw === 'synced' || raw === 'not_configured' || raw === 'error') return raw;
  return 'skipped';
}

function parseCrmSyncLogDoc(id: string, data: Record<string, unknown>): CrmSyncLogRecord {
  const source: CrmSyncSource =
    data.source === 'consultation' || data.source === 'admin_sync'
      ? data.source
      : 'roi_calculator';
  return {
    id: String(data.id ?? id),
    source,
    contactEmail: String(data.contactEmail ?? ''),
    contactName: String(data.contactName ?? 'Prospect'),
    ...(typeof data.company === 'string' && data.company ? { company: data.company } : {}),
    serviceInterest: String(data.serviceInterest ?? 'AI Automation'),
    budgetRange: String(data.budgetRange ?? 'Custom Scope'),
    hubspotStatus: normalizeCrmOutcomeStatus(data.hubspotStatus),
    salesforceStatus: normalizeCrmOutcomeStatus(data.salesforceStatus),
    ...(typeof data.hubspotRecordId === 'string' && data.hubspotRecordId
      ? { hubspotRecordId: data.hubspotRecordId }
      : {}),
    ...(typeof data.salesforceRecordId === 'string' && data.salesforceRecordId
      ? { salesforceRecordId: data.salesforceRecordId }
      : {}),
    ...(typeof data.projectedNetMonthlySavings === 'number'
      ? { projectedNetMonthlySavings: data.projectedNetMonthlySavings }
      : {}),
    summaryMessage: String(data.summaryMessage ?? 'CRM sync recorded.'),
    createdAt: parseTimestamp(data.createdAt),
  };
}

export async function recordCrmSyncLog(input: RecordCrmSyncLogInput): Promise<CrmSyncLogRecord> {
  const id = input.id ? sanitizeId(input.id) : generateRecordId('crm');
  const now = new Date();
  const cleanEmail = truncateStr(input.contactEmail, SCHEMA_LIMITS.EMAIL_MAX);
  const cleanCompany = truncateStr(input.company, SCHEMA_LIMITS.COMPANY_MAX);
  const cleanHubspotId = truncateStr(input.hubspotRecordId, 128);
  const cleanSalesforceId = truncateStr(input.salesforceRecordId, 128);

  const payload = {
    id,
    source: (input.source === 'consultation' || input.source === 'admin_sync'
      ? input.source
      : 'roi_calculator') as CrmSyncSource,
    contactEmail: cleanEmail,
    contactName: truncateStr(input.contactName, SCHEMA_LIMITS.NAME_MAX) || 'Prospect',
    ...(cleanCompany ? { company: cleanCompany } : {}),
    serviceInterest: truncateStr(input.serviceInterest, 100) || 'AI Automation',
    budgetRange: truncateStr(input.budgetRange, 80) || 'Custom Scope',
    hubspotStatus: normalizeCrmOutcomeStatus(input.hubspotStatus),
    salesforceStatus: normalizeCrmOutcomeStatus(input.salesforceStatus),
    ...(cleanHubspotId ? { hubspotRecordId: cleanHubspotId } : {}),
    ...(cleanSalesforceId ? { salesforceRecordId: cleanSalesforceId } : {}),
    ...(typeof input.projectedNetMonthlySavings === 'number' &&
    Number.isFinite(input.projectedNetMonthlySavings)
      ? {
          projectedNetMonthlySavings: clampNum(
            input.projectedNetMonthlySavings,
            -1000000,
            50000000,
            0,
          ),
        }
      : {}),
    summaryMessage: truncateStr(input.summaryMessage, 500) || 'CRM sync executed.',
  };

  if (isMockMode || !db) {
    const existing = readMockList<CrmSyncLogRecord>(MOCK_STORAGE_KEYS.CRM_SYNC_LOGS, []);
    const record: CrmSyncLogRecord = {
      ...payload,
      createdAt: now,
    };
    writeMockList(MOCK_STORAGE_KEYS.CRM_SYNC_LOGS, [record, ...existing].slice(0, 200));
    return record;
  }

  const path = `crmSyncLogs/${id}`;
  try {
    await setDoc(doc(db, 'crmSyncLogs', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return {
      ...payload,
      createdAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllCrmSyncLogs(): Promise<CrmSyncLogRecord[]> {
  if (isMockMode || !db) {
    const stored = readMockList<CrmSyncLogRecord>(MOCK_STORAGE_KEYS.CRM_SYNC_LOGS, []);
    return stored
      .map((item) => ({
        ...item,
        createdAt: parseTimestamp(item.createdAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'crmSyncLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseCrmSyncLogDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -----------------------------------------------------------------------------
// Outbound Webhooks & Delivery Logs (Admin-Only)
// -----------------------------------------------------------------------------
export interface WebhookEndpointInput {
  id?: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  isActive: boolean;
  signingSecret?: string;
}

const VALID_WEBHOOK_EVENTS_SET = new Set<WebhookEventType>([
  'saas.purchase.submitted',
  'saas.purchase.verified',
  'saas.trial.started',
  'subscription.activated',
  'subscription.cancelled',
  'subscription.expired',
  'subscription.status_changed',
  'lead.created',
  'lead.crm_synced',
]);

function normalizeWebhookEvents(raw: unknown): WebhookEventType[] {
  if (!Array.isArray(raw)) return [];
  const filtered = Array.from(
    new Set(
      raw.filter(
        (item): item is WebhookEventType =>
          typeof item === 'string' && VALID_WEBHOOK_EVENTS_SET.has(item as WebhookEventType),
      ),
    ),
  );
  return filtered.slice(0, 9);
}

function parseWebhookEndpointDoc(id: string, data: Record<string, unknown>): WebhookEndpointRecord {
  const secret = String(data.signingSecret ?? '');
  return {
    id: String(data.id ?? id),
    name: String(data.name ?? 'Webhook Endpoint'),
    url: String(data.url ?? ''),
    events: normalizeWebhookEvents(data.events),
    isActive: data.isActive !== false,
    maskedSecret:
      typeof data.maskedSecret === 'string' && data.maskedSecret
        ? data.maskedSecret
        : maskWebhookSecret(secret),
    signingSecret: secret,
    ...(typeof data.lastStatusCode === 'number' ? { lastStatusCode: data.lastStatusCode } : {}),
    ...(data.lastTriggeredAt ? { lastTriggeredAt: parseTimestamp(data.lastTriggeredAt) } : {}),
    successCount: Number(data.successCount ?? 0),
    failureCount: Number(data.failureCount ?? 0),
    createdAt: parseTimestamp(data.createdAt),
    updatedAt: parseTimestamp(data.updatedAt),
  };
}

function parseWebhookDeliveryDoc(id: string, data: Record<string, unknown>): WebhookDeliveryRecord {
  const rawEvent = String(data.eventType ?? 'saas.purchase.submitted');
  const eventType: WebhookEventType = VALID_WEBHOOK_EVENTS_SET.has(rawEvent as WebhookEventType)
    ? (rawEvent as WebhookEventType)
    : 'saas.purchase.submitted';
  const status: WebhookDeliveryStatus = data.status === 'failed' ? 'failed' : 'delivered';
  return {
    id: String(data.id ?? id),
    endpointId: String(data.endpointId ?? ''),
    endpointName: String(data.endpointName ?? 'Webhook'),
    endpointUrl: String(data.endpointUrl ?? ''),
    eventType,
    status,
    ...(typeof data.httpStatus === 'number' ? { httpStatus: data.httpStatus } : {}),
    ...(typeof data.durationMs === 'number' ? { durationMs: data.durationMs } : {}),
    payloadPreview: String(data.payloadPreview ?? '{}'),
    ...(typeof data.errorMessage === 'string' && data.errorMessage
      ? { errorMessage: data.errorMessage }
      : {}),
    isTest: Boolean(data.isTest),
    createdAt: parseTimestamp(data.createdAt),
  };
}

export async function fetchWebhookEndpoints(): Promise<WebhookEndpointRecord[]> {
  if (isMockMode || !db) {
    const stored = readMockList<WebhookEndpointRecord>(MOCK_STORAGE_KEYS.WEBHOOK_ENDPOINTS, []);
    return stored
      .map((item) => ({
        ...item,
        createdAt: parseTimestamp(item.createdAt),
        updatedAt: parseTimestamp(item.updatedAt),
        ...(item.lastTriggeredAt ? { lastTriggeredAt: parseTimestamp(item.lastTriggeredAt) } : {}),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'webhookEndpoints';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseWebhookEndpointDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWebhookEndpoint(
  input: WebhookEndpointInput,
  isEdit: boolean,
): Promise<{ endpoint: WebhookEndpointRecord; plainSecret?: string }> {
  const id = input.id ? sanitizeId(input.id) : generateRecordId('wh');
  const now = new Date();
  const cleanName = truncateStr(input.name, SCHEMA_LIMITS.WEBHOOK_NAME_MAX);
  const cleanUrl = truncateStr(input.url, SCHEMA_LIMITS.WEBHOOK_URL_MAX);
  const events = normalizeWebhookEvents(input.events);

  if (cleanName.length < 2) {
    throw new Error('Endpoint name must be at least 2 characters.');
  }
  if (!/^https:\/\/[^\s/$.?#].[^\s]*$/.test(cleanUrl)) {
    throw new Error('Webhook URL must be a valid public HTTPS URL.');
  }
  if (events.length === 0) {
    throw new Error('Select at least one outbound event subscription.');
  }

  const providedSecret = truncateStr(input.signingSecret, SCHEMA_LIMITS.WEBHOOK_SECRET_MAX);
  let resolvedSecret = providedSecret;
  let generatedPlainSecret: string | undefined;

  if (!isEdit && resolvedSecret.length < 16) {
    resolvedSecret = generateWebhookSigningSecret();
    generatedPlainSecret = resolvedSecret;
  }

  if (isMockMode || !db) {
    const existingList = readMockList<WebhookEndpointRecord>(MOCK_STORAGE_KEYS.WEBHOOK_ENDPOINTS, []);
    const existingItem = existingList.find((ep) => ep.id === id);
    const finalSecret =
      resolvedSecret.length >= 16
        ? resolvedSecret
        : existingItem?.signingSecret || generateWebhookSigningSecret();
    if (!existingItem && !generatedPlainSecret) {
      generatedPlainSecret = finalSecret;
    }
    const record: WebhookEndpointRecord = {
      id,
      name: cleanName,
      url: cleanUrl,
      events,
      isActive: input.isActive,
      maskedSecret: maskWebhookSecret(finalSecret),
      signingSecret: finalSecret,
      ...(typeof existingItem?.lastStatusCode === 'number'
        ? { lastStatusCode: existingItem.lastStatusCode }
        : {}),
      ...(existingItem?.lastTriggeredAt ? { lastTriggeredAt: existingItem.lastTriggeredAt } : {}),
      successCount: existingItem?.successCount ?? 0,
      failureCount: existingItem?.failureCount ?? 0,
      createdAt: existingItem?.createdAt ?? now,
      updatedAt: now,
    };
    const nextList = isEdit
      ? existingList.map((ep) => (ep.id === id ? record : ep))
      : [record, ...existingList];
    writeMockList(MOCK_STORAGE_KEYS.WEBHOOK_ENDPOINTS, nextList);
    return { endpoint: record, plainSecret: generatedPlainSecret };
  }

  const path = `webhookEndpoints/${id}`;
  try {
    if (isEdit) {
      const existingSnap = await getDoc(doc(db, 'webhookEndpoints', id));
      const existingData = existingSnap.exists()
        ? (existingSnap.data() as Record<string, unknown>)
        : {};
      const finalSecret =
        resolvedSecret.length >= 16
          ? resolvedSecret
          : String(existingData.signingSecret ?? '') || generateWebhookSigningSecret();
      const maskedSecret = maskWebhookSecret(finalSecret);
      const updatePayload: Record<string, unknown> = {
        id,
        name: cleanName,
        url: cleanUrl,
        events,
        isActive: Boolean(input.isActive),
        maskedSecret,
        signingSecret: finalSecret,
        successCount: Number(existingData.successCount ?? 0),
        failureCount: Number(existingData.failureCount ?? 0),
        createdAt: existingData.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof existingData.lastStatusCode === 'number') {
        updatePayload.lastStatusCode = existingData.lastStatusCode;
      }
      if (existingData.lastTriggeredAt) {
        updatePayload.lastTriggeredAt = existingData.lastTriggeredAt;
      }
      await setDoc(doc(db, 'webhookEndpoints', id), updatePayload);
      return {
        endpoint: {
          id,
          name: cleanName,
          url: cleanUrl,
          events,
          isActive: Boolean(input.isActive),
          maskedSecret,
          signingSecret: finalSecret,
          ...(typeof existingData.lastStatusCode === 'number'
            ? { lastStatusCode: existingData.lastStatusCode }
            : {}),
          ...(existingData.lastTriggeredAt
            ? { lastTriggeredAt: parseTimestamp(existingData.lastTriggeredAt) }
            : {}),
          successCount: Number(existingData.successCount ?? 0),
          failureCount: Number(existingData.failureCount ?? 0),
          createdAt: existingData.createdAt ? parseTimestamp(existingData.createdAt) : now,
          updatedAt: now,
        },
        plainSecret: generatedPlainSecret,
      };
    }

    const maskedSecret = maskWebhookSecret(resolvedSecret);
    await setDoc(doc(db, 'webhookEndpoints', id), {
      id,
      name: cleanName,
      url: cleanUrl,
      events,
      isActive: Boolean(input.isActive),
      maskedSecret,
      signingSecret: resolvedSecret,
      successCount: 0,
      failureCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      endpoint: {
        id,
        name: cleanName,
        url: cleanUrl,
        events,
        isActive: Boolean(input.isActive),
        maskedSecret,
        signingSecret: resolvedSecret,
        successCount: 0,
        failureCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      plainSecret: generatedPlainSecret ?? resolvedSecret,
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleWebhookEndpoint(
  endpoint: WebhookEndpointRecord,
  isActive: boolean,
): Promise<WebhookEndpointRecord> {
  const res = await saveWebhookEndpoint(
    {
      id: endpoint.id,
      name: endpoint.name,
      url: endpoint.url,
      events: endpoint.events,
      isActive,
      signingSecret: endpoint.signingSecret,
    },
    true,
  );
  return res.endpoint;
}

export async function rotateWebhookEndpointSecret(
  endpoint: WebhookEndpointRecord,
): Promise<{ endpoint: WebhookEndpointRecord; plainSecret: string }> {
  const nextSecret = generateWebhookSigningSecret();
  const res = await saveWebhookEndpoint(
    {
      id: endpoint.id,
      name: endpoint.name,
      url: endpoint.url,
      events: endpoint.events,
      isActive: endpoint.isActive,
      signingSecret: nextSecret,
    },
    true,
  );
  return { endpoint: res.endpoint, plainSecret: nextSecret };
}

export async function deleteWebhookEndpoint(endpointId: string): Promise<void> {
  const id = sanitizeId(endpointId);
  if (isMockMode || !db) {
    const existing = readMockList<WebhookEndpointRecord>(MOCK_STORAGE_KEYS.WEBHOOK_ENDPOINTS, []);
    writeMockList(
      MOCK_STORAGE_KEYS.WEBHOOK_ENDPOINTS,
      existing.filter((ep) => ep.id !== id),
    );
    return;
  }

  const path = `webhookEndpoints/${id}`;
  try {
    await deleteDoc(doc(db, 'webhookEndpoints', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchWebhookDeliveries(): Promise<WebhookDeliveryRecord[]> {
  if (isMockMode || !db) {
    const stored = readMockList<WebhookDeliveryRecord>(MOCK_STORAGE_KEYS.WEBHOOK_DELIVERIES, []);
    return stored
      .map((item) => ({
        ...item,
        createdAt: parseTimestamp(item.createdAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  const path = 'webhookDeliveries';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseWebhookDeliveryDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordWebhookDeliveryLog(
  delivery: WebhookDeliveryRecord,
): Promise<WebhookDeliveryRecord> {
  const id = sanitizeId(delivery.id);
  const endpointId = sanitizeId(delivery.endpointId);
  const endpointName = truncateStr(delivery.endpointName, SCHEMA_LIMITS.WEBHOOK_NAME_MAX) || 'Webhook';
  const endpointUrl = truncateStr(delivery.endpointUrl, SCHEMA_LIMITS.WEBHOOK_URL_MAX);
  const payloadPreview =
    truncateStr(delivery.payloadPreview, SCHEMA_LIMITS.WEBHOOK_PAYLOAD_PREVIEW_MAX) || '{}';
  const errorMessage = delivery.errorMessage
    ? truncateStr(delivery.errorMessage, SCHEMA_LIMITS.WEBHOOK_ERROR_MAX)
    : undefined;

  if (isMockMode || !db) {
    const existing = readMockList<WebhookDeliveryRecord>(MOCK_STORAGE_KEYS.WEBHOOK_DELIVERIES, []);
    const record: WebhookDeliveryRecord = {
      ...delivery,
      id,
      endpointId,
      endpointName,
      endpointUrl,
      payloadPreview,
      ...(errorMessage ? { errorMessage } : {}),
    };
    writeMockList(MOCK_STORAGE_KEYS.WEBHOOK_DELIVERIES, [record, ...existing].slice(0, 150));
    return record;
  }

  const path = `webhookDeliveries/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      endpointId,
      endpointName,
      endpointUrl,
      eventType: delivery.eventType,
      status: delivery.status,
      payloadPreview,
      isTest: Boolean(delivery.isTest),
      createdAt: serverTimestamp(),
    };
    if (typeof delivery.httpStatus === 'number' && Number.isFinite(delivery.httpStatus)) {
      payload.httpStatus = Math.min(999, Math.max(0, Math.round(delivery.httpStatus)));
    }
    if (typeof delivery.durationMs === 'number' && Number.isFinite(delivery.durationMs)) {
      payload.durationMs = Math.min(60000, Math.max(0, Math.round(delivery.durationMs)));
    }
    if (errorMessage) {
      payload.errorMessage = errorMessage;
    }

    await setDoc(doc(db, 'webhookDeliveries', id), payload);
    return {
      ...delivery,
      id,
      endpointId,
      endpointName,
      endpointUrl,
      payloadPreview,
      ...(errorMessage ? { errorMessage } : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
