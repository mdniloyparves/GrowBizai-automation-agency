export type BillFlowTab =
  | 'landing'
  | 'dashboard'
  | 'invoices'
  | 'scanner'
  | 'reports'
  | 'billing';

export type BillFlowPlanId = 'starter' | 'pro' | 'business';

export type BillFlowBillingCycle = 'MONTHLY' | 'YEARLY';

export type InvoiceStatus = 'Paid' | 'Pending' | 'Overdue';

export type ExpenseCategory =
  | 'Software'
  | 'Travel'
  | 'Office Supplies'
  | 'Meals'
  | 'Utilities';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD';

export interface BillFlowPlan {
  id: BillFlowPlanId;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number; // 20% discount
  invoicesLimit: number; // -1 = Unlimited
  scansLimit: number; // -1 = Unlimited
  badge?: string;
  tagline: string;
  features: string[];
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface BillFlowInvoice {
  id: string;
  invoiceNumber: string;
  clientName: string;
  clientEmail: string;
  currency: CurrencyCode;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  taxRate: number;
  discountAmount: number;
  items: InvoiceLineItem[];
  notes?: string;
}

export interface BillFlowExpense {
  id: string;
  vendor: string;
  date: string;
  totalAmount: number;
  taxAmount: number;
  currency: CurrencyCode;
  category: ExpenseCategory;
  source: 'AI Scan' | 'Manual';
  notes?: string;
}

export interface BillFlowInsights {
  summary: string;
  cashflowForecast: string;
  taxTip: string;
  anomalyAlert: string;
  generatedAt: string;
}

export interface BillFlowWorkspaceState {
  activePlanId: BillFlowPlanId;
  billingCycle: BillFlowBillingCycle;
  invoices: BillFlowInvoice[];
  expenses: BillFlowExpense[];
  scansUsedThisMonth: number;
  insights: BillFlowInsights | null;
}
