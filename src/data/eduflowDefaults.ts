import type {
  ClassScheduleSlot,
  CourseGrade,
  CurrencyCode,
  EduFlowAssignment,
  EduFlowPlan,
  EduFlowStaff,
  EduFlowStudent,
  EduFlowWorkspaceState,
  SchoolTenant,
  TuitionInvoice,
} from '../types/eduflow';

export const EDUFLOW_STORAGE_KEY = 'growbizai_eduflow_workspace_v1';

export const EDUFLOW_PRODUCT_IMAGE =
  '/src/assets/images/product_eduflow_saas_1796662205289.jpg';
export const EDUFLOW_CAMPUS_IMAGE =
  '/src/assets/images/eduflow_international_campus_1796662205656.jpg';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; rateFromUsd: number }> = {
  USD: { symbol: '$', rateFromUsd: 1 },
  EUR: { symbol: '€', rateFromUsd: 0.92 },
  GBP: { symbol: '£', rateFromUsd: 0.79 },
  CAD: { symbol: 'CA$', rateFromUsd: 1.38 },
  AUD: { symbol: 'A$', rateFromUsd: 1.52 },
  SGD: { symbol: 'S$', rateFromUsd: 1.34 },
};

export const EDUFLOW_PLANS: EduFlowPlan[] = [
  {
    id: 'starter',
    name: 'Starter Plan',
    audience: 'For emerging private schools, academies & tutoring institutes',
    monthlyPrice: 39,
    yearlyPrice: 31,
    maxStudents: 200,
    features: [
      'Up to 200 students',
      'Basic daily attendance tracking',
      'Recurring USD/local fee invoicing',
      'Standard email support & CSV exports',
    ],
  },
  {
    id: 'growth',
    name: 'Growth Plan',
    audience: 'For international K-12 academies & growing colleges',
    monthlyPrice: 99,
    yearlyPrice: 79,
    maxStudents: 1000,
    isPopular: true,
    features: [
      'Up to 1,000 students',
      'Automated exam & 4.0 GPA generator',
      'Dedicated Student & Parent portal',
      'Automated payment reminders & receipts',
      'PDF report cards & AirTM / bKash / Nagad checkout',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise Plan',
    audience: 'For university networks & multi-campus school groups',
    monthlyPrice: 149,
    yearlyPrice: 119,
    maxStudents: null,
    features: [
      'Unlimited students & campuses',
      'Custom domain white-labeling',
      'REST API & webhook access',
      'Priority 24/7 engineering support',
      'GDPR DPA & custom data residency',
    ],
  },
];

export const INITIAL_EDUFLOW_TENANTS: SchoolTenant[] = [
  {
    id: 'tenant-oakridge',
    name: 'Oakridge International Academy',
    country: 'United States',
    currency: 'USD',
    timezone: 'America/New_York',
    academicYear: '2026–2027',
    customDomain: 'portal.oakridgeacademy.edu',
    planId: 'growth',
    billingCycle: 'monthly',
    gateway: 'AirTM',
    subscriptionStatus: 'Active',
    nextRenewalDate: '2027-01-01',
    enrolledCount: 642,
    adminEmail: 'bursar@oakridgeacademy.edu',
  },
  {
    id: 'tenant-stjude',
    name: 'St. Jude British School',
    country: 'United Kingdom',
    currency: 'GBP',
    timezone: 'Europe/London',
    academicYear: '2026–2027',
    customDomain: 'sis.stjudelondon.ac.uk',
    planId: 'enterprise',
    billingCycle: 'yearly',
    gateway: 'bKash',
    subscriptionStatus: 'Active',
    nextRenewalDate: '2027-06-15',
    enrolledCount: 1180,
    adminEmail: 'finance@stjudelondon.ac.uk',
  },
  {
    id: 'tenant-nordic',
    name: 'Nordic Prep Helsinki',
    country: 'Finland',
    currency: 'EUR',
    timezone: 'Europe/Helsinki',
    academicYear: '2026–2027',
    customDomain: 'eduflow.nordicprep.fi',
    planId: 'growth',
    billingCycle: 'monthly',
    gateway: 'Nagad',
    subscriptionStatus: 'Trialing',
    nextRenewalDate: '2026-12-21',
    enrolledCount: 310,
    adminEmail: 'admin@nordicprep.fi',
  },
  {
    id: 'tenant-maple',
    name: 'Maple Leaf Collegiate',
    country: 'Canada',
    currency: 'CAD',
    timezone: 'America/Toronto',
    academicYear: '2026–2027',
    customDomain: 'campus.mapleleafcol.ca',
    planId: 'starter',
    billingCycle: 'monthly',
    gateway: 'AirTM',
    subscriptionStatus: 'Active',
    nextRenewalDate: '2027-01-04',
    enrolledCount: 175,
    adminEmail: 'registrar@mapleleafcol.ca',
  },
];

function makeCourses(math: number, lit: number, bio: number, econ: number): CourseGrade[] {
  return [
    { courseCode: 'MATH-301', courseName: 'IB Mathematics HL', teacher: 'Dr. Clara Lindqvist', score: math, credits: 4 },
    { courseCode: 'ENG-204', courseName: 'World Literature', teacher: 'Prof. Julian Vance', score: lit, credits: 3 },
    { courseCode: 'BIO-210', courseName: 'Molecular Biology', teacher: 'Dr. Kenji Sato', score: bio, credits: 4 },
    { courseCode: 'ECON-115', courseName: 'Global Economics', teacher: 'Elena Rostova', score: econ, credits: 3 },
  ];
}

export const INITIAL_EDUFLOW_STUDENTS: EduFlowStudent[] = [
  { id: 'stu-01', tenantId: 'tenant-oakridge', name: 'Aiden Thompson', gradeLevel: 'Grade 11', email: 'aiden.t@oakridgeacademy.edu', parentName: 'Claire Thompson', parentEmail: 'claire.thompson@example.com', attendanceToday: 'Present', courses: makeCourses(94, 91, 89, 93) },
  { id: 'stu-02', tenantId: 'tenant-oakridge', name: 'Sophia Chen', gradeLevel: 'Grade 12', email: 'sophia.c@oakridgeacademy.edu', parentName: 'Wei Chen', parentEmail: 'wei.chen@example.com', attendanceToday: 'Present', courses: makeCourses(97, 95, 96, 92) },
  { id: 'stu-03', tenantId: 'tenant-oakridge', name: 'Lucas Lindholm', gradeLevel: 'Grade 10', email: 'lucas.l@oakridgeacademy.edu', parentName: 'Henrik Lindholm', parentEmail: 'henrik.l@example.com', attendanceToday: 'Late', courses: makeCourses(86, 88, 84, 90) },
  { id: 'stu-04', tenantId: 'tenant-oakridge', name: 'Amara Okafor', gradeLevel: 'Grade 11', email: 'amara.o@oakridgeacademy.edu', parentName: 'Ngozi Okafor', parentEmail: 'ngozi.okafor@example.com', attendanceToday: 'Present', courses: makeCourses(92, 94, 91, 89) },
  { id: 'stu-05', tenantId: 'tenant-oakridge', name: 'Mateo Silva', gradeLevel: 'Grade 12', email: 'mateo.s@oakridgeacademy.edu', parentName: 'Carlos Silva', parentEmail: 'carlos.silva@example.com', attendanceToday: 'Present', courses: makeCourses(88, 85, 90, 91) },
  { id: 'stu-06', tenantId: 'tenant-oakridge', name: 'Hannah Al-Mansoor', gradeLevel: 'Grade 11', email: 'hannah.m@oakridgeacademy.edu', parentName: 'Tariq Al-Mansoor', parentEmail: 'tariq.m@example.com', attendanceToday: 'Present', courses: makeCourses(95, 92, 94, 96) },
  { id: 'stu-07', tenantId: 'tenant-oakridge', name: 'Noah Goldstein', gradeLevel: 'Grade 10', email: 'noah.g@oakridgeacademy.edu', parentName: 'Rachel Goldstein', parentEmail: 'rachel.g@example.com', attendanceToday: 'Absent', courses: makeCourses(81, 84, 79, 85) },
  { id: 'stu-08', tenantId: 'tenant-oakridge', name: 'Priya Nair', gradeLevel: 'Grade 12', email: 'priya.n@oakridgeacademy.edu', parentName: 'Vikram Nair', parentEmail: 'vikram.nair@example.com', attendanceToday: 'Present', courses: makeCourses(96, 93, 95, 94) },
  { id: 'stu-09', tenantId: 'tenant-oakridge', name: 'Oliver Wright', gradeLevel: 'Grade 10', email: 'oliver.w@oakridgeacademy.edu', parentName: 'Emma Wright', parentEmail: 'emma.wright@example.com', attendanceToday: 'Present', courses: makeCourses(84, 89, 82, 87) },
  { id: 'stu-10', tenantId: 'tenant-oakridge', name: 'Chloe Dubois', gradeLevel: 'Grade 11', email: 'chloe.d@oakridgeacademy.edu', parentName: 'Marc Dubois', parentEmail: 'marc.dubois@example.com', attendanceToday: 'Present', courses: makeCourses(90, 96, 88, 91) },
  { id: 'stu-11', tenantId: 'tenant-oakridge', name: 'Ethan Park', gradeLevel: 'Grade 12', email: 'ethan.p@oakridgeacademy.edu', parentName: 'Min-Jae Park', parentEmail: 'minjae.park@example.com', attendanceToday: 'Present', courses: makeCourses(93, 87, 92, 95) },
  { id: 'stu-12', tenantId: 'tenant-oakridge', name: 'Isabella Rossi', gradeLevel: 'Grade 10', email: 'isabella.r@oakridgeacademy.edu', parentName: 'Marco Rossi', parentEmail: 'marco.rossi@example.com', attendanceToday: 'Present', courses: makeCourses(87, 91, 85, 88) },
  { id: 'stu-13', tenantId: 'tenant-oakridge', name: 'Liam Murphy', gradeLevel: 'Grade 11', email: 'liam.m@oakridgeacademy.edu', parentName: 'Fiona Murphy', parentEmail: 'fiona.murphy@example.com', attendanceToday: 'Late', courses: makeCourses(79, 83, 81, 80) },
  { id: 'stu-14', tenantId: 'tenant-oakridge', name: 'Zara Kovács', gradeLevel: 'Grade 12', email: 'zara.k@oakridgeacademy.edu', parentName: 'Gábor Kovács', parentEmail: 'gabor.k@example.com', attendanceToday: 'Present', courses: makeCourses(95, 94, 93, 92) },
  { id: 'stu-15', tenantId: 'tenant-oakridge', name: 'Daniel Kim', gradeLevel: 'Grade 10', email: 'daniel.k@oakridgeacademy.edu', parentName: 'Soo-Jin Kim', parentEmail: 'soojin.kim@example.com', attendanceToday: 'Present', courses: makeCourses(91, 88, 90, 93) },
];

export const INITIAL_EDUFLOW_STAFF: EduFlowStaff[] = [
  { id: 'stf-1', tenantId: 'tenant-oakridge', name: 'Dr. Clara Lindqvist', role: 'Head of Mathematics', department: 'STEM', email: 'c.lindqvist@oakridgeacademy.edu', status: 'Active' },
  { id: 'stf-2', tenantId: 'tenant-oakridge', name: 'Prof. Julian Vance', role: 'Senior Humanities Faculty', department: 'Humanities', email: 'j.vance@oakridgeacademy.edu', status: 'Active' },
  { id: 'stf-3', tenantId: 'tenant-oakridge', name: 'Dr. Kenji Sato', role: 'Biology Lab Director', department: 'Sciences', email: 'k.sato@oakridgeacademy.edu', status: 'Active' },
  { id: 'stf-4', tenantId: 'tenant-oakridge', name: 'Elena Rostova', role: 'Economics & IB Coordinator', department: 'Social Sciences', email: 'e.rostova@oakridgeacademy.edu', status: 'Active' },
  { id: 'stf-5', tenantId: 'tenant-oakridge', name: 'Marcus Thorne', role: 'Director of Finance & Bursar', department: 'Administration', email: 'bursar@oakridgeacademy.edu', status: 'Active' },
];

export const INITIAL_EDUFLOW_ASSIGNMENTS: EduFlowAssignment[] = [
  { id: 'asg-1', tenantId: 'tenant-oakridge', title: 'Calculus Optimization Problem Set 4', courseName: 'IB Mathematics HL', dueDate: '2026-12-12', submissionsCount: 13 },
  { id: 'asg-2', tenantId: 'tenant-oakridge', title: 'Comparative Essay: Post-War Narratives', courseName: 'World Literature', dueDate: '2026-12-15', submissionsCount: 11 },
  { id: 'asg-3', tenantId: 'tenant-oakridge', title: 'CRISPR Gene Assay Lab Report', courseName: 'Molecular Biology', dueDate: '2026-12-18', submissionsCount: 14 },
];

export const INITIAL_EDUFLOW_SCHEDULE: ClassScheduleSlot[] = [
  { id: 'sch-1', day: 'Mon / Wed', time: '08:30 – 09:45', courseName: 'IB Mathematics HL', room: 'North Hall 302', instructor: 'Dr. Clara Lindqvist' },
  { id: 'sch-2', day: 'Mon / Wed', time: '10:00 – 11:15', courseName: 'World Literature', room: 'Arts Pavilion 108', instructor: 'Prof. Julian Vance' },
  { id: 'sch-3', day: 'Tue / Thu', time: '09:00 – 10:30', courseName: 'Molecular Biology', room: 'BioLab B-2', instructor: 'Dr. Kenji Sato' },
  { id: 'sch-4', day: 'Tue / Thu', time: '13:15 – 14:30', courseName: 'Global Economics', room: 'Commerce Wing 204', instructor: 'Elena Rostova' },
];

export const INITIAL_EDUFLOW_TUITION: TuitionInvoice[] = [
  { id: 'TUI-2026-101', tenantId: 'tenant-oakridge', studentId: 'stu-01', studentName: 'Aiden Thompson', parentEmail: 'claire.thompson@example.com', monthLabel: 'December 2026 Tuition', amount: 1450, currency: 'USD', dueDate: '2026-12-15', status: 'Pending' },
  { id: 'TUI-2026-102', tenantId: 'tenant-oakridge', studentId: 'stu-02', studentName: 'Sophia Chen', parentEmail: 'wei.chen@example.com', monthLabel: 'December 2026 Tuition', amount: 1450, currency: 'USD', dueDate: '2026-12-05', status: 'Paid', receiptSentAt: '2026-12-03T10:15:00Z' },
  { id: 'TUI-2026-103', tenantId: 'tenant-oakridge', studentId: 'stu-03', studentName: 'Lucas Lindholm', parentEmail: 'henrik.l@example.com', monthLabel: 'December 2026 Tuition', amount: 1450, currency: 'USD', dueDate: '2026-12-01', status: 'Overdue' },
  { id: 'TUI-2026-104', tenantId: 'tenant-oakridge', studentId: 'stu-04', studentName: 'Amara Okafor', parentEmail: 'ngozi.okafor@example.com', monthLabel: 'December 2026 Tuition', amount: 1450, currency: 'USD', dueDate: '2026-12-05', status: 'Paid', receiptSentAt: '2026-12-04T08:40:00Z' },
  { id: 'TUI-2026-105', tenantId: 'tenant-oakridge', studentId: 'stu-05', studentName: 'Mateo Silva', parentEmail: 'carlos.silva@example.com', monthLabel: 'December 2026 Tuition', amount: 1450, currency: 'USD', dueDate: '2026-12-15', status: 'Pending' },
];

export const INITIAL_EDUFLOW_STATE: EduFlowWorkspaceState = {
  theme: 'light',
  agencyBrandName: 'EduFlow',
  activeRole: 'Super Admin',
  activeTenantId: 'tenant-oakridge',
  billingCycle: 'monthly',
  tenants: INITIAL_EDUFLOW_TENANTS,
  students: INITIAL_EDUFLOW_STUDENTS,
  staff: INITIAL_EDUFLOW_STAFF,
  assignments: INITIAL_EDUFLOW_ASSIGNMENTS,
  schedule: INITIAL_EDUFLOW_SCHEDULE,
  tuitionInvoices: INITIAL_EDUFLOW_TUITION,
  gateways: [
    {
      provider: 'AirTM',
      enabled: true,
      applePayEnabled: true,
      webhookUrl: 'https://api.eduflow.growbizai.io/webhooks/airtm',
      lastEventStatus: 'airtm.transfer_verified (mdniloyparves76@gmail.com) · 200 OK',
    },
    {
      provider: 'bKash',
      enabled: true,
      applePayEnabled: true,
      webhookUrl: 'https://api.eduflow.growbizai.io/webhooks/bkash',
      lastEventStatus: 'bkash.payment_settled (+8801571236697) · 200 OK',
    },
    {
      provider: 'Nagad',
      enabled: true,
      applePayEnabled: true,
      webhookUrl: 'https://api.eduflow.growbizai.io/webhooks/nagad',
      lastEventStatus: 'nagad.payment_settled (+8801571236697) · 200 OK',
    },
  ],
  gdprConsentAccepted: true,
};
