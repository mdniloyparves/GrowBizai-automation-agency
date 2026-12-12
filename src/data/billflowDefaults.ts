import type {
  BillFlowExpense,
  BillFlowInvoice,
  BillFlowPlan,
  BillFlowWorkspaceState,
  CurrencyCode,
  ExpenseCategory,
} from '../types/billflow';

export const BILLFLOW_STORAGE_KEY = 'growbizai_billflow_workspace_v1';

export const CURRENCY_RATES_TO_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.72,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Software',
  'Travel',
  'Office Supplies',
  'Meals',
  'Utilities',
];

export const BILLFLOW_PLANS: BillFlowPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    monthlyPrice: 0,
    yearlyPrice: 0,
    invoicesLimit: 5,
    scansLimit: 10,
    tagline: 'For solo freelancers automating early bookkeeping.',
    features: [
      'Up to 5 invoices/month',
      '10 AI receipt scans/month',
      'Basic expense dashboard',
      'Single user',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPrice: 19,
    yearlyPrice: 15, // ~20% yearly discount
    invoicesLimit: -1,
    scansLimit: 200,
    badge: 'Most Popular',
    tagline: 'For active agencies managing recurring client billing.',
    features: [
      'Unlimited invoices',
      '200 AI receipt scans/month',
      'Automated payment reminders',
      'Custom branding & PDF export',
      'Multi-currency support',
      'Tax summary reports',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    monthlyPrice: 49,
    yearlyPrice: 39, // ~20% yearly discount
    invoicesLimit: -1,
    scansLimit: -1,
    tagline: 'For finance teams needing forecasting and team controls.',
    features: [
      'Everything in Pro',
      'Unlimited AI receipt scans',
      'Up to 10 team members with role-based access',
      'AI Financial Forecasting & anomaly detection',
      'Priority 24/7 support & API access',
    ],
  },
];

export const SAMPLE_RECEIPT_PRESETS = [
  {
    id: 'aws-cloud',
    label: 'AWS Cloud Billing Receipt',
    text: `Amazon Web Services, Inc.
Invoice #AWS-2026-88412
Date: 2026-12-03
Description: EC2 Production Cluster + S3 Backups
Subtotal: $182.00 USD
Estimated Tax (8%): $14.56 USD
Total Paid: $196.56 USD
Payment Method: Corporate Visa **** 4821`,
  },
  {
    id: 'delta-travel',
    label: 'Delta Air Lines Flight Receipt',
    text: `DELTA AIR LINES RECEIPT
Passenger: Alex Morgan
Issue Date: 2026-12-01
Route: JFK -> ORD (Client Summit)
Airfare Base: $348.00 USD
Federal & Airport Taxes: $46.20 USD
Total Charged: $394.20 USD`,
  },
  {
    id: 'wework-utilities',
    label: 'Workspace Fiber & Utilities Receipt',
    text: `CloudOffice Co-Working & Fiber Internet
Receipt No: CO-9921
Billing Date: 2026-12-05
Service: Dedicated Fiber Broadband & Suite Power
Amount: £145.00 GBP
VAT (20%): £29.00 GBP
Total: £174.00 GBP`,
  },
];

export const INITIAL_BILLFLOW_INVOICES: BillFlowInvoice[] = [
  {
    id: 'inv-1001',
    invoiceNumber: 'INV-2026-101',
    clientName: 'Crescent Diagnostic Center',
    clientEmail: 'billing@crescentcare.example.com',
    currency: 'USD',
    issueDate: '2026-11-12',
    dueDate: '2026-11-26',
    status: 'Paid',
    taxRate: 5,
    discountAmount: 0,
    items: [
      { id: 'li-1', description: 'AI Patient Triage Automation Setup', quantity: 1, unitPrice: 2800 },
      { id: 'li-2', description: 'Monthly Cloud & WhatsApp Routing', quantity: 1, unitPrice: 450 },
    ],
    notes: 'Paid via ACH transfer.',
  },
  {
    id: 'inv-1002',
    invoiceNumber: 'INV-2026-102',
    clientName: 'Nordic Fleet Leasing AB',
    clientEmail: 'ap@nordicfleet.example.com',
    currency: 'EUR',
    issueDate: '2026-11-20',
    dueDate: '2026-12-04',
    status: 'Paid',
    taxRate: 0,
    discountAmount: 150,
    items: [
      { id: 'li-3', description: 'CRM Lead Scoring Pipeline Engineering', quantity: 24, unitPrice: 120 },
      { id: 'li-4', description: 'QA & Load Testing Suite', quantity: 1, unitPrice: 600 },
    ],
    notes: 'Reverse-charge EU B2B invoice.',
  },
  {
    id: 'inv-1003',
    invoiceNumber: 'INV-2026-103',
    clientName: 'Harborview Realty Group',
    clientEmail: 'accounts@harborview.example.com',
    currency: 'USD',
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    status: 'Pending',
    taxRate: 8,
    discountAmount: 0,
    items: [
      { id: 'li-5', description: '24/7 AI Listing Concierge Deployment', quantity: 1, unitPrice: 1950 },
      { id: 'li-6', description: 'Custom Prompt & Knowledge Grounding', quantity: 6, unitPrice: 95 },
    ],
    notes: 'Net 14 payment terms.',
  },
  {
    id: 'inv-1004',
    invoiceNumber: 'INV-2026-104',
    clientName: 'Bayside Freight Logistics',
    clientEmail: 'finance@baysidefreight.example.com',
    currency: 'USD',
    issueDate: '2026-11-02',
    dueDate: '2026-11-16',
    status: 'Overdue',
    taxRate: 6,
    discountAmount: 100,
    items: [
      { id: 'li-7', description: 'Automated Invoice Reconciliation Worker', quantity: 1, unitPrice: 1600 },
    ],
    notes: 'Reminder queued for client AP team.',
  },
  {
    id: 'inv-1005',
    invoiceNumber: 'INV-2026-105',
    clientName: 'Veloce Skincare UK',
    clientEmail: 'payables@veloceskincare.example.com',
    currency: 'GBP',
    issueDate: '2026-12-04',
    dueDate: '2026-12-18',
    status: 'Pending',
    taxRate: 10,
    discountAmount: 0,
    items: [
      { id: 'li-8', description: 'E-Commerce Content Studio Integration', quantity: 1, unitPrice: 1400 },
    ],
  },
];

export const INITIAL_BILLFLOW_EXPENSES: BillFlowExpense[] = [
  {
    id: 'exp-201',
    vendor: 'Google Cloud & Gemini API',
    date: '2026-12-02',
    totalAmount: 312.4,
    taxAmount: 24.9,
    currency: 'USD',
    category: 'Software',
    source: 'AI Scan',
  },
  {
    id: 'exp-202',
    vendor: 'Cloudflare Workers & Zero Trust',
    date: '2026-11-28',
    totalAmount: 145.0,
    taxAmount: 11.6,
    currency: 'USD',
    category: 'Software',
    source: 'AI Scan',
  },
  {
    id: 'exp-203',
    vendor: 'United Airlines Business Travel',
    date: '2026-11-18',
    totalAmount: 486.5,
    taxAmount: 52.1,
    currency: 'USD',
    category: 'Travel',
    source: 'AI Scan',
  },
  {
    id: 'exp-204',
    vendor: 'Apple Store Corporate Hardware',
    date: '2026-11-14',
    totalAmount: 289.0,
    taxAmount: 23.12,
    currency: 'USD',
    category: 'Office Supplies',
    source: 'Manual',
  },
  {
    id: 'exp-205',
    vendor: 'Blue Bottle Client Workshop Lunch',
    date: '2026-12-03',
    totalAmount: 94.8,
    taxAmount: 8.2,
    currency: 'USD',
    category: 'Meals',
    source: 'AI Scan',
  },
  {
    id: 'exp-206',
    vendor: 'Metro Fiber & Studio Power',
    date: '2026-12-01',
    totalAmount: 215.0,
    taxAmount: 17.2,
    currency: 'USD',
    category: 'Utilities',
    source: 'Manual',
  },
];

export const INITIAL_BILLFLOW_STATE: BillFlowWorkspaceState = {
  activePlanId: 'starter',
  billingCycle: 'MONTHLY',
  invoices: INITIAL_BILLFLOW_INVOICES,
  expenses: INITIAL_BILLFLOW_EXPENSES,
  scansUsedThisMonth: 4,
  insights: null,
};

export function calculateInvoiceSubtotal(invoice: BillFlowInvoice): number {
  return invoice.items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unitPrice),
    0,
  );
}

export function calculateInvoiceTotal(invoice: BillFlowInvoice): number {
  const subtotal = calculateInvoiceSubtotal(invoice);
  const taxableBase = Math.max(0, subtotal - Math.max(0, invoice.discountAmount));
  const tax = taxableBase * (Math.max(0, invoice.taxRate) / 100);
  return taxableBase + tax;
}

export function toUsd(amount: number, currency: CurrencyCode): number {
  return amount * (CURRENCY_RATES_TO_USD[currency] ?? 1);
}
