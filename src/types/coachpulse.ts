export type CoachPulsePlanId = 'starter' | 'pro' | 'academy';
export type CoachPulseBillingCycle = 'monthly' | 'yearly';
export type CoachPulseTheme = 'light' | 'dark';
export type CoachPulseRole = 'Admin' | 'Student / Guardian';

export type CoachPulseViewMode =
  | 'landing'
  | 'admin-overview'
  | 'admin-batches'
  | 'admin-students'
  | 'admin-attendance'
  | 'admin-exams'
  | 'admin-fees'
  | 'admin-payouts'
  | 'student-portal';

export type CoachPulseGateway = 'bKash' | 'Nagad' | 'AirTM' | 'Cash';
export type CoachPulseAlertChannel = 'SMS' | 'WhatsApp' | 'Email';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type InvoiceStatus = 'Paid' | 'Partial' | 'Due';
export type PayoutModel = 'Fixed Salary' | 'Per-Class Commission' | 'Hybrid';

export interface CoachPulsePlanSpec {
  id: CoachPulsePlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  yearlyPrice: number;
  studentLimit: number | null; // null = unlimited
  isPopular: boolean;
  features: string[];
}

export interface CoachingTenant {
  id: string;
  name: string;
  tagline: string;
  branches: string[];
  activeBranch: string;
  currencySymbol: string;
  currencyCode: string;
  planId: CoachPulsePlanId;
  billingCycle: CoachPulseBillingCycle;
  trialEndsAt: string;
  adminEmail: string;
  phone: string;
  address: string;
}

export interface CoachTeacher {
  id: string;
  name: string;
  subject: string;
  email: string;
  phone: string;
  payoutModel: PayoutModel;
  baseSalary: number;
  perClassRate: number;
  classesTakenThisMonth: number;
  daysPresentThisMonth: number;
  payoutStatus: 'Pending' | 'Paid';
  lastPaidDate?: string;
}

export interface CoachBatch {
  id: string;
  name: string;
  courseTrack: string;
  branch: string;
  instructorId: string;
  scheduleDays: string;
  timeSlot: string;
  room: string;
  capacity: number;
  feeType: 'Monthly Tuition' | 'Course Fee';
  defaultFee: number;
  nextSessionLabel: string;
}

export interface CoachStudent {
  id: string;
  studentCode: string;
  name: string;
  batchId: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  monthlyFee: number;
  admissionDate: string;
  status: 'Active' | 'Paused';
}

export interface AttendanceRecord {
  id: string;
  date: string;
  batchId: string;
  studentId: string;
  status: AttendanceStatus;
  alertSent?: boolean;
  alertChannel?: CoachPulseAlertChannel;
  alertSentAt?: string;
}

export interface ModelTest {
  id: string;
  title: string;
  subject: string;
  batchId: string;
  date: string;
  totalMarks: number;
  passMarks: number;
  resultsPublished: boolean;
  marksByStudentId: Record<string, number>;
}

export interface FeePaymentEntry {
  id: string;
  paidAt: string;
  amount: number;
  gateway: CoachPulseGateway;
  reference: string;
}

export interface FeeInvoice {
  id: string;
  receiptNo: string;
  studentId: string;
  batchId: string;
  billingLabel: string;
  feeType: 'Monthly Tuition' | 'Course Fee';
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: InvoiceStatus;
  payments: FeePaymentEntry[];
}

export interface StudyMaterial {
  id: string;
  title: string;
  batchId: string;
  subject: string;
  uploadedBy: string;
  uploadedAt: string;
  fileSize: string;
  summary: string;
  contentBody: string;
}

export interface NotificationDispatchLog {
  id: string;
  type: 'Absent Alert' | 'Exam Result' | 'Fee Reminder';
  channel: CoachPulseAlertChannel;
  recipientName: string;
  recipientContact: string;
  studentName: string;
  messagePreview: string;
  sentAt: string;
}

export interface GatewayIntegrationState {
  provider: 'bKash' | 'Nagad' | 'AirTM';
  enabled: boolean;
  mode: 'Sandbox' | 'Live';
  merchantLabel: string;
  webhookStatus: 'Verified' | 'Ready';
}

export interface CoachPulseWorkspaceState {
  theme: CoachPulseTheme;
  role: CoachPulseRole;
  billingCycle: CoachPulseBillingCycle;
  tenants: CoachingTenant[];
  activeTenantId: string;
  selectedStudentId: string;
  teachers: CoachTeacher[];
  batches: CoachBatch[];
  students: CoachStudent[];
  attendance: AttendanceRecord[];
  modelTests: ModelTest[];
  invoices: FeeInvoice[];
  studyMaterials: StudyMaterial[];
  alertLogs: NotificationDispatchLog[];
  gateways: GatewayIntegrationState[];
}
