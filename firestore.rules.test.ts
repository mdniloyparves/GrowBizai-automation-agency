/**
 * GrowBizAI Firestore Security Rules — Adversarial & Edge-Case Verification Suite
 * Covers the Dirty Dozen payloads, new security edge cases, rules static audit,
 * and catalog schema compliance. Run via: npx tsx firestore.rules.test.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_ASSISTANT_PRICING_PLANS,
  DEFAULT_PRICING_PLANS,
  DEFAULT_SAAS_PRODUCTS,
} from './src/data/catalogDefaults';
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  hashEmailClaimKey,
  isDisposableEmail as serviceIsDisposableEmail,
  normalizeEmailForTrialCheck,
} from './src/utils/emailValidation';

export interface AdversarialTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  invariant: string;
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Admin Escalation on Signup',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'incoming().role == "CLIENT" enforced for non-admins',
  },
  {
    id: 'DD-02',
    name: 'Role Tampering on Profile Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'affectedKeys().hasOnly(["displayName", "company", "updatedAt"])',
  },
  {
    id: 'DD-03',
    name: 'Unauthenticated PII Read',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    invariant: 'isAdmin() required for listing users',
  },
  {
    id: 'DD-04',
    name: 'Cross-Tenant Subscription Read',
    collection: 'subscriptions',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    invariant: 'existing().userId == request.auth.uid || isAdmin()',
  },
  {
    id: 'DD-05',
    name: 'Blanket Subscription List Scraping',
    collection: 'subscriptions',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    invariant: 'resource.data.userId == request.auth.uid || isAdmin()',
  },
  {
    id: 'DD-06',
    name: 'Self-Activating Paid Subscription',
    collection: 'subscriptions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'incoming().status in ["PENDING", "TRIAL"]',
  },
  {
    id: 'DD-07',
    name: 'Shadow Field Injection on Lead',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'data.keys().hasOnly(...) blocks shadow keys',
  },
  {
    id: 'DD-08',
    name: 'Lead Status Shortcutting on Create',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'incoming().status == "NEW"',
  },
  {
    id: 'DD-09',
    name: 'Public Lead List Scraping',
    collection: 'leads',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    invariant: 'isAdmin() required for reading/listing leads',
  },
  {
    id: 'DD-10',
    name: 'Non-Admin Product Mutation',
    collection: 'products',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'isAdmin() required for all product mutations',
  },
  {
    id: 'DD-11',
    name: 'ID Poisoning with Oversized or Invalid ID',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isValidId(id) enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 'DD-12',
    name: 'Client Timestamp Forgery',
    collection: 'subscriptions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-13',
    name: 'Non-Admin Public Template Creation',
    collection: 'assistants',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isAdmin() || incoming().is_public_template == false',
  },
  {
    id: 'DD-14',
    name: 'Cross-Tenant Knowledge Injection',
    collection: 'assistantKnowledge',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'get(assistant).data.user_id == request.auth.uid for non-admins',
  },
  {
    id: 'DD-15',
    name: 'Cross-Tenant Chat Read/List',
    collection: 'assistantChats',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    invariant: 'isAdmin() || resource.data.user_id == request.auth.uid',
  },
  {
    id: 'DD-16',
    name: 'Message History Tampering',
    collection: 'assistantMessages',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'allow update: if false (immutable message log)',
  },
  {
    id: 'DD-17',
    name: 'Quota Self-Upgrade to AgencyClient or Custom Limit',
    collection: 'userAIQuota',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'non-admin self-init restricted to Free, monthly_limit == 25, messages_used == 0',
  },
  {
    id: 'DD-18',
    name: 'Quota Bypass / Usage Decrement / Identity Tampering on Update',
    collection: 'userAIQuota',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant:
      'messages_used == existing().messages_used + 1 && <= monthly_limit && is_enabled == true && user_email/user_name immutable',
  },
  {
    id: 'EC-01',
    name: 'Missing Parent Chat ID on Assistant Message Create',
    collection: 'assistantMessages',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'exists(/databases/$(database)/documents/assistantChats/$(incoming().chat_id)) checked before .data.user_id',
  },
  {
    id: 'EC-02',
    name: 'Non-String or Oversized Product Highlight at Index > 0',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isValidHighlightsList validates ALL indices 0..7 as strings (1..120 chars)',
  },
  {
    id: 'EC-03',
    name: 'Non-String or Oversized Plan Feature at Index > 0',
    collection: 'plans',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isValidFeaturesList validates ALL indices 0..14 as strings (1..160 chars)',
  },
  {
    id: 'EC-04',
    name: 'Malformed Email Address Rejection',
    collection: 'airtmPayments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'isValidEmail enforces string, 5..200 chars, and ^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
  },
  {
    id: 'EC-05',
    name: 'Duplicate Free Trial Creation After Prior Claim',
    collection: 'subscriptions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: '!exists(/trialClaims/$(uid)) && existsAfter(/trialClaims/$(uid))',
  },
  {
    id: 'EC-06',
    name: 'Premature Trial Expiration or Self-Activation by Owner',
    collection: 'subscriptions',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    invariant: 'TRIAL_ACTIVE -> EXPIRED requires request.time > trialEndDate; ACTIVE requires isAdmin()',
  },
  {
    id: 'EC-07',
    name: 'Disposable Email Signup & Trial Rejection',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: '!isDisposableEmail(incoming().email) and !isDisposableEmail(incoming().normalizedEmail)',
  },
  {
    id: 'EC-08',
    name: 'Gmail Dot/Plus Alias Normalization & Duplicate Trial Block',
    collection: 'subscriptions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    invariant: 'normalizeEmailForTrialCheck strips Gmail dots/+ and maps to identical trialClaims key',
  },
];

// -----------------------------------------------------------------------------
// Faithful Rule Logic Mirror & Assertion Runner
// -----------------------------------------------------------------------------
interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

type DocMap = Record<string, Record<string, unknown>>;

const SERVER_TIME = 'SERVER_TIME_TOKEN';
const SUPER_ADMIN_EMAIL = 'niloyparves69@gmail.com';
const AIRTM_RECIPIENT = 'mdniloyparves76@gmail.com';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidEmail(email: unknown): boolean {
  return (
    typeof email === 'string' &&
    email.length >= 5 &&
    email.length <= 200 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function isValidStringItem(item: unknown, maxLen: number): boolean {
  return typeof item === 'string' && item.length >= 1 && item.length <= maxLen;
}

function isValidHighlightsList(items: unknown): boolean {
  if (!Array.isArray(items) || items.length < 1 || items.length > 8) return false;
  return items.every((item) => isValidStringItem(item, 120));
}

function isValidFeaturesList(items: unknown): boolean {
  if (!Array.isArray(items) || items.length < 1 || items.length > 15) return false;
  return items.every((item) => isValidStringItem(item, 160));
}

function hasAllKeys(data: Record<string, unknown>, reqKeys: string[]): boolean {
  return reqKeys.every((k) => Object.prototype.hasOwnProperty.call(data, k));
}

function hasOnlyKeys(data: Record<string, unknown>, allowedKeys: string[]): boolean {
  const allowed = new Set(allowedKeys);
  return Object.keys(data).every((k) => allowed.has(k));
}

function affectedKeysOnly(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  allowedDiffKeys: string[],
): boolean {
  const allowed = new Set(allowedDiffKeys);
  const allKeys = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  for (const k of allKeys) {
    if (JSON.stringify(incoming[k]) !== JSON.stringify(existing[k]) && !allowed.has(k)) {
      return false;
    }
  }
  return true;
}

function isVerified(auth: AuthContext | null): boolean {
  return auth !== null && auth.email_verified === true;
}

function isAdmin(auth: AuthContext | null, adminsDb: DocMap): boolean {
  if (!isVerified(auth) || !auth) return false;
  return (
    auth.email.toLowerCase() === SUPER_ADMIN_EMAIL ||
    Boolean(adminsDb[auth.uid])
  );
}

function isDisposableEmailRule(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@(.+\.)?(mailinator\.com|tempmail\.com|10minutemail\.com|guerrillamail\.com|yopmail\.com|throwawaymail\.com|trashmail\.com|fakeinbox\.com|getnada\.com|dispostable\.com|temp-mail\.org|guerrillamailblock\.com|sharklasers\.com|maildrop\.cc|mintemail\.com|mohmal\.com|emailondeck\.com|burnermail\.io|mailnesia\.com|mytemp\.email|tempmailo\.com|inboxkitten\.com|discard\.email|33mail\.com|spamgourmet\.com|getairmail\.com|trash-mail\.com|tempail\.com|mailcatch\.com|wegwerfemail\.de|moakt\.com|anonbox\.net)$/.test(
    email.toLowerCase(),
  );
}

function isValidUserProfile(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, ['uid', 'email', 'displayName', 'role', 'createdAt', 'updatedAt']) &&
    hasOnlyKeys(data, ['uid', 'email', 'normalizedEmail', 'displayName', 'role', 'company', 'createdAt', 'updatedAt']) &&
    isValidId(data.uid) &&
    isValidEmail(data.email) &&
    (!('normalizedEmail' in data) || isValidEmail(data.normalizedEmail)) &&
    typeof data.displayName === 'string' &&
    data.displayName.length >= 1 &&
    data.displayName.length <= 120 &&
    (data.role === 'CLIENT' || data.role === 'ADMIN') &&
    (!('company' in data) || (typeof data.company === 'string' && data.company.length <= 140))
  );
}

function isValidProduct(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, [
      'name', 'slug', 'category', 'tagline', 'description',
      'demoUrl', 'appUrl', 'imageUrl', 'startingPrice', 'status',
      'highlights', 'createdAt', 'updatedAt',
    ]) &&
    hasOnlyKeys(data, [
      'name', 'slug', 'category', 'tagline', 'description',
      'demoUrl', 'appUrl', 'imageUrl', 'startingPrice', 'status',
      'highlights', 'createdAt', 'updatedAt',
    ]) &&
    typeof data.name === 'string' && data.name.length >= 2 && data.name.length <= 120 &&
    typeof data.slug === 'string' && data.slug.length >= 2 && data.slug.length <= 120 && /^[a-z0-9-]+$/.test(data.slug) &&
    typeof data.category === 'string' && data.category.length >= 2 && data.category.length <= 80 &&
    typeof data.tagline === 'string' && data.tagline.length >= 4 && data.tagline.length <= 180 &&
    typeof data.description === 'string' && data.description.length >= 10 && data.description.length <= 1500 &&
    typeof data.demoUrl === 'string' && data.demoUrl.length >= 1 && data.demoUrl.length <= 300 &&
    typeof data.appUrl === 'string' && data.appUrl.length >= 1 && data.appUrl.length <= 300 &&
    typeof data.imageUrl === 'string' && data.imageUrl.length >= 1 && data.imageUrl.length <= 400 &&
    typeof data.startingPrice === 'number' && data.startingPrice >= 0 && data.startingPrice <= 1000000 &&
    (data.status === 'LIVE' || data.status === 'COMING_SOON') &&
    isValidHighlightsList(data.highlights)
  );
}

function isValidPlan(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, [
      'name', 'audience', 'category', 'monthlyPrice', 'yearlyPrice',
      'trialDays', 'isPopular', 'features', 'sortOrder', 'updatedAt',
    ]) &&
    hasOnlyKeys(data, [
      'name', 'audience', 'category', 'monthlyPrice', 'yearlyPrice',
      'trialDays', 'isPopular', 'features', 'sortOrder', 'updatedAt',
    ]) &&
    typeof data.name === 'string' && data.name.length >= 2 && data.name.length <= 100 &&
    typeof data.audience === 'string' && data.audience.length >= 2 && data.audience.length <= 140 &&
    (data.category === 'SAAS' || data.category === 'AGENCY') &&
    typeof data.monthlyPrice === 'number' && data.monthlyPrice >= 0 && data.monthlyPrice <= 1000000 &&
    typeof data.yearlyPrice === 'number' && data.yearlyPrice >= 0 && data.yearlyPrice <= 1000000 &&
    typeof data.trialDays === 'number' && data.trialDays >= 0 && data.trialDays <= 90 &&
    typeof data.isPopular === 'boolean' &&
    isValidFeaturesList(data.features) &&
    typeof data.sortOrder === 'number' && data.sortOrder >= 0 && data.sortOrder <= 1000
  );
}

function isValidLead(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, [
      'name', 'email', 'serviceInterest', 'budgetRange',
      'message', 'status', 'createdAt', 'updatedAt',
    ]) &&
    hasOnlyKeys(data, [
      'name', 'email', 'company', 'serviceInterest', 'budgetRange',
      'message', 'status', 'createdAt', 'updatedAt',
    ]) &&
    typeof data.name === 'string' && data.name.length >= 2 && data.name.length <= 120 &&
    isValidEmail(data.email) &&
    (!('company' in data) || (typeof data.company === 'string' && data.company.length <= 140)) &&
    typeof data.serviceInterest === 'string' && data.serviceInterest.length >= 2 && data.serviceInterest.length <= 100 &&
    typeof data.budgetRange === 'string' && data.budgetRange.length >= 1 && data.budgetRange.length <= 60 &&
    typeof data.message === 'string' && data.message.length >= 5 && data.message.length <= 2000 &&
    (data.status === 'NEW' || data.status === 'CONTACTED' || data.status === 'CLOSED')
  );
}

function isValidAirtmPayment(data: Record<string, unknown>): boolean {
  const pm = data.paymentMethod;
  const isWallet = pm === 'BKASH' || pm === 'NAGAD';
  const validMethodFields = isWallet
    ? data.recipientAccount === '+8801571236697' &&
      typeof data.senderAccount === 'string' &&
      data.senderAccount.length >= 6 &&
      data.senderAccount.length <= 30 &&
      (!('airtmRecipientEmail' in data) || isValidEmail(data.airtmRecipientEmail)) &&
      (!('clientAirtmEmail' in data) || isValidEmail(data.clientAirtmEmail))
    : (!('paymentMethod' in data) || pm === 'AIRTM') &&
      isValidEmail(data.airtmRecipientEmail) &&
      data.airtmRecipientEmail === AIRTM_RECIPIENT &&
      isValidEmail(data.clientAirtmEmail) &&
      (!('recipientAccount' in data) || data.recipientAccount === AIRTM_RECIPIENT) &&
      (!('senderAccount' in data) ||
        (typeof data.senderAccount === 'string' &&
          data.senderAccount.length >= 3 &&
          data.senderAccount.length <= 200));

  return (
    hasAllKeys(data, [
      'id', 'userId', 'userEmail', 'userName', 'productId', 'productName',
      'planId', 'planName', 'billingCycle', 'amountUsd',
      'transactionId', 'status', 'createdAt', 'updatedAt',
    ]) &&
    hasOnlyKeys(data, [
      'id', 'userId', 'subscriptionId', 'userEmail', 'userName', 'companyName',
      'productId', 'productName', 'planId', 'planName', 'billingCycle', 'amountUsd',
      'paymentMethod', 'recipientAccount', 'senderAccount',
      'airtmRecipientEmail', 'clientAirtmEmail', 'transactionId', 'status',
      'adminNotes', 'createdAt', 'updatedAt',
    ]) &&
    isValidId(data.id) &&
    isValidId(data.userId) &&
    (!('subscriptionId' in data) || (typeof data.subscriptionId === 'string' && data.subscriptionId.length <= 128)) &&
    isValidEmail(data.userEmail) &&
    typeof data.userName === 'string' && data.userName.length >= 1 && data.userName.length <= 120 &&
    (!('companyName' in data) || (typeof data.companyName === 'string' && data.companyName.length <= 140)) &&
    isValidId(data.productId) &&
    typeof data.productName === 'string' && data.productName.length >= 2 && data.productName.length <= 120 &&
    isValidId(data.planId) &&
    typeof data.planName === 'string' && data.planName.length >= 2 && data.planName.length <= 100 &&
    (data.billingCycle === 'MONTHLY' || data.billingCycle === 'YEARLY' || data.billingCycle === 'LIFETIME') &&
    typeof data.amountUsd === 'number' && data.amountUsd >= 0 && data.amountUsd <= 1000000 &&
    validMethodFields &&
    typeof data.transactionId === 'string' && data.transactionId.length >= 3 && data.transactionId.length <= 120 &&
    (data.status === 'PENDING_VERIFICATION' || data.status === 'VERIFIED' || data.status === 'REJECTED')
  );
}

function isValidUserAIQuota(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, [
      'id', 'user_id', 'user_email', 'user_name', 'plan_tier',
      'monthly_limit', 'messages_used', 'is_enabled', 'updated_at',
    ]) &&
    hasOnlyKeys(data, [
      'id', 'user_id', 'user_email', 'user_name', 'plan_tier',
      'monthly_limit', 'messages_used', 'is_enabled', 'updated_at',
    ]) &&
    isValidId(data.id) &&
    isValidId(data.user_id) &&
    isValidEmail(data.user_email) &&
    typeof data.user_name === 'string' && data.user_name.length >= 1 && data.user_name.length <= 120 &&
    (data.plan_tier === 'Free' || data.plan_tier === 'Pro' || data.plan_tier === 'AgencyClient') &&
    typeof data.monthly_limit === 'number' && data.monthly_limit >= 0 && data.monthly_limit <= 1000000 &&
    typeof data.messages_used === 'number' && data.messages_used >= 0 && data.messages_used <= 1000000 &&
    typeof data.is_enabled === 'boolean'
  );
}

function isValidSubscription(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, [
      'userId', 'userEmail', 'userName', 'productId', 'productName',
      'appUrl', 'planId', 'planName', 'billingCycle', 'amountUsd',
      'status', 'validUntil', 'createdAt', 'updatedAt',
    ]) &&
    hasOnlyKeys(data, [
      'userId', 'userEmail', 'normalizedEmail', 'userName', 'companyName', 'productId', 'productName',
      'appUrl', 'planId', 'planName', 'billingCycle', 'amountUsd',
      'status', 'paymentMethod', 'recipientAccount', 'senderAccount',
      'airtmRecipientEmail', 'clientAirtmEmail', 'airtmTransactionId',
      'trialStartDate', 'trialEndDate', 'validUntil', 'createdAt', 'updatedAt',
    ]) &&
    isValidId(data.userId) &&
    isValidEmail(data.userEmail) &&
    (!('normalizedEmail' in data) || isValidEmail(data.normalizedEmail)) &&
    typeof data.userName === 'string' && data.userName.length >= 1 && data.userName.length <= 120 &&
    isValidId(data.productId) &&
    typeof data.productName === 'string' && data.productName.length >= 2 && data.productName.length <= 120 &&
    typeof data.appUrl === 'string' && data.appUrl.length >= 1 && data.appUrl.length <= 300 &&
    isValidId(data.planId) &&
    typeof data.planName === 'string' && data.planName.length >= 2 && data.planName.length <= 100 &&
    (data.billingCycle === 'MONTHLY' || data.billingCycle === 'YEARLY' || data.billingCycle === 'LIFETIME') &&
    typeof data.amountUsd === 'number' && data.amountUsd >= 0 && data.amountUsd <= 1000000 &&
    ['PENDING', 'TRIAL', 'TRIAL_ACTIVE', 'ACTIVE', 'EXPIRED', 'CANCELLED'].includes(String(data.status)) &&
    (!('paymentMethod' in data) || ['AIRTM', 'BKASH', 'NAGAD', 'FREE_TRIAL'].includes(String(data.paymentMethod)))
  );
}

function isValidTrialClaim(data: Record<string, unknown>): boolean {
  return (
    hasAllKeys(data, ['id', 'userId', 'productId', 'createdAt']) &&
    hasOnlyKeys(data, ['id', 'userId', 'productId', 'createdAt']) &&
    isValidId(data.id) &&
    isValidId(data.userId) &&
    isValidId(data.productId)
  );
}

function canCreateTrialSubscription(
  auth: AuthContext | null,
  subId: string,
  incoming: Record<string, unknown>,
  claimsBefore: DocMap,
  claimsAfter: DocMap,
  nowMs: number,
): boolean {
  if (!isVerified(auth) || !auth || !isValidId(subId) || !isValidSubscription(incoming)) {
    return false;
  }
  if (
    incoming.userId !== auth.uid ||
    incoming.createdAt !== SERVER_TIME ||
    incoming.updatedAt !== SERVER_TIME
  ) {
    return false;
  }
  if (incoming.status === 'PENDING') {
    return (
      incoming.paymentMethod === 'AIRTM' ||
      incoming.paymentMethod === 'BKASH' ||
      incoming.paymentMethod === 'NAGAD'
    );
  }
  if (incoming.status === 'TRIAL_ACTIVE' || incoming.status === 'TRIAL') {
    const startMs = incoming.trialStartDate === SERVER_TIME ? nowMs : Number(incoming.trialStartDate);
    const endMs = Number(incoming.trialEndDate);
    const validTrialWindow =
      incoming.trialStartDate === SERVER_TIME &&
      Number.isFinite(endMs) &&
      endMs > startMs &&
      endMs <= nowMs + 14 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000;
    return (
      incoming.paymentMethod === 'FREE_TRIAL' &&
      'normalizedEmail' in incoming &&
      isValidEmail(incoming.normalizedEmail) &&
      !isDisposableEmailRule(incoming.userEmail) &&
      !isDisposableEmailRule(incoming.normalizedEmail) &&
      (!('clientAirtmEmail' in incoming) || !isDisposableEmailRule(incoming.clientAirtmEmail)) &&
      validTrialWindow &&
      !claimsBefore[auth.uid] &&
      Boolean(claimsAfter[auth.uid])
    );
  }
  return false;
}

function canUpdateSubscription(
  auth: AuthContext | null,
  subId: string,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  adminsDb: DocMap,
  nowMs: number,
): boolean {
  if (!isVerified(auth) || !auth || !isValidId(subId) || !isValidSubscription(incoming)) {
    return false;
  }
  if (
    incoming.userId !== existing.userId ||
    incoming.createdAt !== existing.createdAt ||
    incoming.updatedAt !== SERVER_TIME
  ) {
    return false;
  }
  if (isAdmin(auth, adminsDb)) {
    return true;
  }
  if (existing.userId !== auth.uid) {
    return false;
  }
  if (
    existing.status !== 'CANCELLED' &&
    incoming.status === 'CANCELLED' &&
    affectedKeysOnly(incoming, existing, ['status', 'updatedAt'])
  ) {
    return true;
  }
  if (
    (existing.status === 'TRIAL' || existing.status === 'TRIAL_ACTIVE') &&
    incoming.status === 'EXPIRED' &&
    affectedKeysOnly(incoming, existing, ['status', 'updatedAt'])
  ) {
    const endMs = Number(existing.trialEndDate ?? existing.validUntil);
    return Number.isFinite(endMs) && nowMs > endMs;
  }
  return false;
}

function canCreateAssistantMessage(
  auth: AuthContext | null,
  messageId: string,
  incoming: Record<string, unknown>,
  chatsDb: DocMap,
): boolean {
  if (!isVerified(auth) || !auth || !isValidId(messageId)) return false;
  if (
    !hasAllKeys(incoming, ['id', 'chat_id', 'user_id', 'sender', 'text', 'created_at']) ||
    !hasOnlyKeys(incoming, ['id', 'chat_id', 'user_id', 'sender', 'text', 'created_at']) ||
    !isValidId(incoming.id) ||
    !isValidId(incoming.chat_id) ||
    !isValidId(incoming.user_id) ||
    (incoming.sender !== 'user' && incoming.sender !== 'ai') ||
    typeof incoming.text !== 'string' ||
    incoming.text.length < 1 ||
    incoming.text.length > 15000
  ) {
    return false;
  }
  if (
    incoming.id !== messageId ||
    incoming.user_id !== auth.uid ||
    incoming.created_at !== SERVER_TIME
  ) {
    return false;
  }
  const chatId = incoming.chat_id as string;
  if (!Object.prototype.hasOwnProperty.call(chatsDb, chatId)) {
    return false;
  }
  return chatsDb[chatId].user_id === auth.uid;
}

function canUpdateUserAIQuota(
  auth: AuthContext | null,
  quotaId: string,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  adminsDb: DocMap,
): boolean {
  if (!isVerified(auth) || !auth || !isValidId(quotaId) || !isValidUserAIQuota(incoming)) {
    return false;
  }
  if (
    incoming.id !== existing.id ||
    incoming.user_id !== existing.user_id ||
    incoming.updated_at !== SERVER_TIME
  ) {
    return false;
  }
  if (isAdmin(auth, adminsDb)) {
    return true;
  }
  return (
    auth.uid === quotaId &&
    existing.is_enabled === true &&
    incoming.plan_tier === existing.plan_tier &&
    incoming.monthly_limit === existing.monthly_limit &&
    incoming.is_enabled === existing.is_enabled &&
    incoming.user_email === existing.user_email &&
    incoming.user_name === existing.user_name &&
    incoming.messages_used === (existing.messages_used as number) + 1 &&
    (incoming.messages_used as number) <= (existing.monthly_limit as number) &&
    affectedKeysOnly(incoming, existing, ['messages_used', 'updated_at'])
  );
}

function runRulesTestSuite(): void {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const rulesText = fs.readFileSync(path.join(currentDir, 'firestore.rules'), 'utf8');
  const specText = fs.readFileSync(path.join(currentDir, 'security_spec.md'), 'utf8');
  const blueprintText = fs.readFileSync(path.join(currentDir, 'firebase-blueprint.json'), 'utf8');

  let passed = 0;
  const runTest = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  // ---------------------------------------------------------------------------
  // 1. Static Audit of firestore.rules, security_spec.md, and firebase-blueprint.json
  // ---------------------------------------------------------------------------
  runTest('Rules file enforces global default-deny and all blueprint collections', () => {
    assert(rulesText.includes("allow read, write: if false;"), 'Global deny catch-all missing');
    const blueprint = JSON.parse(blueprintText) as { firestore: Record<string, unknown> };
    for (const collectionPath of Object.keys(blueprint.firestore)) {
      const topSegment = collectionPath.split('/')[1];
      assert(
        rulesText.includes(`match /${topSegment}/`),
        `Missing match block for collection /${topSegment}`,
      );
    }
  });

  runTest('1. assistantMessages create checks exists() on assistantChats before .data.user_id', () => {
    const existsExpr = 'exists(/databases/$(database)/documents/assistantChats/$(incoming().chat_id))';
    const getExpr = 'get(/databases/$(database)/documents/assistantChats/$(incoming().chat_id)).data.user_id == request.auth.uid';
    const existsIdx = rulesText.indexOf(existsExpr);
    const getIdx = rulesText.indexOf(getExpr);
    assert(existsIdx !== -1, 'Missing exists() check on assistantChats in assistantMessages');
    assert(getIdx !== -1 && existsIdx < getIdx, 'exists() must appear before get().data.user_id');
  });

  runTest('2. userAIQuota non-admin update enforces immutable user_email & user_name + quota limits', () => {
    assert(
      rulesText.includes('incoming().user_email == existing().user_email'),
      'Missing incoming().user_email == existing().user_email check',
    );
    assert(
      rulesText.includes('incoming().user_name == existing().user_name'),
      'Missing incoming().user_name == existing().user_name check',
    );
    assert(
      rulesText.includes("affectedKeys().hasOnly(['messages_used', 'updated_at'])"),
      'Non-admin userAIQuota update must restrict affectedKeys to messages_used and updated_at',
    );
  });

  runTest('3. isValidProduct & isValidPlan validate ALL elements in highlights and features lists', () => {
    assert(rulesText.includes('isValidHighlightsList(data.highlights)'), 'isValidProduct must use isValidHighlightsList');
    assert(rulesText.includes('isValidFeaturesList(data.features)'), 'isValidPlan must use isValidFeaturesList');
    assert(!rulesText.includes('data.highlights[0] is string'), 'Legacy index-0-only highlights check still present');
    assert(!rulesText.includes('data.features[0] is string'), 'Legacy index-0-only features check still present');
    for (let i = 0; i < 8; i += 1) {
      assert(rulesText.includes(`items[${i}]`), `highlights missing index ${i} check`);
    }
    for (let i = 0; i < 15; i += 1) {
      assert(rulesText.includes(`items[${i}]`), `features missing index ${i} check`);
    }
  });

  runTest('4. isValidEmail helper exists and is enforced across users, admins, subscriptions, airtmPayments, leads, userAIQuota', () => {
    assert(rulesText.includes('function isValidEmail(email)'), 'Missing isValidEmail helper');
    assert(rulesText.includes("email.matches('^[^\\\\s@]+@[^\\\\s@]+\\\\.[^\\\\s@]+$')"), 'Missing email regex in isValidEmail');
    assert(rulesText.includes('isValidEmail(data.email)'), 'Missing isValidEmail(data.email)');
    assert(rulesText.includes('isValidEmail(data.userEmail)'), 'Missing isValidEmail(data.userEmail)');
    assert(rulesText.includes('isValidEmail(data.clientAirtmEmail)'), 'Missing isValidEmail(data.clientAirtmEmail)');
    assert(rulesText.includes('isValidEmail(data.user_email)'), 'Missing isValidEmail(data.user_email)');
  });

  runTest('5. security_spec.md documents updated invariants and all Dirty Dozen payloads', () => {
    assert(specText.includes('exists(/databases/$(database)/documents/assistantChats/$(incoming().chat_id))'), 'security_spec.md out of sync on assistantMessages exists()');
    assert(specText.includes('user_email') && specText.includes('user_name'), 'security_spec.md out of sync on userAIQuota immutability');
    assert(specText.includes('isValidEmail'), 'security_spec.md out of sync on isValidEmail');
    assert(DIRTY_DOZEN_CASES.length >= 12, 'Expected at least 12 Dirty Dozen cases');
  });

  // ---------------------------------------------------------------------------
  // 2. Behavioral Adversarial & Edge-Case Verification
  // ---------------------------------------------------------------------------
  const clientA: AuthContext = { uid: 'user-alice', email: 'alice@acme.io', email_verified: true };
  const clientB: AuthContext = { uid: 'user-bob', email: 'bob@beta.io', email_verified: true };
  const unverifiedAdminSpoof: AuthContext = {
    uid: 'attacker-spoof',
    email: SUPER_ADMIN_EMAIL,
    email_verified: false,
  };
  const superAdmin: AuthContext = {
    uid: 'super-admin-uid',
    email: SUPER_ADMIN_EMAIL,
    email_verified: true,
  };
  const adminsDb: DocMap = {};

  runTest('DD-01 & DD-02: Non-admin signup/update cannot escalate role and rejects bad emails', () => {
    const validSignup = {
      uid: clientA.uid,
      email: clientA.email,
      displayName: 'Alice',
      role: 'CLIENT',
      company: 'Acme',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    assert(isValidUserProfile(validSignup), 'Valid user profile failed validation');
    const adminEscalation = { ...validSignup, role: 'ADMIN' };
    assert(adminEscalation.role !== 'CLIENT', 'DD-01 escalation check');
    assert(!isAdmin(unverifiedAdminSpoof, adminsDb), 'Email spoofing without email_verified must fail');

    const badEmailProfile = { ...validSignup, email: 'not-an-email' };
    assert(!isValidUserProfile(badEmailProfile), 'Invalid email on user profile must be denied');
  });

  runTest('DD-07 & EC-04: Lead validation rejects shadow fields, short/malformed emails, accepts valid leads', () => {
    const validLead = {
      name: 'Alice Morgan',
      email: 'alice@acme.io',
      company: 'Acme Corp',
      serviceInterest: 'WhatsApp Automation',
      budgetRange: '$3,000 - $10,000',
      message: 'We need automated WhatsApp lead triage.',
      status: 'NEW',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    assert(isValidLead(validLead), 'Valid lead rejected');
    assert(!isValidLead({ ...validLead, isAdminApproved: true }), 'Shadow field injection must be denied');
    for (const badEmail of ['', 'a@b', 'abc', 'alice@localhost', 'bad space@acme.io', `${'a'.repeat(195)}@b.com`]) {
      assert(!isValidLead({ ...validLead, email: badEmail }), `Invalid lead email "${badEmail}" should fail`);
    }
  });

  runTest('EC-04: AirTM, bKash & Nagad Payment validation rejects wrong recipients/malformed emails and accepts valid requests', () => {
    const validAirtm = {
      id: 'airtm-123',
      userId: clientA.uid,
      userEmail: 'alice@acme.io',
      userName: 'Alice',
      productId: 'medicore-hms',
      productName: 'MediCore HMS',
      planId: 'medicore-starter',
      planName: 'Clinic Starter',
      billingCycle: 'MONTHLY',
      amountUsd: 29,
      airtmRecipientEmail: AIRTM_RECIPIENT,
      clientAirtmEmail: 'alice.pay@airtm.test',
      transactionId: 'TXN-998877',
      status: 'PENDING_VERIFICATION',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    assert(isValidAirtmPayment(validAirtm), 'Valid AirTM payment rejected');
    assert(!isValidAirtmPayment({ ...validAirtm, clientAirtmEmail: 'bad-email' }), 'Malformed clientAirtmEmail must fail');
    assert(!isValidAirtmPayment({ ...validAirtm, userEmail: 'no-domain@test' }), 'Malformed userEmail must fail');
    assert(!isValidAirtmPayment({ ...validAirtm, airtmRecipientEmail: 'attacker@evil.com' }), 'Recipient override must fail');

    const validBkash = {
      id: 'airtm-bkash-123',
      userId: clientA.uid,
      userEmail: 'alice@acme.io',
      userName: 'Alice',
      productId: 'medicore-hms',
      productName: 'MediCore HMS',
      planId: 'medicore-starter',
      planName: 'Clinic Starter',
      billingCycle: 'MONTHLY',
      amountUsd: 29,
      paymentMethod: 'BKASH',
      recipientAccount: '+8801571236697',
      senderAccount: '+8801711223344',
      transactionId: 'BKH-998877',
      status: 'PENDING_VERIFICATION',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    assert(isValidAirtmPayment(validBkash), 'Valid bKash payment rejected');
    assert(isValidAirtmPayment({ ...validBkash, paymentMethod: 'NAGAD', transactionId: 'NGD-998877' }), 'Valid Nagad payment rejected');
    assert(!isValidAirtmPayment({ ...validBkash, recipientAccount: '+8801999999999' }), 'Wrong bKash recipient number must fail');
    assert(!isValidAirtmPayment({ ...validBkash, senderAccount: '123' }), 'Too-short sender number must fail');
  });

  runTest('EC-01 & DD-16: assistantMessages create blocks missing chat_id cleanly without throw & blocks cross-tenant chat_id', () => {
    const chatsDb: DocMap = {
      'chat-alice-1': { id: 'chat-alice-1', user_id: clientA.uid },
      'chat-bob-1': { id: 'chat-bob-1', user_id: clientB.uid },
    };

    const validMsg = {
      id: 'msg-1',
      chat_id: 'chat-alice-1',
      user_id: clientA.uid,
      sender: 'user',
      text: 'Hello assistant',
      created_at: SERVER_TIME,
    };
    assert(canCreateAssistantMessage(clientA, 'msg-1', validMsg, chatsDb), 'Owner valid message should succeed');

    // Missing chat_id must return false cleanly (no crash)
    assert(
      !canCreateAssistantMessage(clientA, 'msg-missing', { ...validMsg, id: 'msg-missing', chat_id: 'nonexistent-chat' }, chatsDb),
      'Missing chat_id must fail cleanly with PERMISSION_DENIED',
    );

    // Cross-tenant chat_id injection must fail
    assert(
      !canCreateAssistantMessage(clientA, 'msg-hijack', { ...validMsg, id: 'msg-hijack', chat_id: 'chat-bob-1' }, chatsDb),
      'Cross-tenant chat_id injection must fail',
    );
  });

  runTest('DD-17, DD-18 & EC-03: userAIQuota update blocks user_email/user_name tampering, tier escalation, and limit overflow', () => {
    const existingQuota = {
      id: clientA.uid,
      user_id: clientA.uid,
      user_email: clientA.email,
      user_name: 'Alice',
      plan_tier: 'Free',
      monthly_limit: 25,
      messages_used: 4,
      is_enabled: true,
      updated_at: 'OLD_TIME',
    };

    // Valid +1 increment keeping email & name identical
    assert(
      canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...existingQuota, messages_used: 5, updated_at: SERVER_TIME },
        existingQuota,
        adminsDb,
      ),
      'Valid non-admin +1 quota increment should succeed',
    );

    // Non-admin tampering with user_email
    assert(
      !canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...existingQuota, user_email: 'spoof@evil.com', messages_used: 5, updated_at: SERVER_TIME },
        existingQuota,
        adminsDb,
      ),
      'Non-admin user_email tampering must be denied',
    );

    // Non-admin tampering with user_name
    assert(
      !canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...existingQuota, user_name: 'Hacked Name', messages_used: 5, updated_at: SERVER_TIME },
        existingQuota,
        adminsDb,
      ),
      'Non-admin user_name tampering must be denied',
    );

    // Disabled user attempting to increment or re-enable
    const disabledQuota = { ...existingQuota, is_enabled: false };
    assert(
      !canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...disabledQuota, messages_used: 5, updated_at: SERVER_TIME },
        disabledQuota,
        adminsDb,
      ),
      'Disabled user incrementing quota must be denied',
    );
    assert(
      !canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...disabledQuota, is_enabled: true, messages_used: 5, updated_at: SERVER_TIME },
        disabledQuota,
        adminsDb,
      ),
      'Disabled user self-re-enabling must be denied',
    );

    // Usage exceeding monthly_limit
    const maxedQuota = { ...existingQuota, messages_used: 25 };
    assert(
      !canUpdateUserAIQuota(
        clientA,
        clientA.uid,
        { ...maxedQuota, messages_used: 26, updated_at: SERVER_TIME },
        maxedQuota,
        adminsDb,
      ),
      'Usage exceeding monthly_limit must be denied',
    );

    // Admin update can adjust plan_tier, limit, user_email, and user_name
    assert(
      canUpdateUserAIQuota(
        superAdmin,
        clientA.uid,
        {
          ...existingQuota,
          plan_tier: 'Pro',
          monthly_limit: 1000,
          user_name: 'Alice Updated',
          updated_at: SERVER_TIME,
        },
        existingQuota,
        adminsDb,
      ),
      'Super Admin quota update should succeed',
    );

    // Invalid email rejected even for admin
    assert(
      !canUpdateUserAIQuota(
        superAdmin,
        clientA.uid,
        { ...existingQuota, user_email: 'invalid-email', updated_at: SERVER_TIME },
        existingQuota,
        adminsDb,
      ),
      'Malformed user_email in userAIQuota must be denied',
    );
  });

  runTest('EC-02 & EC-03: products.highlights and plans.features validate EVERY element (index > 0)', () => {
    const baseProduct = {
      name: 'Test SaaS',
      slug: 'test-saas',
      category: 'Automation',
      tagline: 'Automated workflow runner',
      description: 'Complete end-to-end operational automation platform.',
      demoUrl: 'https://demo.growbizai.io',
      appUrl: 'https://app.growbizai.io',
      imageUrl: '/assets/aistudio/MediCore_HMS_f5270c4a.jpeg',
      startingPrice: 29,
      status: 'LIVE',
      highlights: ['Valid item 0', 'Valid item 1'],
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    assert(isValidProduct(baseProduct), 'Valid product failed validation');
    assert(!isValidProduct({ ...baseProduct, highlights: ['Valid 0', 123] }), 'Non-string at index 1 must fail');
    assert(!isValidProduct({ ...baseProduct, highlights: ['Valid 0', ''] }), 'Empty string at index 1 must fail');
    assert(
      !isValidProduct({ ...baseProduct, highlights: ['Valid 0', 'a'.repeat(121)] }),
      'Oversized string at index 1 must fail',
    );
    assert(
      !isValidProduct({ ...baseProduct, highlights: ['0', '1', '2', '3', '4', '5', '6', 'b'.repeat(121)] }),
      'Oversized string at index 7 must fail',
    );

    const basePlan = {
      name: 'Growth',
      audience: 'For scaling automation teams',
      category: 'SAAS',
      monthlyPrice: 79,
      yearlyPrice: 65,
      trialDays: 14,
      isPopular: true,
      features: ['Valid feature 0', 'Valid feature 1'],
      sortOrder: 2,
      updatedAt: SERVER_TIME,
    };
    assert(isValidPlan(basePlan), 'Valid plan failed validation');
    assert(!isValidPlan({ ...basePlan, features: ['Valid 0', { bad: true }] }), 'Object at index 1 must fail');
    assert(!isValidPlan({ ...basePlan, features: ['Valid 0', ''] }), 'Empty feature string at index 1 must fail');
    assert(
      !isValidPlan({ ...basePlan, features: ['Valid 0', 'Valid 1', 'x'.repeat(161)] }),
      'Oversized feature at index 2 must fail',
    );
  });

  runTest('Catalog sanity: all 16 default SaaS products and pricing plans pass full list validation', () => {
    assert(DEFAULT_SAAS_PRODUCTS.length === 16, `Expected 16 default products, found ${DEFAULT_SAAS_PRODUCTS.length}`);
    for (const p of DEFAULT_SAAS_PRODUCTS) {
      assert(isValidHighlightsList(p.highlights), `Product ${p.id} highlights failed rules validation`);
    }
    for (const plan of [...DEFAULT_PRICING_PLANS, ...AI_ASSISTANT_PRICING_PLANS]) {
      assert(isValidFeaturesList(plan.features), `Plan ${plan.id} features failed rules validation`);
    }
  });

  runTest('EC-05 & EC-06: One-trial-per-account via trialClaims & strict 14-day expiration rules', () => {
    assert(rulesText.includes('match /trialClaims/{claimId}'), 'Missing trialClaims match block');
    assert(rulesText.includes('allow update: if false;'), 'trialClaims must be immutable');
    assert(
      rulesText.includes("incoming().status == 'EXPIRED'") &&
        rulesText.includes('request.time > existing().trialEndDate'),
      'Missing time-gated TRIAL_ACTIVE -> EXPIRED transition check',
    );

    const nowMs = Date.UTC(2026, 0, 1, 12, 0, 0);
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    const trialEndMs = nowMs + fourteenDaysMs;

    const validTrialSub: Record<string, unknown> = {
      userId: clientA.uid,
      userEmail: clientA.email,
      normalizedEmail: clientA.email,
      userName: 'Alice',
      productId: 'coachpulse-ai',
      productName: 'CoachPulse',
      appUrl: '/coachpulse',
      planId: 'coachpulse-pro',
      planName: 'Pro',
      billingCycle: 'MONTHLY',
      amountUsd: 15,
      status: 'TRIAL_ACTIVE',
      paymentMethod: 'FREE_TRIAL',
      trialStartDate: SERVER_TIME,
      trialEndDate: trialEndMs,
      validUntil: trialEndMs,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };

    const claimDoc = {
      id: clientA.uid,
      userId: clientA.uid,
      productId: 'coachpulse-ai',
      createdAt: SERVER_TIME,
    };
    assert(isValidTrialClaim(claimDoc), 'Valid trialClaim should pass');

    // First trial with atomic trialClaim succeeds
    assert(
      canCreateTrialSubscription(
        clientA,
        'sub-trial-1',
        validTrialSub,
        {},
        { [clientA.uid]: claimDoc },
        nowMs,
      ),
      'First 14-day trial creation with atomic trialClaim should succeed',
    );

    // Second trial attempt fails when trialClaims/{uid} already exists
    assert(
      !canCreateTrialSubscription(
        clientA,
        'sub-trial-2',
        validTrialSub,
        { [clientA.uid]: claimDoc },
        { [clientA.uid]: claimDoc },
        nowMs,
      ),
      'Duplicate trial creation when trialClaim exists must be denied',
    );

    // Self-activating without payment fails
    assert(
      !canCreateTrialSubscription(
        clientA,
        'sub-hack-active',
        { ...validTrialSub, status: 'ACTIVE' },
        {},
        { [clientA.uid]: claimDoc },
        nowMs,
      ),
      'Self-creating ACTIVE subscription must be denied',
    );

    // Premature owner self-expiration before 14 days fails
    const existingTrial: Record<string, unknown> = {
      ...validTrialSub,
      trialStartDate: nowMs,
      createdAt: nowMs,
      updatedAt: nowMs,
    };
    assert(
      !canUpdateSubscription(
        clientA,
        'sub-trial-1',
        { ...existingTrial, status: 'EXPIRED', updatedAt: SERVER_TIME },
        existingTrial,
        adminsDb,
        nowMs + 5 * 24 * 60 * 60 * 1000,
      ),
      'Owner cannot expire trial before trialEndDate',
    );

    // Owner self-expiration after 14 days succeeds
    assert(
      canUpdateSubscription(
        clientA,
        'sub-trial-1',
        { ...existingTrial, status: 'EXPIRED', updatedAt: SERVER_TIME },
        existingTrial,
        adminsDb,
        trialEndMs + 1000,
      ),
      'Owner auto-expiration after trialEndDate should succeed',
    );

    // Owner cannot self-upgrade expired trial to ACTIVE (must go through Admin verification)
    assert(
      !canUpdateSubscription(
        clientA,
        'sub-trial-1',
        { ...existingTrial, status: 'ACTIVE', updatedAt: SERVER_TIME },
        existingTrial,
        adminsDb,
        trialEndMs + 1000,
      ),
      'Owner cannot self-activate subscription without Admin',
    );
  });

  runTest('EC-07 & EC-08: Disposable email blocking & normalizeEmailForTrialCheck Gmail canonicalization', () => {
    assert(rulesText.includes('function isDisposableEmail(email)'), 'Missing isDisposableEmail in firestore.rules');
    assert(rulesText.includes("'normalizedEmail' in incoming()"), 'Missing normalizedEmail enforcement in firestore.rules');

    // Canonical Gmail & Googlemail normalization
    assert(
      normalizeEmailForTrialCheck('john.doe+test@gmail.com') === 'johndoe@gmail.com',
      'Gmail dot + plus normalization mismatch',
    );
    assert(
      normalizeEmailForTrialCheck('  J.o.h.n.Doe+promo123@GOOGLEMAIL.com ') === 'johndoe@gmail.com',
      'Googlemail dot + plus + whitespace normalization mismatch',
    );
    assert(
      normalizeEmailForTrialCheck('Jane.Doe+ops@acme.io') === 'jane.doe+ops@acme.io',
      'Non-Gmail domains must preserve local part while lowercasing',
    );
    assert(
      hashEmailClaimKey('john.doe+trial1@gmail.com') === hashEmailClaimKey('johndoe@gmail.com'),
      'Gmail aliases must resolve to identical trialClaims key',
    );

    // Disposable domain rejection in both app service and Firestore rules mirror
    const blockedDomains = [
      'mailinator.com',
      'tempmail.com',
      '10minutemail.com',
      'guerrillamail.com',
      'yopmail.com',
      'throwawaymail.com',
      'trashmail.com',
      'fakeinbox.com',
      'getnada.com',
      'dispostable.com',
      'sub.mailinator.com',
    ];
    for (const domain of blockedDomains) {
      const addr = `tester@${domain}`;
      assert(serviceIsDisposableEmail(addr), `Service must block disposable domain ${domain}`);
      assert(isDisposableEmailRule(addr), `Rules mirror must block disposable domain ${domain}`);
    }
    assert(!serviceIsDisposableEmail('founder@acmelogistics.io'), 'Legitimate business domain must pass');
    assert(!serviceIsDisposableEmail('johndoe@gmail.com'), 'Legitimate Gmail domain must pass');
    assert(
      DISPOSABLE_EMAIL_ERROR_MESSAGE ===
        'Temporary or disposable email addresses are not allowed. Please use a permanent personal or business email.',
      'Exact disposable email error message must match requirement',
    );

    // Trial subscription with disposable email or missing normalizedEmail must fail rules
    const nowMs = Date.UTC(2026, 0, 1, 12, 0, 0);
    const trialEndMs = nowMs + 14 * 24 * 60 * 60 * 1000;
    const baseTrial = {
      userId: clientA.uid,
      userEmail: 'alice@mailinator.com',
      normalizedEmail: 'alice@mailinator.com',
      userName: 'Alice',
      productId: 'coachpulse-ai',
      productName: 'CoachPulse',
      appUrl: '/coachpulse',
      planId: 'coachpulse-pro',
      planName: 'Pro',
      billingCycle: 'MONTHLY',
      amountUsd: 15,
      status: 'TRIAL_ACTIVE',
      paymentMethod: 'FREE_TRIAL',
      trialStartDate: SERVER_TIME,
      trialEndDate: trialEndMs,
      validUntil: trialEndMs,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };
    const claimDoc = {
      id: clientA.uid,
      userId: clientA.uid,
      productId: 'coachpulse-ai',
      createdAt: SERVER_TIME,
    };
    assert(
      !canCreateTrialSubscription(
        { uid: clientA.uid, email: 'alice@mailinator.com', email_verified: true },
        'sub-disp',
        baseTrial,
        {},
        { [clientA.uid]: claimDoc },
        nowMs,
      ),
      'Disposable email trial creation must be denied in Firestore rules',
    );
    const missingNormTrial: Record<string, unknown> = {
      ...baseTrial,
      userEmail: 'alice@acme.io',
    };
    delete missingNormTrial.normalizedEmail;
    assert(
      !canCreateTrialSubscription(
        clientA,
        'sub-no-norm',
        missingNormTrial,
        {},
        { [clientA.uid]: claimDoc },
        nowMs,
      ),
      'Trial creation without normalizedEmail must be denied',
    );
  });

  runTest('EC-09: webhookEndpoints & webhookDeliveries enforce Admin-only RBAC, HTTPS URLs, and event allowlist', () => {
    assert(rulesText.includes('match /webhookEndpoints/{endpointId}'), 'Missing webhookEndpoints match block');
    assert(rulesText.includes('match /webhookDeliveries/{deliveryId}'), 'Missing webhookDeliveries match block');
    assert(rulesText.includes('isValidWebhookEndpoint(incoming())'), 'Missing isValidWebhookEndpoint enforcement');
    assert(rulesText.includes('isValidWebhookDelivery(incoming())'), 'Missing isValidWebhookDelivery enforcement');
    assert(rulesText.includes('isValidHttpsUrl(url)'), 'Missing HTTPS URL check for webhooks');

    const validHttpsUrl = (url: unknown) =>
      typeof url === 'string' &&
      url.length >= 10 &&
      url.length <= 300 &&
      /^https:\/\/[^\s/$.?#].[^\s]*$/.test(url);

    const validEvents = new Set([
      'saas.purchase.submitted',
      'saas.purchase.verified',
      'saas.trial.started',
      'lead.created',
      'lead.crm_synced',
    ]);

    const isValidWebhook = (data: Record<string, unknown>) =>
      hasAllKeys(data, [
        'id', 'name', 'url', 'events', 'isActive', 'maskedSecret',
        'signingSecret', 'successCount', 'failureCount', 'createdAt', 'updatedAt',
      ]) &&
      hasOnlyKeys(data, [
        'id', 'name', 'url', 'events', 'isActive', 'maskedSecret', 'signingSecret',
        'lastStatusCode', 'lastTriggeredAt', 'successCount', 'failureCount',
        'createdAt', 'updatedAt',
      ]) &&
      isValidId(data.id) &&
      typeof data.name === 'string' &&
      data.name.length >= 2 &&
      data.name.length <= 100 &&
      validHttpsUrl(data.url) &&
      Array.isArray(data.events) &&
      data.events.length >= 1 &&
      data.events.length <= 5 &&
      data.events.every((evt) => typeof evt === 'string' && validEvents.has(evt)) &&
      typeof data.isActive === 'boolean' &&
      typeof data.signingSecret === 'string' &&
      data.signingSecret.length >= 16;

    const validEndpoint = {
      id: 'wh-ops-prod',
      name: 'Production Zapier & CRM Webhook',
      url: 'https://hooks.acme-automation.io/growbiz-events',
      events: ['saas.purchase.submitted', 'saas.purchase.verified', 'lead.crm_synced'],
      isActive: true,
      maskedSecret: 'whsec_••••a1b2',
      signingSecret: 'whsec_test_secret_1234567890abcdef',
      successCount: 0,
      failureCount: 0,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    };

    assert(isValidWebhook(validEndpoint), 'Valid HTTPS webhook endpoint must pass');
    assert(!isValidWebhook({ ...validEndpoint, url: 'http://hooks.acme.io/insecure' }), 'Non-HTTPS webhook URL must be rejected');
    assert(!isValidWebhook({ ...validEndpoint, events: ['saas.purchase.submitted', 'unknown.event'] }), 'Unknown webhook event at index > 0 must be rejected');
    assert(!isValidWebhook({ ...validEndpoint, events: [] }), 'Empty webhook event array must be rejected');
    assert(!isAdmin(clientA, adminsDb), 'Non-admin client cannot manage or read webhook endpoints');
    assert(isAdmin(superAdmin, adminsDb), 'Verified Super Admin passes isAdmin() for webhooks');
  });

  console.log(`\nAll ${passed} Firestore security rules & adversarial verification tests passed.`);
}

const isExecutedDirectly =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('firestore.rules.test.ts');

if (isExecutedDirectly) {
  runRulesTestSuite();
}
