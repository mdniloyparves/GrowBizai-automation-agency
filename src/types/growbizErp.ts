export type ErpRole = 'Super Admin' | 'Company Admin' | 'Staff';
export type ErpTheme = 'light' | 'dark';
export type ErpNavPage =
  | 'dashboard'
  | 'inventory'
  | 'sales'
  | 'expenses'
  | 'hr-payroll'
  | 'settings'
  | 'super-admin';

export type ErpPlanTier = 'Starter' | 'Business' | 'Enterprise';
export type ErpTenantStatus = 'Active' | 'Suspended';
export type ErpBillingStatus = 'Trialing' | 'Paid';
export type ErpPaymentMethod = 'bKash' | 'Nagad' | 'Bank' | 'AirTM';

export interface ErpSubscriptionPlan {
  tier: ErpPlanTier;
  name: string;
  monthlyPrice: number;
  trialDays: number;
  tagline: string;
  popular?: boolean;
  features: string[];
}

export interface ErpUpgradeRequest {
  id: string;
  tenant_id: string;
  companyName: string;
  requestedPlan: ErpPlanTier;
  amountUsd: number;
  paymentMethod: ErpPaymentMethod;
  transactionId: string;
  senderNote?: string;
  requestedBy: string;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface ErpCompanyTenant {
  tenant_id: string;
  name: string;
  industry: string;
  country: string;
  currency: 'USD' | 'EUR' | 'GBP';
  currencySymbol: '$' | '€' | '£';
  taxId: string;
  fiscalYearStart: string;
  planTier: ErpPlanTier;
  monthlyPrice: number;
  billingStatus: ErpBillingStatus;
  trialEndsAt: string;
  status: ErpTenantStatus;
  ownerEmail: string;
  createdAt: string;
}

export interface ErpTeamMember {
  id: string;
  tenant_id: string;
  name: string;
  email: string;
  role: 'Company Admin' | 'Staff';
  department: string;
  status: 'Active' | 'Invited';
}

export interface ErpInventoryItem {
  id: string;
  tenant_id: string;
  sku: string;
  name: string;
  category: string;
  warehouseBin: string;
  unitCost: number;
  sellingPrice: number;
  stockQty: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface ErpInvoiceLineItem {
  sku: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface ErpSalesInvoice {
  id: string;
  tenant_id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  issueDate: string;
  dueDate: string;
  items: ErpInvoiceLineItem[];
  subtotal?: number;
  taxRate?: number;
  taxAmount?: number;
  discountAmount?: number;
  totalAmount: number;
  status: 'Paid' | 'Due' | 'Pending' | 'Overdue';
}

export type ErpExpenseCategory =
  | 'Inventory Restock'
  | 'Logistics & Freight'
  | 'Software & Cloud'
  | 'Facilities & Utilities'
  | 'Marketing';

export interface ErpExpense {
  id: string;
  tenant_id: string;
  reference: string;
  vendor: string;
  category: ErpExpenseCategory;
  date: string;
  amount: number;
  notes?: string;
  status: 'Approved' | 'Pending';
  submittedBy: string;
}

export interface ErpEmployeePayroll {
  id: string;
  tenant_id: string;
  employeeCode: string;
  name: string;
  department: string;
  jobTitle: string;
  baseSalary: number;
  bonus: number;
  deductions: number;
  payStatus: 'Paid' | 'Scheduled';
  lastPaidDate?: string;
}

export interface GrowBizErpState {
  theme: ErpTheme;
  role: ErpRole;
  activeTenantId: string;
  activeStaffEmail: string;
  tenants: ErpCompanyTenant[];
  teamMembers: ErpTeamMember[];
  inventory: ErpInventoryItem[];
  invoices: ErpSalesInvoice[];
  expenses: ErpExpense[];
  payroll: ErpEmployeePayroll[];
  upgradeRequests: ErpUpgradeRequest[];
}
