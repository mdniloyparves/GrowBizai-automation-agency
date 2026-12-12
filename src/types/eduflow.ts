export type EduFlowTab =
  | 'landing'
  | 'super-admin'
  | 'school-admin'
  | 'teacher'
  | 'student-parent';

export type EduFlowRole =
  | 'Super Admin'
  | 'School Admin'
  | 'Teacher'
  | 'Student / Parent';

export type EduFlowPlanId = 'starter' | 'growth' | 'enterprise';

export type EduFlowBillingCycle = 'monthly' | 'yearly';

export type PaymentGatewayProvider = 'AirTM' | 'bKash' | 'Nagad';

export type TenantSubscriptionStatus =
  | 'Active'
  | 'Trialing'
  | 'Past Due'
  | 'Suspended';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'SGD';

export type AttendanceMark = 'Present' | 'Absent' | 'Late';

export type TuitionStatus = 'Paid' | 'Pending' | 'Overdue';

export interface EduFlowPlan {
  id: EduFlowPlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  yearlyPrice: number;
  maxStudents: number | null;
  isPopular?: boolean;
  features: string[];
}

export interface SchoolTenant {
  id: string;
  name: string;
  country: string;
  currency: CurrencyCode;
  timezone: string;
  academicYear: string;
  customDomain: string;
  planId: EduFlowPlanId;
  billingCycle: EduFlowBillingCycle;
  gateway: PaymentGatewayProvider;
  subscriptionStatus: TenantSubscriptionStatus;
  nextRenewalDate: string;
  enrolledCount: number;
  adminEmail: string;
}

export interface CourseGrade {
  courseCode: string;
  courseName: string;
  teacher: string;
  score: number;
  credits: number;
}

export interface EduFlowStudent {
  id: string;
  tenantId: string;
  name: string;
  gradeLevel: string;
  email: string;
  parentName: string;
  parentEmail: string;
  attendanceToday: AttendanceMark;
  courses: CourseGrade[];
}

export interface EduFlowStaff {
  id: string;
  tenantId: string;
  name: string;
  role: string;
  department: string;
  email: string;
  status: 'Active' | 'On Leave';
}

export interface EduFlowAssignment {
  id: string;
  tenantId: string;
  title: string;
  courseName: string;
  dueDate: string;
  submissionsCount: number;
}

export interface ClassScheduleSlot {
  id: string;
  day: string;
  time: string;
  courseName: string;
  room: string;
  instructor: string;
}

export interface TuitionInvoice {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  parentEmail: string;
  monthLabel: string;
  amount: number;
  currency: CurrencyCode;
  dueDate: string;
  status: TuitionStatus;
  receiptSentAt?: string;
}

export interface GatewayWebhookConfig {
  provider: PaymentGatewayProvider;
  enabled: boolean;
  applePayEnabled: boolean;
  webhookUrl: string;
  lastEventStatus: string;
}

export interface EduFlowWorkspaceState {
  theme: 'light' | 'dark';
  agencyBrandName: string;
  activeRole: EduFlowRole;
  activeTenantId: string;
  billingCycle: EduFlowBillingCycle;
  tenants: SchoolTenant[];
  students: EduFlowStudent[];
  staff: EduFlowStaff[];
  assignments: EduFlowAssignment[];
  schedule: ClassScheduleSlot[];
  tuitionInvoices: TuitionInvoice[];
  gateways: GatewayWebhookConfig[];
  gdprConsentAccepted: boolean;
}
