import type { SaasProduct } from '../types/domain';

export type DemoIconName =
  | 'activity'
  | 'barChart'
  | 'bot'
  | 'briefcase'
  | 'calendar'
  | 'checkSquare'
  | 'creditCard'
  | 'database'
  | 'fileText'
  | 'folder'
  | 'globe'
  | 'inbox'
  | 'layers'
  | 'lock'
  | 'mail'
  | 'message'
  | 'package'
  | 'phone'
  | 'search'
  | 'shield'
  | 'sparkles'
  | 'users'
  | 'video'
  | 'zap';

export interface DemoNavTab {
  id: string;
  label: string;
  subtitle: string;
  icon: DemoIconName;
}

export interface DemoKpi {
  label: string;
  value: string;
  delta: string;
  tone: 'emerald' | 'amber' | 'neutral';
}

export interface DemoTableRow {
  id: string;
  primary: string;
  secondary: string;
  metric: string;
  status: string;
  detailSummary: string;
  actionLabel: string;
  nextStatus: string;
}

export interface DemoControlToggle {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  meta: string;
}

export interface DemoBreakdownItem {
  label: string;
  value: string;
  percent: number;
}

export interface DemoSimulatorResult {
  headline: string;
  summary: string;
  highlights: string[];
  metrics: Array<{ label: string; value: string }>;
}

export interface ProductDemoBlueprint {
  productId: string;
  workspaceLabel: string;
  accountLabel: string;
  navTabs: [DemoNavTab, DemoNavTab, DemoNavTab, DemoNavTab];
  kpis: [DemoKpi, DemoKpi, DemoKpi, DemoKpi];
  tableTitle: string;
  columns: [string, string, string, string];
  statuses: string[];
  initialRows: DemoTableRow[];
  quickAdd: {
    buttonLabel: string;
    primaryLabel: string;
    primaryPlaceholder: string;
    secondaryLabel: string;
    secondaryPlaceholder: string;
    metricLabel: string;
    metricDefault: string;
    defaultStatus: string;
  };
  simulator: {
    tabTitle: string;
    title: string;
    description: string;
    inputLabel: string;
    defaultInput: string;
    presets: string[];
    actionLabel: string;
    run: (input: string) => DemoSimulatorResult;
  };
  analyticsTab: {
    title: string;
    subtitle: string;
    breakdowns: DemoBreakdownItem[];
  };
  automationsTab: {
    title: string;
    subtitle: string;
    toggles: DemoControlToggle[];
  };
}

function makeRows(
  rows: Array<Omit<DemoTableRow, 'id'>>,
  prefix: string,
): DemoTableRow[] {
  return rows.map((row, idx) => ({
    ...row,
    id: `${prefix}-${idx + 1}`,
  }));
}

const BLUEPRINTS: Record<string, ProductDemoBlueprint> = {
  'medicore-hms': {
    productId: 'medicore-hms',
    workspaceLabel: 'Clinical Operations Console',
    accountLabel: 'Dhaka Central Hospital · Main Wing',
    navTabs: [
      {
        id: 'overview',
        label: 'OPD & Triage Queue',
        subtitle: 'Live patient intake, ward assignments, and WhatsApp slot confirmations',
        icon: 'activity',
      },
      {
        id: 'simulator',
        label: 'WhatsApp Triage Lab',
        subtitle: 'Test automated patient booking replies and lab pre-visit reminders',
        icon: 'message',
      },
      {
        id: 'analytics',
        label: 'Ward & Lab Utilization',
        subtitle: 'Department throughput, bed occupancy, and diagnostic turnaround metrics',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Clinical Rules & Alerts',
        subtitle: 'Configure automated OPD reminders, lab alerts, and pharmacy sync',
        icon: 'shield',
      },
    ],
    kpis: [
      { label: 'OPD Visits Today', value: '148', delta: '+18% vs avg', tone: 'emerald' },
      { label: 'Avg Intake Wait', value: '6.4 min', delta: '-68% reduction', tone: 'emerald' },
      { label: 'Bed Occupancy', value: '84.2%', delta: '19 beds open', tone: 'amber' },
      { label: 'Lab Invoices Synced', value: '$14,920', delta: '100% reconciled', tone: 'neutral' },
    ],
    tableTitle: 'Active Patient & Ward Queue',
    columns: ['Patient & Department', 'Assigned Physician / Slot', 'Fee / Status', 'Queue State'],
    statuses: ['Confirmed', 'In Triage', 'Lab Pending', 'Discharged'],
    initialRows: makeRows(
      [
        {
          primary: 'Farhana Yasmin · Cardiology OPD',
          secondary: 'Dr. Mahmud Hasan · Room 204 · 10:15 AM',
          metric: '$45.00 Paid',
          status: 'Confirmed',
          detailSummary: 'WhatsApp booking verified. ECG pre-screening attached to electronic chart.',
          actionLabel: 'Check In',
          nextStatus: 'In Triage',
        },
        {
          primary: 'Tariqul Islam · Diagnostics Lab',
          secondary: 'CBC & Lipid Panel · Counter B2',
          metric: '$68.00 Paid',
          status: 'Lab Pending',
          detailSummary: 'Barcoded sample collected. Automated PDF report queued for WhatsApp delivery.',
          actionLabel: 'Mark Ready',
          nextStatus: 'Confirmed',
        },
        {
          primary: 'Nadia Rahman · Ward 3B Bed 12',
          secondary: 'Dr. S. Chowdhury · Post-Op Recovery',
          metric: '$420.00 Billed',
          status: 'In Triage',
          detailSummary: 'Vitals stable (BP 118/76). Pharmacy discharge prescription synced to billing.',
          actionLabel: 'Discharge',
          nextStatus: 'Discharged',
        },
        {
          primary: 'Kamrul Hasan · Orthopedics OPD',
          secondary: 'Dr. R. Ahmed · Room 108 · 11:00 AM',
          metric: '$55.00 Due',
          status: 'Confirmed',
          detailSummary: '24-hour and 2-hour WhatsApp visit reminders acknowledged by patient.',
          actionLabel: 'Check In',
          nextStatus: 'In Triage',
        },
      ],
      'medicore',
    ),
    quickAdd: {
      buttonLabel: 'Admit Patient',
      primaryLabel: 'Patient Name & Department',
      primaryPlaceholder: 'e.g., Ayesha Siddika · Pediatrics OPD',
      secondaryLabel: 'Physician & Slot',
      secondaryPlaceholder: 'e.g., Dr. K. Islam · Room 102 · 11:45 AM',
      metricLabel: 'Consultation / Lab Fee',
      metricDefault: '$45.00 Paid',
      defaultStatus: 'Confirmed',
    },
    simulator: {
      tabTitle: 'WhatsApp Triage Test',
      title: 'Simulate Automated Patient Triage & Reminder Reply',
      description:
        'Enter an incoming patient WhatsApp message to preview how MediCore HMS books slots and triggers reminders.',
      inputLabel: 'Patient WhatsApp Message',
      defaultInput: 'Need Cardiology checkup tomorrow morning with Dr. Mahmud for chest discomfort.',
      presets: [
        'Need Cardiology checkup tomorrow morning with Dr. Mahmud.',
        'Can I download my CBC blood test report from yesterday?',
        'Reschedule Thursday 4 PM dental slot to Friday afternoon.',
      ],
      actionLabel: 'Run Triage Workflow',
      run: (input) => ({
        headline: 'Slot Reserved · Cardiology OPD Tomorrow 10:30 AM',
        summary: `Parsed request: "${input.slice(0, 90)}". Assigned priority triage flag, locked Dr. Mahmud Room 204, and queued automated WhatsApp confirmation with pre-visit checklist.`,
        highlights: [
          'Patient matched to existing Electronic Health Record',
          'WhatsApp reminder scheduled 24h & 2h prior',
          'Reception front-desk queue updated automatically',
        ],
        metrics: [
          { label: 'Response Time', value: '4.2 sec' },
          { label: 'Assigned Room', value: '204 (OPD)' },
          { label: 'Deposit Link', value: 'Ready' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Hospital Department Capacity',
      subtitle: 'Real-time resource utilization across OPD clinics, diagnostics, and inpatient wards',
      breakdowns: [
        { label: 'OPD Appointment Adherence', value: '94.6%', percent: 95 },
        { label: 'Diagnostic Lab Turnaround (< 3h)', value: '88.0%', percent: 88 },
        { label: 'Inpatient Ward Bed Utilization', value: '84.2%', percent: 84 },
        { label: 'WhatsApp Reminder Open Rate', value: '97.1%', percent: 97 },
      ],
    },
    automationsTab: {
      title: 'Hospital Workflow Rules',
      subtitle: 'Toggle automated clinical communications and billing synchronization',
      toggles: [
        {
          id: 'mc-1',
          title: '24-Hour WhatsApp Appointment Reminder',
          description: 'Automatically confirms or reschedules OPD visits before clinic opening.',
          enabled: true,
          meta: '142 sent today',
        },
        {
          id: 'mc-2',
          title: 'Lab PDF Auto-Dispatch on Sign-Off',
          description: 'Sends encrypted diagnostic report link when pathologist approves results.',
          enabled: true,
          meta: 'Pathology synced',
        },
        {
          id: 'mc-3',
          title: 'Pharmacy & Ward Billing Reconciliation',
          description: 'Pushes medication dispense charges directly to inpatient discharge ledger.',
          enabled: true,
          meta: 'Zero manual entry',
        },
      ],
    },
  },

  'flowsync-crm': {
    productId: 'flowsync-crm',
    workspaceLabel: 'Omnichannel Revenue CRM',
    accountLabel: 'GrowBiz Sales Org · APAC & Global',
    navTabs: [
      {
        id: 'overview',
        label: 'Deal Pipeline',
        subtitle: 'Track inbound WhatsApp, Meta Ads, and web chat leads through qualification',
        icon: 'layers',
      },
      {
        id: 'simulator',
        label: 'Lead Qualification Bot',
        subtitle: 'Test sub-15-second AI lead qualification and calendar handoff',
        icon: 'zap',
      },
      {
        id: 'analytics',
        label: 'Channel Attribution',
        subtitle: 'Conversion velocity across WhatsApp API, web forms, and HubSpot sync',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Routing & Webhooks',
        subtitle: 'Control round-robin owner rules and bi-directional CRM field mapping',
        icon: 'database',
      },
    ],
    kpis: [
      { label: 'Active Pipeline Value', value: '$184,500', delta: '+24% MoM', tone: 'emerald' },
      { label: 'Median Lead Response', value: '9.4 sec', delta: '< 15s SLA met', tone: 'emerald' },
      { label: 'Qualified Calls Booked', value: '63', delta: '18 this week', tone: 'amber' },
      { label: 'CRM Sync Health', value: '99.8%', delta: 'HubSpot + Pipedrive', tone: 'neutral' },
    ],
    tableTitle: 'Live Qualified Deal Board',
    columns: ['Account & Lead Source', 'Owner & Next Action', 'Deal Value', 'Pipeline Stage'],
    statuses: ['Qualified', 'Discovery Booked', 'Proposal Sent', 'Closed Won'],
    initialRows: makeRows(
      [
        {
          primary: 'Apex Logistics Ltd · WhatsApp Business',
          secondary: 'Assigned: Sarah K · Demo Thu 2:00 PM',
          metric: '$18,000 ARR',
          status: 'Discovery Booked',
          detailSummary: 'AI qualified fleet size (45 vehicles) in 8 seconds and synced to HubSpot.',
          actionLabel: 'Send Proposal',
          nextStatus: 'Proposal Sent',
        },
        {
          primary: 'MedCare Clinics Group · Web Widget',
          secondary: 'Assigned: Tariq R · Multi-branch scope',
          metric: '$32,400 ARR',
          status: 'Proposal Sent',
          detailSummary: 'Custom SOW sent with 14-day pilot SLA. Automated 48h follow-up queued.',
          actionLabel: 'Mark Won',
          nextStatus: 'Closed Won',
        },
        {
          primary: 'UrbanCart D2C · Meta Lead Ad',
          secondary: 'Assigned: Nadia M · Needs Shopify bot',
          metric: '$9,600 ARR',
          status: 'Qualified',
          detailSummary: 'Budget confirmed ($800/mo). Calendar link sent via WhatsApp API.',
          actionLabel: 'Book Call',
          nextStatus: 'Discovery Booked',
        },
        {
          primary: 'Beacon Academy Network · Referral',
          secondary: 'Assigned: Sarah K · Contract countersigned',
          metric: '$14,400 ARR',
          status: 'Closed Won',
          detailSummary: 'Onboarded into Client Portal with automated AirTM billing schedule.',
          actionLabel: 'Re-open',
          nextStatus: 'Qualified',
        },
      ],
      'flowsync',
    ),
    quickAdd: {
      buttonLabel: 'Add Inbound Deal',
      primaryLabel: 'Company & Channel',
      primaryPlaceholder: 'e.g., Horizon Retail · WhatsApp Ad',
      secondaryLabel: 'Deal Owner & Next Step',
      secondaryPlaceholder: 'e.g., Assigned: Sarah K · Call Tomorrow',
      metricLabel: 'Estimated ARR',
      metricDefault: '$12,000 ARR',
      defaultStatus: 'Qualified',
    },
    simulator: {
      tabTitle: 'Lead Qualifier',
      title: 'Test Instant WhatsApp Lead Qualification & Routing',
      description:
        'Simulate an inbound prospect message to watch FlowSync CRM score intent, extract budget, and route the deal.',
      inputLabel: 'Incoming Prospect Inquiry',
      defaultInput: 'Hi, we run 6 retail clinics and want WhatsApp booking automation ASAP. Budget ~$1,200/mo.',
      presets: [
        'We run 6 retail clinics and want WhatsApp booking automation. Budget $1,200/mo.',
        'Looking for CRM integration with Pipedrive for 12 sales reps.',
        'Just browsing pricing for a solo store.',
      ],
      actionLabel: 'Qualify & Route Lead',
      run: (input) => ({
        headline: 'High-Intent Lead Scored (ICP Fit: Strong) · Routed to Senior AE',
        summary: `Analyzed "${input.slice(0, 85)}". Created CRM deal record, synced contact tags to HubSpot, and replied on WhatsApp with instant calendar booking slots.`,
        highlights: [
          'Intent & timeline extracted deterministically',
          'Bi-directional HubSpot deal created in 1.1s',
          'Discovery calendar slots sent automatically',
        ],
        metrics: [
          { label: 'Qualification Speed', value: '8.7 sec' },
          { label: 'Assigned Pod', value: 'Enterprise AE' },
          { label: 'Follow-up Cadence', value: '3-Step Active' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Pipeline Conversion Funnel',
      subtitle: 'Stage-by-stage velocity from first WhatsApp touch to signed ARR',
      breakdowns: [
        { label: 'Inbound Qualified Within 15s', value: '96.4%', percent: 96 },
        { label: 'Qualified -> Discovery Booked', value: '68.0%', percent: 68 },
        { label: 'Discovery -> Proposal Sent', value: '54.5%', percent: 55 },
        { label: 'Proposal -> Closed Won', value: '38.2%', percent: 38 },
      ],
    },
    automationsTab: {
      title: 'CRM Synchronization & Cadences',
      subtitle: 'Active deterministic triggers across messaging and calendar endpoints',
      toggles: [
        {
          id: 'fs-1',
          title: 'Sub-15s WhatsApp Business Auto-Responder',
          description: 'Engages new Meta & web form leads immediately with qualifying questions.',
          enabled: true,
          meta: 'Avg 9.4s',
        },
        {
          id: 'fs-2',
          title: 'Bi-Directional HubSpot & Pipedrive Webhook',
          description: 'Mirrors stage transitions, notes, and deal amounts in real time.',
          enabled: true,
          meta: '99.8% uptime',
        },
        {
          id: 'fs-3',
          title: 'No-Show Calendar Reschedule Loop',
          description: 'Automatically sends a 1-tap reschedule link if prospect misses discovery.',
          enabled: true,
          meta: '14 recovered',
        },
      ],
    },
  },

  'lexvault-ai': {
    productId: 'lexvault-ai',
    workspaceLabel: 'Compliance & Legal Ops Vault',
    accountLabel: 'General Counsel · Zero-Retention Vault',
    navTabs: [
      {
        id: 'overview',
        label: 'Clause Risk Extractor',
        subtitle: 'Page-cited risk detection across vendor MSAs, NDAs, and HIPAA BAAs',
        icon: 'lock',
      },
      {
        id: 'simulator',
        label: 'Redline Generator',
        subtitle: 'Analyze non-standard indemnity or auto-renewal text for instant fallback clauses',
        icon: 'fileText',
      },
      {
        id: 'analytics',
        label: '90-Day Renewal Radar',
        subtitle: 'Upcoming auto-renewal notice cutoffs and ACV exposure breakdown',
        icon: 'calendar',
      },
      {
        id: 'automations',
        label: 'SOC2 / GDPR Controls',
        subtitle: 'Zero-retention encryption policy and vendor DPA compliance gates',
        icon: 'shield',
      },
    ],
    kpis: [
      { label: 'Contracts Indexed', value: '128', delta: '$1.42M ACV', tone: 'neutral' },
      { label: 'High-Risk Clauses', value: '7', delta: '4 redlines queued', tone: 'amber' },
      { label: '90-Day Notice Alerts', value: '5', delta: 'Next cutoff 14d', tone: 'amber' },
      { label: 'SOC2 / GDPR Controls', value: '96%', delta: 'AES-256 enforced', tone: 'emerald' },
    ],
    tableTitle: 'Contract Clause & Renewal Ledger',
    columns: ['Document & Clause Citation', 'Risk Finding & Remediation', 'Contract ACV', 'Audit Status'],
    statuses: ['Flagged High', 'Review Needed', 'Redline Queued', 'Approved'],
    initialRows: makeRows(
      [
        {
          primary: 'Acme Cloud MSA v2.4 · Page 4 §7.2',
          secondary: 'Uncapped IP indemnification -> Cap at 12-mo fees',
          metric: '$84,000 ACV',
          status: 'Flagged High',
          detailSummary:
            'Customer indemnifies vendor without cap. Standard playbook requires 1x annual fee ceiling.',
          actionLabel: 'Queue Redline',
          nextStatus: 'Redline Queued',
        },
        {
          primary: 'MedHealth HIPAA BAA · Page 3 §4.3',
          secondary: '72h breach notification -> Tighten to 24h SLA',
          metric: '$42,000 ACV',
          status: 'Review Needed',
          detailSummary: 'Hospital policy mandates 24-hour PHI incident notification window.',
          actionLabel: 'Queue Redline',
          nextStatus: 'Redline Queued',
        },
        {
          primary: 'Nordic Fleet Mutual NDA · Page 2 §3.5',
          secondary: 'Broad residuals carve-out -> Strike AI prompt IP',
          metric: '$18,500 ACV',
          status: 'Redline Queued',
          detailSummary: 'Redline draft sent to vendor legal team via encrypted DocuSign bridge.',
          actionLabel: 'Approve',
          nextStatus: 'Approved',
        },
        {
          primary: 'Cloudflare Enterprise DPA · Art. 28',
          secondary: 'Zero-retention storage & EU SCCs verified',
          metric: '$36,000 ACV',
          status: 'Approved',
          detailSummary: 'Archived in SOC2 Type II evidence repository with 90-day renewal guard.',
          actionLabel: 'Re-audit',
          nextStatus: 'Review Needed',
        },
      ],
      'lexvault',
    ),
    quickAdd: {
      buttonLabel: 'Audit Contract',
      primaryLabel: 'Contract Title & Section',
      primaryPlaceholder: 'e.g., CloudVendor Enterprise MSA · Page 6 §9.1',
      secondaryLabel: 'Risk Summary',
      secondaryPlaceholder: 'e.g., 60-day auto-renewal + 7% CPI cap',
      metricLabel: 'Annual Contract Value',
      metricDefault: '$28,000 ACV',
      defaultStatus: 'Review Needed',
    },
    simulator: {
      tabTitle: 'Clause Analyzer',
      title: 'Paste Contract Clause for Instant Playbook Redline',
      description:
        'Evaluate indemnity, liability cap, or renewal language against LexVault AI compliance baselines.',
      inputLabel: 'Contract Clause Text',
      defaultInput:
        'Agreement renews automatically for 12-month periods with an 8% price uplift unless Customer gives written notice 60 days prior.',
      presets: [
        'Agreement renews automatically for 12 months with 8% uplift unless 60 days notice.',
        'Customer shall indemnify Vendor without monetary limit for all third-party claims.',
        'Vendor retains uploaded customer inputs for 180 days to improve ML models.',
      ],
      actionLabel: 'Analyze & Generate Redline',
      run: (input) => ({
        headline: 'Playbook Exception Detected · Suggested Redline Ready',
        summary: `Audited clause: "${input.slice(0, 95)}". Recommended replacing uncapped uplift/liability terms with 30-day opt-out notice, 3% max renewal cap, and zero-retention guarantee.`,
        highlights: [
          'Page-level risk citation logged to audit trail',
          'Fallback language matches SOC2 & GDPR Art. 28 policy',
          '90-day calendar cutoff alert created automatically',
        ],
        metrics: [
          { label: 'Risk Tier', value: 'Medium / High' },
          { label: 'Notice Window', value: '30 Days Target' },
          { label: 'Model Retention', value: 'Zero (0 Days)' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Compliance & Renewal Coverage',
      subtitle: 'Audit readiness across active vendor frameworks and notice windows',
      breakdowns: [
        { label: 'SOC2 Type II Controls Verified', value: '96%', percent: 96 },
        { label: 'GDPR Art. 28 DPA Coverage', value: '100%', percent: 100 },
        { label: 'Contracts Under 90-Day Renewal Guard', value: '92%', percent: 92 },
        { label: 'Zero-Retention Vendor Attestations', value: '89%', percent: 89 },
      ],
    },
    automationsTab: {
      title: 'Legal Ops Safeguards',
      subtitle: 'Automated renewal triggers and zero-retention storage rules',
      toggles: [
        {
          id: 'lv-1',
          title: 'Zero-Retention AES-256 Document Mode',
          description: 'Never stores plaintext contract clauses on third-party AI inference logs.',
          enabled: true,
          meta: 'Enforced',
        },
        {
          id: 'lv-2',
          title: '90 / 60 / 30-Day Renewal Alert Cadence',
          description: 'Notifies procurement owners before auto-renewal lock-in cutoffs expire.',
          enabled: true,
          meta: '5 active alerts',
        },
        {
          id: 'lv-3',
          title: 'HIPAA BAA & Sub-Processor Watch',
          description: 'Flags unapproved downstream vendors during contract upload scans.',
          enabled: true,
          meta: 'Strict mode',
        },
      ],
    },
  },

  omnibot: {
    productId: 'omnibot',
    workspaceLabel: 'Omnichannel Support Desk',
    accountLabel: 'Customer Operations · WhatsApp, IG & Web',
    navTabs: [
      {
        id: 'overview',
        label: 'Live Ticket Inbox',
        subtitle: 'Resolve 24/7 customer inquiries with grounded SOP citations & agent handoff',
        icon: 'inbox',
      },
      {
        id: 'simulator',
        label: 'Grounded Reply Tester',
        subtitle: 'Test how OmniBot answers customer questions from your SOP & order database',
        icon: 'bot',
      },
      {
        id: 'analytics',
        label: 'Resolution & CSAT',
        subtitle: 'Deflection rates across WhatsApp, Facebook Messenger, and Web Chat',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Knowledge & Handoff',
        subtitle: 'Manage FAQ grounding sources and human escalation confidence gates',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Auto-Resolved Today', value: '412', delta: '81.4% deflection', tone: 'emerald' },
      { label: 'First Response Time', value: '2.1 sec', delta: '24/7 coverage', tone: 'emerald' },
      { label: 'Human Escalations', value: '19', delta: 'Full context synced', tone: 'neutral' },
      { label: 'Customer CSAT', value: '4.8 / 5', delta: '186 ratings', tone: 'amber' },
    ],
    tableTitle: 'Active Support Conversations',
    columns: ['Customer & Channel', 'Grounded Topic / Order Ref', 'Latency / Confidence', 'Ticket Status'],
    statuses: ['AI Resolved', 'Escalated', 'Pending Info', 'Closed'],
    initialRows: makeRows(
      [
        {
          primary: 'Rafiul Karim · WhatsApp',
          secondary: 'Order #GB-4821 tracking & delivery ETA',
          metric: '1.8s · SOP #12',
          status: 'AI Resolved',
          detailSummary: 'Fetched courier live tracking link and answered delivery cutoff automatically.',
          actionLabel: 'Close Ticket',
          nextStatus: 'Closed',
        },
        {
          primary: 'Elena Vance · Web Chat',
          secondary: 'Enterprise invoice VAT number amendment',
          metric: 'Escalated to Billing',
          status: 'Escalated',
          detailSummary: 'Human handoff triggered with full transcript summary & CRM customer tag.',
          actionLabel: 'Resolve',
          nextStatus: 'AI Resolved',
        },
        {
          primary: 'Tanvir Ahmed · Messenger',
          secondary: 'Return policy for unopened smart home kit',
          metric: '2.4s · SOP #04',
          status: 'AI Resolved',
          detailSummary: 'Cited 14-day return portal URL and generated RMA label link.',
          actionLabel: 'Close Ticket',
          nextStatus: 'Closed',
        },
        {
          primary: 'Maya Lin · Instagram DM',
          secondary: 'Bulk wholesale pricing for 250 units',
          metric: 'High-Value Tag',
          status: 'Pending Info',
          detailSummary: 'Collected company email and flagged sales team inside FlowSync CRM.',
          actionLabel: 'Escalate',
          nextStatus: 'Escalated',
        },
      ],
      'omnibot',
    ),
    quickAdd: {
      buttonLabel: 'Simulate Ticket',
      primaryLabel: 'Customer & Channel',
      primaryPlaceholder: 'e.g., Jason Roy · Web Chat',
      secondaryLabel: 'Inquiry Topic',
      secondaryPlaceholder: 'e.g., Subscription billing cycle switch',
      metricLabel: 'SOP / Tag',
      metricDefault: '2.0s · Billing SOP',
      defaultStatus: 'AI Resolved',
    },
    simulator: {
      tabTitle: 'Chat Widget Test',
      title: 'Test Grounded OmniBot Customer Support Response',
      description:
        'Type a customer support message to test SOP-grounded retrieval, order lookup formatting, and handoff behavior.',
      inputLabel: 'Customer Message',
      defaultInput: 'My order #GB-4821 has not arrived yet—can I switch delivery address?',
      presets: [
        'My order #GB-4821 has not arrived yet—can I switch delivery address?',
        'Do you offer a 14-day free trial and AirTM payment?',
        'I need to speak with a human billing specialist right now.',
      ],
      actionLabel: 'Generate Grounded Reply',
      run: (input) => ({
        headline: 'Grounded Reply Ready · Citation: SOP-Logistics-04',
        summary: `Input: "${input.slice(0, 85)}". OmniBot retrieved order tracking status, drafted a polite step-by-step response, and attached a 1-click live agent escalation fallback if courier dispatch is already out for delivery.`,
        highlights: [
          'Zero hallucination: backed strictly by uploaded SOP docs',
          'CRM customer tag updated automatically',
          'Preserves full conversation transcript on handoff',
        ],
        metrics: [
          { label: 'Draft Speed', value: '1.9 sec' },
          { label: 'Source Cited', value: 'FAQ & Order SOP' },
          { label: 'Handoff Ready', value: 'Yes' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Channel Resolution Breakdown',
      subtitle: 'Autonomous resolution rate by connected messaging channel',
      breakdowns: [
        { label: 'WhatsApp Business API', value: '86.2%', percent: 86 },
        { label: 'Website Embed Widget', value: '82.5%', percent: 83 },
        { label: 'Facebook Messenger', value: '79.0%', percent: 79 },
        { label: 'Instagram DM Triage', value: '74.4%', percent: 74 },
      ],
    },
    automationsTab: {
      title: 'Triage & Escalation Rules',
      subtitle: 'Configure knowledge grounding and human agent handoff rules',
      toggles: [
        {
          id: 'ob-1',
          title: 'Strict SOP Citation Mode',
          description: 'Requires every factual policy answer to reference an uploaded SOP document.',
          enabled: true,
          meta: '24 SOP docs',
        },
        {
          id: 'ob-2',
          title: 'VIP & Billing Instant Human Handoff',
          description: 'Routes refund requests over $250 straight to human specialists with summary.',
          enabled: true,
          meta: '< 30s queue',
        },
        {
          id: 'ob-3',
          title: 'CRM Auto-Tagging & Transcript Sync',
          description: 'Logs resolved conversation sentiment and tags directly to customer timeline.',
          enabled: true,
          meta: 'Synced',
        },
      ],
    },
  },

  neurallead: {
    productId: 'neurallead',
    workspaceLabel: 'B2B Outbound Intelligence',
    accountLabel: 'Revenue Pod · US & EU SaaS ICP',
    navTabs: [
      {
        id: 'overview',
        label: 'Prospect Radar',
        subtitle: 'Enriched B2B decision-makers ranked by ICP fit and buying signals',
        icon: 'search',
      },
      {
        id: 'simulator',
        label: 'ICP & Sequence Builder',
        subtitle: 'Generate personalized email + LinkedIn touchpoints for any target domain',
        icon: 'mail',
      },
      {
        id: 'analytics',
        label: 'Reply & Booking Funnel',
        subtitle: 'Deliverability health, positive reply rates, and booked meetings',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Warm-up & CRM Webhooks',
        subtitle: 'Domain deliverability guardrails and calendar booking sync',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Enriched Prospects', value: '2,480', delta: '98.4% verified email', tone: 'emerald' },
      { label: 'Positive Reply Rate', value: '14.8%', delta: '+5.2% vs baseline', tone: 'emerald' },
      { label: 'Discovery Calls Booked', value: '34', delta: 'This month', tone: 'amber' },
      { label: 'Sender Health', value: '99.1%', delta: '4 domains warmed', tone: 'neutral' },
    ],
    tableTitle: 'Enriched Target Accounts',
    columns: ['Decision Maker & Company', 'Buying Signal & Channel', 'ICP Fit / Value', 'Cadence State'],
    statuses: ['Enriched', 'In Cadence', 'Replied', 'Call Booked'],
    initialRows: makeRows(
      [
        {
          primary: 'Marcus Chen · VP Ops @ VeloFreight',
          secondary: 'Hiring 3 Logistics Coordinators · Email + LinkedIn',
          metric: 'Fit 96% · $24k',
          status: 'Call Booked',
          detailSummary: 'Confirmed 20-min demo for Tuesday 11:00 AM EST via calendar webhook.',
          actionLabel: 'Reset Step',
          nextStatus: 'In Cadence',
        },
        {
          primary: 'Claire Dubois · COO @ MedAxis Clinics',
          secondary: 'Opened 2 new clinics · Verified Work Email',
          metric: 'Fit 92% · $18k',
          status: 'Replied',
          detailSummary: 'Asked for multi-branch deployment timeline and AirTM invoicing details.',
          actionLabel: 'Book Call',
          nextStatus: 'Call Booked',
        },
        {
          primary: 'Devon Brooks · Head of Growth @ CartPulse',
          secondary: 'Migrated to Shopify Plus · LinkedIn Touch #2',
          metric: 'Fit 88% · $14k',
          status: 'In Cadence',
          detailSummary: 'Step 2 personalized case study scheduled for tomorrow 9:15 AM.',
          actionLabel: 'Mark Replied',
          nextStatus: 'Replied',
        },
        {
          primary: 'Sadia Rahman · Director @ NorthStar Edu',
          secondary: 'Tech stack: HubSpot + WhatsApp · Enriched',
          metric: 'Fit 90% · $12k',
          status: 'Enriched',
          detailSummary: 'MX verified and queued for custom 3-touch outbound cadence.',
          actionLabel: 'Launch Cadence',
          nextStatus: 'In Cadence',
        },
      ],
      'neurallead',
    ),
    quickAdd: {
      buttonLabel: 'Enrich Account',
      primaryLabel: 'Contact & Company',
      primaryPlaceholder: 'e.g., Alex Morgan · CTO @ FinBridge',
      secondaryLabel: 'Signal & Channel',
      secondaryPlaceholder: 'e.g., Series A Hiring · Email + LinkedIn',
      metricLabel: 'ICP Fit / Est Value',
      metricDefault: 'Fit 91% · $16k',
      defaultStatus: 'Enriched',
    },
    simulator: {
      tabTitle: 'Icebreaker Lab',
      title: 'Generate Signal-Based B2B Outreach Message',
      description:
        'Provide a target company role and growth trigger to generate a concise email + LinkedIn opening hook.',
      inputLabel: 'Prospect Role & Trigger Signal',
      defaultInput: 'COO at a 5-clinic healthcare group struggling with slow WhatsApp appointment replies',
      presets: [
        'COO at a 5-clinic healthcare group struggling with slow WhatsApp replies',
        'VP Sales at B2B logistics firm hiring 4 SDRs this quarter',
        'Founder of Shopify Plus skincare brand launching 80 new SKUs',
      ],
      actionLabel: 'Generate Outreach Hook',
      run: (input) => ({
        headline: 'Personalized 2-Touch Sequence Ready',
        summary: `Targeted signal: "${input.slice(0, 85)}". Craft opener referencing operational bottleneck + sub-15s automation benchmark, followed by a low-friction 12-minute architecture walkthrough CTA.`,
        highlights: [
          'Spam-filter safe phrasing (< 95 words total)',
          'Includes soft calendar booking link fallback',
          'Auto-syncs reply sentiment to CRM pipeline',
        ],
        metrics: [
          { label: 'Word Count', value: '78 words' },
          { label: 'Deliverability', value: '99% Clean' },
          { label: 'Channels', value: 'Email + LinkedIn' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Outbound Cadence Performance',
      subtitle: 'Engagement metrics across active B2B segments',
      breakdowns: [
        { label: 'Verified Work Email Delivery', value: '98.4%', percent: 98 },
        { label: 'Email Open Rate', value: '64.0%', percent: 64 },
        { label: 'Positive Reply Rate', value: '14.8%', percent: 15 },
        { label: 'Calendar Link Conversion', value: '41.2%', percent: 41 },
      ],
    },
    automationsTab: {
      title: 'Deliverability & Sync Guardrails',
      subtitle: 'Protect domain reputation while scaling multi-touch sequences',
      toggles: [
        {
          id: 'nl-1',
          title: 'Daily Sending Cap & Smart Warm-Up',
          description: 'Balances outbound volume across 4 verified domains to protect inbox placement.',
          enabled: true,
          meta: '45/day/inbox',
        },
        {
          id: 'nl-2',
          title: 'Real-Time Bounce & Catch-All Guard',
          description: 'Suppresses unverified catch-all addresses prior to dispatch.',
          enabled: true,
          meta: 'SMTP verified',
        },
        {
          id: 'nl-3',
          title: 'Calendar Booked -> Pause Sequence',
          description: 'Halts remaining email steps the instant a prospect books a meeting.',
          enabled: true,
          meta: 'Active',
        },
      ],
    },
  },

  'ai-ecommerce-content-studio': {
    productId: 'ai-ecommerce-content-studio',
    workspaceLabel: 'E-Commerce Catalog & Ad Studio',
    accountLabel: 'UrbanLoom Store · Shopify Plus',
    navTabs: [
      {
        id: 'overview',
        label: 'SKU Catalog Queue',
        subtitle: 'Bulk product titles, conversion bullets, and SEO meta sync',
        icon: 'package',
      },
      {
        id: 'simulator',
        label: 'Copy & Ad Generator',
        subtitle: 'Turn raw SKU specs into Shopify product pages and Meta ad hooks',
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Storefront Conversion',
        subtitle: 'SEO click-through lift and collection page coverage',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Store Connectors',
        subtitle: 'Shopify, WooCommerce, and brand tone guardrails',
        icon: 'globe',
      },
    ],
    kpis: [
      { label: 'SKUs Enriched', value: '1,240', delta: '94% catalog complete', tone: 'emerald' },
      { label: 'Avg Page CTR Lift', value: '+31.4%', delta: 'Last 30 days', tone: 'emerald' },
      { label: 'Ad Variants Ready', value: '86', delta: 'Meta & Google Shopping', tone: 'amber' },
      { label: 'Connected Stores', value: '3', delta: 'Shopify + Woo', tone: 'neutral' },
    ],
    tableTitle: 'Product Merchandising Pipeline',
    columns: ['SKU & Collection', 'Channel & SEO Target', 'Word Count / Score', 'Publish State'],
    statuses: ['Published', 'Ready to Sync', 'Needs Review', 'A/B Testing'],
    initialRows: makeRows(
      [
        {
          primary: 'Merino Wool Travel Hoodie · Apparel',
          secondary: 'Shopify Plus · KW: lightweight merino hoodie',
          metric: '340 words · 4 hooks',
          status: 'Published',
          detailSummary: 'Synced title, 5 benefit bullets, sizing FAQ, and JSON-LD product schema.',
          actionLabel: 'Run A/B Test',
          nextStatus: 'A/B Testing',
        },
        {
          primary: 'Ergonomic Walnut Desk Riser · Workspace',
          secondary: 'WooCommerce · KW: dual monitor walnut stand',
          metric: '295 words · 3 hooks',
          status: 'Ready to Sync',
          detailSummary: 'Optimized alt-text and comparison table ready for 1-click store push.',
          actionLabel: 'Publish SKU',
          nextStatus: 'Published',
        },
        {
          primary: 'Cold-Pressed Vitamin C Serum · Skincare',
          secondary: 'Shopify Plus · KW: brightening face serum',
          metric: '410 words · 5 hooks',
          status: 'A/B Testing',
          detailSummary: 'Variant B headline ("7-Day Radiance Formula") outperforming by +19% ATC.',
          actionLabel: 'Promote Winner',
          nextStatus: 'Published',
        },
        {
          primary: 'Insulated Titanium Bottle 32oz · Outdoor',
          secondary: 'Collection: Summer Hydration · Draft',
          metric: '260 words · Pending',
          status: 'Needs Review',
          detailSummary: 'Awaiting brand tone sign-off on warranty bullet points.',
          actionLabel: 'Approve Copy',
          nextStatus: 'Ready to Sync',
        },
      ],
      'ecom',
    ),
    quickAdd: {
      buttonLabel: 'Add SKU Draft',
      primaryLabel: 'Product Name & Category',
      primaryPlaceholder: 'e.g., Ceramic Pour-Over Kettle · Kitchen',
      secondaryLabel: 'Target Store & Keyword',
      secondaryPlaceholder: 'e.g., Shopify · KW: gooseneck coffee kettle',
      metricLabel: 'Copy Scope',
      metricDefault: '320 words · 3 hooks',
      defaultStatus: 'Needs Review',
    },
    simulator: {
      tabTitle: 'SKU Copy Studio',
      title: 'Generate Conversion SKU Copy & Meta Ad Angles',
      description:
        'Enter raw product attributes to produce an SEO title, benefit bullets, and launch ad hook.',
      inputLabel: 'Raw Product Specs',
      defaultInput: 'Wireless noise-canceling travel earbuds, 36h battery, IPX5 waterproof, matte obsidian',
      presets: [
        'Wireless noise-canceling earbuds, 36h battery, IPX5 waterproof, matte black',
        'Organic bamboo cooling bedsheet set, 400 thread count, hypoallergenic',
        'Compact espresso travel press, stainless steel, zero electricity needed',
      ],
      actionLabel: 'Generate Product & Ad Copy',
      run: (input) => ({
        headline: 'SEO Title, 4 Benefit Bullets & 2 Ad Variations Generated',
        summary: `Specs: "${input.slice(0, 85)}". Generated search-friendly title, scannable benefit-led bullets addressing buyer objections, and a high-converting Meta primary text hook.`,
        highlights: [
          'Includes Shopify meta title (< 60 chars) & meta description',
          'Generates 3 benefit bullets + care/warranty snippet',
          'Ready for CSV export or 1-click store sync',
        ],
        metrics: [
          { label: 'Meta Title', value: '56 chars' },
          { label: 'Ad Variations', value: '3 Ready' },
          { label: 'Readability', value: 'Grade 7' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Catalog Optimization Coverage',
      subtitle: 'Percentage of store catalog enriched with SEO metadata and A/B creative',
      breakdowns: [
        { label: 'SEO Meta Titles & Descriptions', value: '94%', percent: 94 },
        { label: 'Accessible Alt-Text Tags', value: '91%', percent: 91 },
        { label: 'Active A/B Creative Tests', value: '76%', percent: 76 },
        { label: 'Collection Buying Guides', value: '82%', percent: 82 },
      ],
    },
    automationsTab: {
      title: 'Storefront Sync & Tone Guardrails',
      subtitle: 'Keep catalog updates consistent across all connected stores',
      toggles: [
        {
          id: 'ec-1',
          title: 'Auto-Enrich Newly Imported Shopify SKUs',
          description: 'Drafts SEO copy whenever a new draft SKU lands in your catalog.',
          enabled: true,
          meta: 'Shopify connected',
        },
        {
          id: 'ec-2',
          title: 'Brand Voice Compliance Filter',
          description: 'Blocks banned hype claims and enforces consistent unit formatting.',
          enabled: true,
          meta: 'Strict rules',
        },
        {
          id: 'ec-3',
          title: 'Launch Email Flow Draft Export',
          description: 'Packages new collection highlights into a 3-email Klaviyo launch sequence.',
          enabled: true,
          meta: 'Klaviyo ready',
        },
      ],
    },
  },

  'personal-ai-assistant': {
    productId: 'personal-ai-assistant',
    workspaceLabel: 'Executive AI Assistant Studio',
    accountLabel: 'AgencyClient Workspace · 500 msgs/mo',
    navTabs: [
      {
        id: 'overview',
        label: 'Assistant Templates',
        subtitle: 'Curated executive, sales, and operations personas grounded in your SOPs',
        icon: 'bot',
      },
      {
        id: 'simulator',
        label: 'Interactive AI Chat',
        subtitle: 'Test streaming prompt responses grounded in private company documents',
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Quota & Adoption',
        subtitle: 'Message allocation across Free, Pro, and AgencyClient tiers',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Knowledge Grounding',
        subtitle: 'Manage private SOP documents and persona memory controls',
        icon: 'database',
      },
    ],
    kpis: [
      { label: 'Active Personas', value: '6', delta: '2 custom + 4 templates', tone: 'neutral' },
      { label: 'Monthly Quota Used', value: '142 / 500', delta: 'AgencyClient tier', tone: 'emerald' },
      { label: 'Knowledge Docs', value: '14', delta: '100% indexed', tone: 'emerald' },
      { label: 'Avg Response Time', value: '1.4 sec', delta: 'Streaming SSE', tone: 'neutral' },
    ],
    tableTitle: 'Configured AI Assistants & SOP Sources',
    columns: ['Assistant Persona', 'Primary Use Case & Grounding', 'Monthly Usage', 'Status'],
    statuses: ['Active', 'Grounded', 'Draft', 'Paused'],
    initialRows: makeRows(
      [
        {
          primary: 'GrowBizAI Sales & ROI Strategist',
          secondary: 'Grounded on 2026 Service Catalog & AirTM Guide',
          metric: '64 chats',
          status: 'Active',
          detailSummary: 'Handles qualification prompts, pricing comparisons, and client proposal outlines.',
          actionLabel: 'Pause',
          nextStatus: 'Paused',
        },
        {
          primary: 'Executive Operations Brief Writer',
          secondary: 'Grounded on Weekly KPI SOP & Meeting Notes',
          metric: '41 chats',
          status: 'Grounded',
          detailSummary: 'Summarizes weekly team updates into 3-bullet action lists.',
          actionLabel: 'Activate',
          nextStatus: 'Active',
        },
        {
          primary: 'Client Onboarding Concierge',
          secondary: 'Grounded on Portal Setup & DNS Checklist',
          metric: '29 chats',
          status: 'Active',
          detailSummary: 'Walks new retainer clients through kickoff credentials cleanly.',
          actionLabel: 'Pause',
          nextStatus: 'Paused',
        },
        {
          primary: 'B2B Proposal Drafter',
          secondary: 'Custom system prompt · Pending latest case studies',
          metric: '8 chats',
          status: 'Draft',
          detailSummary: 'Needs Q4 healthcare metrics doc attached before team rollout.',
          actionLabel: 'Ground Docs',
          nextStatus: 'Grounded',
        },
      ],
      'pai',
    ),
    quickAdd: {
      buttonLabel: 'New Persona',
      primaryLabel: 'Assistant Name',
      primaryPlaceholder: 'e.g., Support QA Reviewer',
      secondaryLabel: 'Grounding Source',
      secondaryPlaceholder: 'e.g., Customer Escalation Playbook PDF',
      metricLabel: 'Usage Allocation',
      metricDefault: '0 chats',
      defaultStatus: 'Draft',
    },
    simulator: {
      tabTitle: 'Live Chat Sandbox',
      title: 'Test Your Personal AI Assistant With SOP Grounding',
      description:
        'Send a sample business prompt to preview grounded assistant formatting and action-ready output.',
      inputLabel: 'Ask Your Assistant',
      defaultInput: 'Draft a concise 14-day onboarding plan for a new clinic deploying WhatsApp triage.',
      presets: [
        'Draft a 14-day onboarding plan for a new clinic deploying WhatsApp triage.',
        'Summarize Q4 pricing tiers and AirTM checkout instructions for a prospect.',
        'Turn these 3 support pain points into a clear SOW milestone list.',
      ],
      actionLabel: 'Run Assistant Prompt',
      run: (input) => ({
        headline: 'Grounded Response Generated · Persona: Sales & Ops Strategist',
        summary: `Prompt: "${input.slice(0, 85)}". Delivered a structured 3-phase rollout covering Day 1 intake mapping, Day 5 sandbox testing, and Day 14 live KPI review using your private SOP benchmarks.`,
        highlights: [
          'Referenced 2 private knowledge base sections',
          'Formatted for instant copy-paste to client email',
          'Quota counter incremented cleanly (+1 message)',
        ],
        metrics: [
          { label: 'Stream Latency', value: '1.3 sec' },
          { label: 'Docs Cited', value: '2 SOPs' },
          { label: 'Quota Remaining', value: '357 msgs' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Workspace Usage Distribution',
      subtitle: 'Prompt volume segmented by assistant persona',
      breakdowns: [
        { label: 'Sales & Proposal Drafting', value: '45%', percent: 45 },
        { label: 'SOP & Internal Q&A', value: '29%', percent: 29 },
        { label: 'Client Onboarding Support', value: '18%', percent: 18 },
        { label: 'Meeting Summaries', value: '8%', percent: 8 },
      ],
    },
    automationsTab: {
      title: 'Private Workspace Controls',
      subtitle: 'Security boundaries and knowledge base sync options',
      toggles: [
        {
          id: 'pa-1',
          title: 'Private Per-User Knowledge Isolation',
          description: 'Restricts uploaded company SOPs strictly to your authenticated UID.',
          enabled: true,
          meta: 'Firestore verified',
        },
        {
          id: 'pa-2',
          title: 'Quota Guard & Monthly Cap Alerts',
          description: 'Notifies admins when monthly seat utilization reaches 85%.',
          enabled: true,
          meta: '28% used',
        },
        {
          id: 'pa-3',
          title: 'Voice Output (TTS) Playback',
          description: 'Allows hands-free listening on desktop and mobile workspaces.',
          enabled: true,
          meta: 'Enabled',
        },
      ],
    },
  },

  describoai: {
    productId: 'describoai',
    workspaceLabel: 'Vision-to-Copy Product Studio',
    accountLabel: 'Marketplace Merchandising · Amazon & Etsy',
    navTabs: [
      {
        id: 'overview',
        label: 'Listing Batch Queue',
        subtitle: 'Structured product attributes, marketplace copy, and accessible alt-text',
        icon: 'fileText',
      },
      {
        id: 'simulator',
        label: 'Vision-to-Copy Tool',
        subtitle: 'Extract attributes and multi-marketplace listings from product notes',
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Marketplace Readiness',
        subtitle: 'WCAG alt-text compliance and localization coverage across 12 languages',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Export & Format Presets',
        subtitle: 'Amazon bullet rules, Etsy tag limits, and batch CSV schemas',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Listings Generated', value: '845', delta: 'This billing cycle', tone: 'emerald' },
      { label: 'WCAG Alt-Text Coverage', value: '100%', delta: 'Zero missing tags', tone: 'emerald' },
      { label: 'Languages Localized', value: '6', delta: 'EN, ES, DE, FR, BN, AR', tone: 'neutral' },
      { label: 'Time Saved / 100 SKUs', value: '11.5 hrs', delta: 'Verified batch speed', tone: 'amber' },
    ],
    tableTitle: 'Marketplace Listing Queue',
    columns: ['Product Item', 'Marketplace & Languages', 'Attributes / Alt-Text', 'Export Status'],
    statuses: ['Ready to Export', 'Localized', 'Needs Alt-Text', 'Exported'],
    initialRows: makeRows(
      [
        {
          primary: 'Handcrafted Leather Satchel 15"',
          secondary: 'Etsy + Shopify · EN, FR, DE',
          metric: '12 attrs · 100% WCAG',
          status: 'Ready to Export',
          detailSummary: 'Generated 13 Etsy search tags, material care bullets, and descriptive alt-text.',
          actionLabel: 'Mark Exported',
          nextStatus: 'Exported',
        },
        {
          primary: 'Smart HEPA Air Purifier H13',
          secondary: 'Amazon US + UK · EN',
          metric: '16 attrs · 5 bullets',
          status: 'Localized',
          detailSummary: 'Formatted to Amazon 200-char title rule & backend search keyword string.',
          actionLabel: 'Export CSV',
          nextStatus: 'Exported',
        },
        {
          primary: 'Matte Ceramic Matcha Whisk Set',
          secondary: 'Shopify + Amazon JP · EN, JA',
          metric: '9 attrs · Pending alt',
          status: 'Needs Alt-Text',
          detailSummary: '6 studio photos awaiting accessible alt-text generation.',
          actionLabel: 'Generate Alt',
          nextStatus: 'Ready to Export',
        },
        {
          primary: 'Foldable Aluminum Laptop Stand',
          secondary: 'Amazon EU · EN, DE, ES',
          metric: '11 attrs · Complete',
          status: 'Exported',
          detailSummary: 'Included in batch_dec_accessories.csv export.',
          actionLabel: 'Re-queue',
          nextStatus: 'Ready to Export',
        },
      ],
      'describo',
    ),
    quickAdd: {
      buttonLabel: 'Add Product Item',
      primaryLabel: 'Product Title',
      primaryPlaceholder: 'e.g., Waterproof Canvas Weekender Bag',
      secondaryLabel: 'Target Marketplace',
      secondaryPlaceholder: 'e.g., Etsy + Shopify · EN, ES',
      metricLabel: 'Extracted Attributes',
      metricDefault: '10 attrs · WCAG ready',
      defaultStatus: 'Ready to Export',
    },
    simulator: {
      tabTitle: 'Attribute Extractor',
      title: 'Generate Marketplace Listing & Accessible Alt-Text',
      description:
        'Describe a product photo or paste spec sheet text to extract Amazon/Etsy copy and WCAG alt-text.',
      inputLabel: 'Image Notes or Spec Sheet Snippet',
      defaultInput: 'Hand-thrown speckled stoneware coffee mug, 12oz, dishwasher safe, warm sand glaze',
      presets: [
        'Hand-thrown speckled stoneware coffee mug, 12oz, dishwasher safe, warm sand glaze',
        '100W GaN USB-C 4-port desktop charger, braided 2m cable, travel-ready',
        'Recycled ripstop 28L commuter backpack with padded 16-inch laptop sleeve',
      ],
      actionLabel: 'Extract Listing & Alt-Text',
      run: (input) => ({
        headline: 'Marketplace Copy & WCAG Alt-Text Extracted',
        summary: `Source: "${input.slice(0, 85)}". Built 5 conversion bullets, 13 Etsy/Amazon tags, structured material/dimensions attributes, and screen-reader friendly image alt-text.`,
        highlights: [
          'Alt-text: concise 118-character visual description',
          'Structured JSON attributes: Material, Capacity, Care',
          'Clean CSV row formatted for Shopify & Amazon',
        ],
        metrics: [
          { label: 'Alt-Text Length', value: '118 chars' },
          { label: 'Tags Generated', value: '13 Tags' },
          { label: 'SEO Readiness', value: 'Complete' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Marketplace & Accessibility Compliance',
      subtitle: 'Listing quality breakdown across active store feeds',
      breakdowns: [
        { label: 'WCAG 2.1 Image Alt-Text Coverage', value: '100%', percent: 100 },
        { label: 'Amazon Bullet Length Compliance', value: '96%', percent: 96 },
        { label: 'Multi-Language Translation Sync', value: '84%', percent: 84 },
        { label: 'Etsy 13-Tag Slot Utilization', value: '92%', percent: 92 },
      ],
    },
    automationsTab: {
      title: 'Marketplace Formatting Rules',
      subtitle: 'Platform-specific schema and export preferences',
      toggles: [
        {
          id: 'ds-1',
          title: 'Amazon Title & Prohibited Claim Guard',
          description: 'Automatically enforces 200-character limit and removes restricted promo words.',
          enabled: true,
          meta: 'Amazon US/EU',
        },
        {
          id: 'ds-2',
          title: 'WCAG Descriptive Alt-Text Generator',
          description: 'Creates screen-reader compliant alt tags for every uploaded product photo.',
          enabled: true,
          meta: 'Auto-enabled',
        },
        {
          id: 'ds-3',
          title: 'UTF-8 Shopify Bulk CSV Formatting',
          description: 'Outputs handle, HTML body, tags, and image alt columns ready for import.',
          enabled: true,
          meta: 'CSV v2',
        },
      ],
    },
  },

  'leadflow-ai': {
    productId: 'leadflow-ai',
    workspaceLabel: 'B2B Lead & Cold Email Engine',
    accountLabel: 'Outbound Growth · n8n Connected',
    navTabs: [
      {
        id: 'overview',
        label: 'Lead Scraper Queue',
        subtitle: 'Imported CSV & n8n decision-makers with custom AI icebreakers',
        icon: 'users',
      },
      {
        id: 'simulator',
        label: 'Icebreaker Studio',
        subtitle: 'Generate 2-sentence custom cold email openers for any prospect URL',
        icon: 'mail',
      },
      {
        id: 'analytics',
        label: 'Campaign Metrics',
        subtitle: 'Dispatch throughput, open rates, and monthly lead quota usage',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'n8n & Dispatch Hooks',
        subtitle: 'Configure scraper webhooks and automated outreach pacing',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Leads Captured', value: '1,420', delta: '56.8% of 2,500 quota', tone: 'neutral' },
      { label: 'Icebreakers Drafted', value: '980', delta: '100% custom', tone: 'emerald' },
      { label: 'Campaigns Dispatched', value: '740', delta: '12.4% reply rate', tone: 'emerald' },
      { label: 'n8n Webhook Runs', value: '18', delta: 'Zero errors', tone: 'amber' },
    ],
    tableTitle: 'Prospects & Personalized Icebreakers',
    columns: ['Prospect & Domain', 'AI Icebreaker Preview', 'Pipeline Value', 'Dispatch State'],
    statuses: ['Scraped', 'Draft Ready', 'Queued', 'Sent'],
    initialRows: makeRows(
      [
        {
          primary: 'Hannah Reyes · founder@brightdental.co',
          secondary: 'Saw your 2nd Austin clinic opening—loved the online portal.',
          metric: '$4,800/yr',
          status: 'Sent',
          detailSummary: 'Dispatched via n8n SMTP node. Prospect opened email twice.',
          actionLabel: 'Re-queue',
          nextStatus: 'Queued',
        },
        {
          primary: 'Omar Farooq · ops@swiftcargo.io',
          secondary: 'Noticed SwiftCargo expanded refrigerated routes to 4 hubs.',
          metric: '$9,600/yr',
          status: 'Draft Ready',
          detailSummary: '2-sentence custom Gemini icebreaker + 14-day trial CTA ready to approve.',
          actionLabel: 'Queue Send',
          nextStatus: 'Queued',
        },
        {
          primary: 'Liam O’Connor · growth@oakridgeacademy.org',
          secondary: 'Great piece on scaling IELTS prep across 3 campuses.',
          metric: '$3,200/yr',
          status: 'Queued',
          detailSummary: 'Scheduled for next morning batch window (9:30 AM local).',
          actionLabel: 'Mark Sent',
          nextStatus: 'Sent',
        },
        {
          primary: 'Priya Nair · ceo@vervecommerce.com',
          secondary: 'CSV import · Pending company homepage scrape',
          metric: '$6,000/yr',
          status: 'Scraped',
          detailSummary: 'Email MX validated; ready for Gemini icebreaker generation.',
          actionLabel: 'Draft Opener',
          nextStatus: 'Draft Ready',
        },
      ],
      'leadflow',
    ),
    quickAdd: {
      buttonLabel: 'Import Lead',
      primaryLabel: 'Lead Name & Email',
      primaryPlaceholder: 'e.g., Noah Patel · noah@cloudscale.io',
      secondaryLabel: 'Company Note / Hook',
      secondaryPlaceholder: 'e.g., Recently launched self-serve B2B tier',
      metricLabel: 'Estimated Value',
      metricDefault: '$5,400/yr',
      defaultStatus: 'Scraped',
    },
    simulator: {
      tabTitle: 'Icebreaker Tester',
      title: 'Craft a 2-Sentence Gemini Cold Email Icebreaker',
      description:
        'Input a company summary or LinkedIn note to preview LeadFlow AI inline cold outreach copy.',
      inputLabel: 'Company Website / Bio Snippet',
      defaultInput: 'BrightSmile Dental operates 4 clinics in Austin and handles 300+ patient calls weekly.',
      presets: [
        'BrightSmile Dental operates 4 clinics in Austin and handles 300+ patient calls weekly.',
        'SwiftCargo manages cold-chain freight across 18 regional warehouses.',
        'Oakridge Prep runs 12 IELTS & STEM coaching batches every semester.',
      ],
      actionLabel: 'Generate Icebreaker',
      run: (input) => ({
        headline: 'Custom 2-Sentence Opener & Body Ready',
        summary: `Based on "${input.slice(0, 85)}": Opened with a specific compliment on their multi-location expansion, tied directly to automating inbound booking/follow-up, and closed with a 10-minute walkthrough offer.`,
        highlights: [
          'Zero generic templates—personalized to company context',
          'Inline-editable before n8n campaign dispatch',
          'Includes automatic opt-out footer compliance',
        ],
        metrics: [
          { label: 'Opener Length', value: '34 words' },
          { label: 'Tone', value: 'Conversational' },
          { label: 'n8n Trigger', value: 'Ready' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Outreach Funnel Metrics',
      subtitle: 'Pipeline efficiency from lead import to positive reply',
      breakdowns: [
        { label: 'Email Verification Pass Rate', value: '97.2%', percent: 97 },
        { label: 'Custom Icebreakers Approved', value: '91.5%', percent: 92 },
        { label: 'Open Rate (Last 500 Sends)', value: '61.8%', percent: 62 },
        { label: 'Positive Reply Rate', value: '12.4%', percent: 12 },
      ],
    },
    automationsTab: {
      title: 'n8n Scraper & Dispatch Controls',
      subtitle: 'Manage webhook pipelines and daily outreach limits',
      toggles: [
        {
          id: 'lf-1',
          title: 'n8n Lead Enrichment Webhook',
          description: 'Automatically enriches CSV uploads with role and company summary.',
          enabled: true,
          meta: 'Webhook active',
        },
        {
          id: 'lf-2',
          title: 'Business-Hours Send Window',
          description: 'Queues outgoing messages strictly between 8:30 AM and 4:30 PM recipient time.',
          enabled: true,
          meta: 'Timezone aware',
        },
        {
          id: 'lf-3',
          title: 'Auto-Pause on Reply',
          description: 'Removes prospects from follow-up cadence immediately upon reply.',
          enabled: true,
          meta: 'Active',
        },
      ],
    },
  },

  'billflow-ai': {
    productId: 'billflow-ai',
    workspaceLabel: 'AI Invoicing & Receipt OCR',
    accountLabel: 'Finance & Tax Desk · Multi-Currency',
    navTabs: [
      {
        id: 'overview',
        label: 'Invoice & Cashflow',
        subtitle: 'Multi-currency client invoices, tax tracking, and settlement status',
        icon: 'creditCard',
      },
      {
        id: 'simulator',
        label: 'Receipt OCR Scanner',
        subtitle: 'Extract vendor, date, tax, and category from raw receipt notes or text',
        icon: 'fileText',
      },
      {
        id: 'analytics',
        label: 'Revenue & Tax Summary',
        subtitle: 'Monthly net profit, expense categories, and receivable aging',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Reminders & Currencies',
        subtitle: 'Automated overdue nudges and multi-currency tax rules',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Revenue (MTD)', value: '$42,680', delta: '+16.2% MoM', tone: 'emerald' },
      { label: 'Operating Expenses', value: '$11,420', delta: '84 OCR receipts', tone: 'neutral' },
      { label: 'Net Profit', value: '$31,260', delta: '73.2% margin', tone: 'emerald' },
      { label: 'Pending Receivables', value: '$6,850', delta: '3 open invoices', tone: 'amber' },
    ],
    tableTitle: 'Client Invoices & OCR Expenses',
    columns: ['Invoice / Vendor', 'Billing Track & Currency', 'Amount', 'Payment Status'],
    statuses: ['Paid', 'Sent', 'Overdue', 'Draft'],
    initialRows: makeRows(
      [
        {
          primary: 'INV-2048 · Apex Logistics Retainer',
          secondary: 'USD Wire / AirTM · Due Dec 15, 2026',
          metric: '$4,800.00',
          status: 'Paid',
          detailSummary: 'PDF receipt issued and reconciled against Q4 revenue ledger.',
          actionLabel: 'Re-open',
          nextStatus: 'Sent',
        },
        {
          primary: 'INV-2049 · MedCare Automation Sprint',
          secondary: 'USD · Due Dec 18, 2026 · 3 line items',
          metric: '$2,400.00',
          status: 'Sent',
          detailSummary: 'Payment link viewed by client finance team. Auto-reminder set for +3d.',
          actionLabel: 'Mark Paid',
          nextStatus: 'Paid',
        },
        {
          primary: 'INV-2044 · Nordic Fleet Custom API',
          secondary: 'EUR (€3,950) · 4 days past due',
          metric: '$4,250.00',
          status: 'Overdue',
          detailSummary: 'Automated polite reminder email queued for tomorrow 9:00 AM.',
          actionLabel: 'Mark Paid',
          nextStatus: 'Paid',
        },
        {
          primary: 'OCR-882 · Cloudflare & Firebase Usage',
          secondary: 'Infrastructure Expense · Tax Deductible',
          metric: '$318.40',
          status: 'Draft',
          detailSummary: 'Extracted vendor, invoice date, and VAT ID cleanly via Receipt OCR.',
          actionLabel: 'Approve Expense',
          nextStatus: 'Paid',
        },
      ],
      'billflow',
    ),
    quickAdd: {
      buttonLabel: 'Create Invoice',
      primaryLabel: 'Invoice # & Client',
      primaryPlaceholder: 'e.g., INV-2051 · UrbanCart D2C',
      secondaryLabel: 'Currency & Due Date',
      secondaryPlaceholder: 'e.g., USD · Due Dec 28, 2026',
      metricLabel: 'Invoice Total',
      metricDefault: '$1,650.00',
      defaultStatus: 'Draft',
    },
    simulator: {
      tabTitle: 'Receipt OCR & Draft',
      title: 'Test AI Receipt OCR & Natural-Language Invoice Drafting',
      description:
        'Paste a messy receipt text or billing instruction to extract structured line items, tax, and category.',
      inputLabel: 'Receipt Text or Billing Prompt',
      defaultInput: 'AWS Cloud Services Invoice #9921 - Dec 04, 2026 - Compute & S3 Storage $412.50 + Tax $33.00 = $445.50',
      presets: [
        'AWS Cloud Services Invoice #9921 - Compute & Storage $412.50 + Tax $33.00 = $445.50',
        'Bill Acme Corp $2,400 for 30-day WhatsApp Automation Sprint + $350 setup fee',
        'Delta Air Lines client onsite travel receipt - $620.00 Nov 28',
      ],
      actionLabel: 'Extract Line Items & Tax',
      run: (input) => ({
        headline: 'Structured Ledger Entry Extracted (Tax Ready)',
        summary: `Parsed "${input.slice(0, 85)}". Automatically split subtotal vs. deductible tax, tagged vendor category ("Cloud Infrastructure / Client Services"), and formatted multi-currency PDF ready for export.`,
        highlights: [
          'Vendor, date, currency, and tax separated cleanly',
          'Synced to Net Profit & Tax Readiness summary',
          '1-click PDF invoice print or CSV export available',
        ],
        metrics: [
          { label: 'OCR Confidence', value: '99.4%' },
          { label: 'Currency', value: 'USD' },
          { label: 'Ledger Sync', value: 'Ready' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Cashflow & Expense Breakdown',
      subtitle: 'Operating margins and tax allocation for the current quarter',
      breakdowns: [
        { label: 'Gross Profit Margin', value: '73.2%', percent: 73 },
        { label: 'On-Time Invoice Collection', value: '88.5%', percent: 89 },
        { label: 'Receipts Auto-Categorized via OCR', value: '96.0%', percent: 96 },
        { label: 'Tax Reserve Funded', value: '100%', percent: 100 },
      ],
    },
    automationsTab: {
      title: 'Billing & Reconciliation Rules',
      subtitle: 'Streamline payment follow-ups and accounting exports',
      toggles: [
        {
          id: 'bf-1',
          title: '3-Day & Overdue Payment Nudges',
          description: 'Sends branded email reminders with PDF attachment on unpaid invoices.',
          enabled: true,
          meta: 'Active',
        },
        {
          id: 'bf-2',
          title: 'Auto-Tag Deductible SaaS Expenses',
          description: 'Classifies hosting, travel, and contractor receipts for tax prep.',
          enabled: true,
          meta: '14 rules',
        },
        {
          id: 'bf-3',
          title: 'Live FX Rate Conversion to USD Base',
          description: 'Normalizes EUR, GBP, and BDT receipts in consolidated profit charts.',
          enabled: true,
          meta: 'Daily FX',
        },
      ],
    },
  },

  'clipforge-ai': {
    productId: 'clipforge-ai',
    workspaceLabel: 'Video Repurposing & Viral Clip Studio',
    accountLabel: 'Creator Media Desk · 9:16 & Threads',
    navTabs: [
      {
        id: 'overview',
        label: 'Viral Clip Queue',
        subtitle: 'Extracted vertical 9:16 clips with dynamic captions and hook ratings',
        icon: 'video',
      },
      {
        id: 'simulator',
        label: 'Hook & Thread Studio',
        subtitle: 'Turn any video transcript snippet into a viral X thread and LinkedIn post',
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Channel Output Stats',
        subtitle: 'Minutes processed, caption exports, and multi-platform scheduling',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Brand Kit & Captions',
        subtitle: 'Configure typography presets, safe zones, and 1080p/4K export defaults',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Minutes Processed', value: '312 / 400', delta: 'Pro Creator plan', tone: 'neutral' },
      { label: '9:16 Clips Exported', value: '48', delta: 'Watermark-free HD', tone: 'emerald' },
      { label: 'Threads & Posts', value: '36', delta: 'X + LinkedIn + Blog', tone: 'emerald' },
      { label: 'Avg Clip Length', value: '41 sec', delta: 'Optimal retention', tone: 'amber' },
    ],
    tableTitle: 'Extracted Clips & Social Assets',
    columns: ['Clip Hook & Timestamp', 'Target Format & Aspect', 'Duration / Captions', 'Publish Status'],
    statuses: ['Ready to Export', 'Scheduled', 'Published', 'Rendering'],
    initialRows: makeRows(
      [
        {
          primary: 'Why 80% of Agencies Lose Leads in 5 Mins',
          secondary: '04:12 - 04:56 · Reels, TikTok, Shorts (9:16)',
          metric: '44s · Dynamic Sub',
          status: 'Ready to Export',
          detailSummary: 'Hormozi-style highlighted captions synced at 60fps; X thread attached.',
          actionLabel: 'Schedule Post',
          nextStatus: 'Scheduled',
        },
        {
          primary: '3 WhatsApp Automations That Cut Support',
          secondary: '12:08 - 12:49 · YouTube Shorts + LinkedIn',
          metric: '41s · Brand Kit A',
          status: 'Scheduled',
          detailSummary: 'Queued for tomorrow 10:00 AM alongside 7-tweet breakdown thread.',
          actionLabel: 'Mark Published',
          nextStatus: 'Published',
        },
        {
          primary: 'Podcast Ep #42: Bootstrapping Vertical SaaS',
          secondary: 'SEO Mini Blog + LinkedIn Carousel Text',
          metric: '920 words · Draft',
          status: 'Published',
          detailSummary: 'Published to company blog with embedded clip preview.',
          actionLabel: 'Re-export',
          nextStatus: 'Ready to Export',
        },
        {
          primary: 'Live Demo Walkthrough: AI Receipt OCR',
          secondary: '01:30 - 02:05 · Product Hunt Reel',
          metric: '35s · 1080p HD',
          status: 'Rendering',
          detailSummary: 'Applying high-contrast yellow/emerald keyword caption highlights.',
          actionLabel: 'Complete Render',
          nextStatus: 'Ready to Export',
        },
      ],
      'clipforge',
    ),
    quickAdd: {
      buttonLabel: 'Add Video Clip',
      primaryLabel: 'Hook Title',
      primaryPlaceholder: 'e.g., How We Automated 110 Hours a Month',
      secondaryLabel: 'Source Timestamp & Platform',
      secondaryPlaceholder: 'e.g., 08:20 - 09:02 · Reels & Shorts',
      metricLabel: 'Format & Captions',
      metricDefault: '42s · Dynamic Sub',
      defaultStatus: 'Rendering',
    },
    simulator: {
      tabTitle: 'Transcript Repurposer',
      title: 'Convert Video Transcript into Viral Hook, X Thread & LinkedIn Post',
      description:
        'Paste a short podcast or YouTube segment to preview ClipForge AI multi-format content extraction.',
      inputLabel: 'Video Transcript Excerpt',
      defaultInput:
        'Most clinics spend 3 hours every morning confirming appointments manually. When we switched their intake to an automated WhatsApp pipeline, response time dropped under 15 seconds and no-shows fell by 40%.',
      presets: [
        'Most clinics spend 3 hours daily confirming appointments manually—WhatsApp AI cut wait times under 15s.',
        'Stop building generic chatbots. Vertical SaaS tools trained on one workflow win 10x faster.',
        'Here is how our 30-day automation sprint replaces 110 hours of manual spreadsheet copy-pasting.',
      ],
      actionLabel: 'Extract Viral Clips & Posts',
      run: (input) => ({
        headline: '1 Vertical 9:16 Clip + 5-Post X Thread + LinkedIn Post Ready',
        summary: `Analyzed "${input.slice(0, 85)}". Hooked with the 15-second speed contrast, highlighted power phrases for 9:16 kinetic captions, and packaged an SEO-friendly LinkedIn narrative.`,
        highlights: [
          '9:16 dynamic caption timestamps generated',
          '5-part X thread formatted with crisp hook & CTA',
          'LinkedIn story post + 350-word mini blog outline ready',
        ],
        metrics: [
          { label: 'Clip Length', value: '38 sec' },
          { label: 'Aspect Ratio', value: '9:16 HD' },
          { label: 'Assets Created', value: '4 Formats' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Content Repurposing Efficiency',
      subtitle: 'Multi-channel output generated per uploaded source video',
      breakdowns: [
        { label: '9:16 Short Clips Ready on First Pass', value: '92%', percent: 92 },
        { label: 'Dynamic Caption Word Accuracy', value: '98.8%', percent: 99 },
        { label: 'LinkedIn & X Thread Reuse Rate', value: '84%', percent: 84 },
        { label: '1080p Render Speed vs Real-Time', value: '6.2x', percent: 88 },
      ],
    },
    automationsTab: {
      title: 'Caption & Brand Kit Presets',
      subtitle: 'Standardize aspect ratios, fonts, and watermark-free exports',
      toggles: [
        {
          id: 'cf-1',
          title: 'Active-Speaker Auto-Reframe (9:16)',
          description: 'Keeps speaker centered in vertical crops from 16:9 widescreen podcasts.',
          enabled: true,
          meta: 'Face tracking',
        },
        {
          id: 'cf-2',
          title: 'Keyword Emphasis Caption Styling',
          description: 'Highlights high-retention verbs and numbers in brand emerald/gold.',
          enabled: true,
          meta: 'Preset active',
        },
        {
          id: 'cf-3',
          title: 'Auto-Generate Companion X & LinkedIn Drafts',
          description: 'Produces matching written posts for every exported video clip.',
          enabled: true,
          meta: 'Multi-format',
        },
      ],
    },
  },

  'voxflow-ai': {
    productId: 'voxflow-ai',
    workspaceLabel: 'Neural Voice Agent Console',
    accountLabel: 'Telephony & Support · Pro ($15/m)',
    navTabs: [
      {
        id: 'overview',
        label: 'Call Logs & Sentiment',
        subtitle: 'Inbound/outbound AI calls, booking outcomes, and transcript logs',
        icon: 'phone',
      },
      {
        id: 'simulator',
        label: 'Live Call Simulator',
        subtitle: 'Test how your AI voice agent handles inbound booking & customer triage',
        icon: 'message',
      },
      {
        id: 'analytics',
        label: 'Voice Minute Balance',
        subtitle: 'Track included minutes, multi-language handling, and booking conversions',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Agents & Integrations',
        subtitle: 'CRM booking webhooks, voice templates, and Zapier/Make triggers',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'AI Voice Minutes', value: '198 / 350', delta: 'Pro tier · 152 left', tone: 'neutral' },
      { label: 'Active Voice Agents', value: '3 / 3', delta: 'Multi-language ready', tone: 'emerald' },
      { label: 'Calls Answered (<1s)', value: '284', delta: 'Zero missed calls', tone: 'emerald' },
      { label: 'Appointments Booked', value: '47', delta: 'Calendar synced', tone: 'amber' },
    ],
    tableTitle: 'Recent AI Voice Call Transcripts',
    columns: ['Caller & Agent', 'Call Outcome & Summary', 'Duration / Sentiment', 'Call State'],
    statuses: ['Booked', 'Resolved', 'Follow-Up', 'Missed'],
    initialRows: makeRows(
      [
        {
          primary: '+1 (512) 489-2019 · Emma (Receptionist)',
          secondary: 'Booked dental cleaning for Friday 10:30 AM',
          metric: '2m 14s · Positive',
          status: 'Booked',
          detailSummary: 'Synced slot to Google Calendar and texted confirmation link.',
          actionLabel: 'Archive',
          nextStatus: 'Resolved',
        },
        {
          primary: '+44 20 7946 0812 · Liam (Support)',
          secondary: 'Checked order shipping & resolved customs query',
          metric: '1m 48s · Positive',
          status: 'Resolved',
          detailSummary: 'Full transcript and 2 extracted action items logged.',
          actionLabel: 'Flag Follow-Up',
          nextStatus: 'Follow-Up',
        },
        {
          primary: '+1 (415) 901-3342 · Marcus (Outbound)',
          secondary: 'Prospect requested pricing deck + callback Thu',
          metric: '3m 05s · Neutral',
          status: 'Follow-Up',
          detailSummary: 'CRM webhook triggered HubSpot task for Thursday morning.',
          actionLabel: 'Mark Booked',
          nextStatus: 'Booked',
        },
        {
          primary: '+880 1711-842100 · Emma (Bilingual)',
          secondary: 'Answered billing inquiry in English & Bangla',
          metric: '1m 52s · Positive',
          status: 'Resolved',
          detailSummary: 'Multi-language auto-detection switched seamlessly mid-call.',
          actionLabel: 'Flag Follow-Up',
          nextStatus: 'Follow-Up',
        },
      ],
      'voxflow',
    ),
    quickAdd: {
      buttonLabel: 'Log Test Call',
      primaryLabel: 'Caller & Agent',
      primaryPlaceholder: 'e.g., +1 (312) 555-0194 · Emma Reception',
      secondaryLabel: 'Call Summary',
      secondaryPlaceholder: 'e.g., Scheduled consultation for Monday 2 PM',
      metricLabel: 'Duration & Sentiment',
      metricDefault: '1m 45s · Positive',
      defaultStatus: 'Booked',
    },
    simulator: {
      tabTitle: 'Voice Call Tester',
      title: 'Simulate Live AI Voice Agent Response & Post-Call Extraction',
      description:
        'Enter what a caller says on the phone to test VoxFlow AI spoken script response and calendar extraction.',
      inputLabel: 'Caller Spoken Input',
      defaultInput: 'Hi, I need to book a consultation for next Tuesday afternoon and check your trial policy.',
      presets: [
        'Hi, I need to book a consultation for next Tuesday afternoon and check your trial policy.',
        'Can I switch my Friday morning appointment to Monday at 11 AM?',
        'Do you support Bangla and Spanish callers on the same phone line?',
      ],
      actionLabel: 'Simulate Voice Turn',
      run: (input) => ({
        headline: 'Natural Voice Reply Generated · Calendar Action Extracted',
        summary: `Caller: "${input.slice(0, 85)}". Agent replied smoothly in < 600ms offering Tuesday 2:00 PM or 3:30 PM, confirmed the 14-day free trial details, and logged an instant booking webhook.`,
        highlights: [
          'Sub-second conversational voice turn pacing',
          'Multi-language intent detection verified',
          'Post-call summary & calendar JSON pushed to CRM',
        ],
        metrics: [
          { label: 'Voice Latency', value: '540 ms' },
          { label: 'Sentiment', value: 'Positive' },
          { label: 'CRM Webhook', value: 'Booked' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Voice Infrastructure Telemetry',
      subtitle: 'Call containment, multi-language usage, and calendar booking rates',
      breakdowns: [
        { label: 'Inbound First-Ring Answer Rate', value: '100%', percent: 100 },
        { label: 'Calls Resolved Without Transfer', value: '87.4%', percent: 87 },
        { label: 'Calendar Booking Conversion', value: '44.0%', percent: 44 },
        { label: 'Included Monthly Minutes Used', value: '56.5%', percent: 57 },
      ],
    },
    automationsTab: {
      title: 'Voice Templates & CRM Webhooks',
      subtitle: 'Configure agent templates, calendar sync, and Zapier/Make webhooks',
      toggles: [
        {
          id: 'vf-1',
          title: 'Calendar Booking & Conflict Check',
          description: 'Verifies live availability before confirming caller appointment times.',
          enabled: true,
          meta: 'Google + Cal.com',
        },
        {
          id: 'vf-2',
          title: 'Multi-Language Voice Auto-Switch',
          description: 'Detects English, Bangla, Spanish, and Arabic seamlessly on inbound calls.',
          enabled: true,
          meta: 'Pro enabled',
        },
        {
          id: 'vf-3',
          title: 'Post-Call Transcript & Zapier Webhook',
          description: 'Dispatches structured call JSON and sentiment tags when a call ends.',
          enabled: true,
          meta: 'Connected',
        },
      ],
    },
  },

  'eduflow-ai': {
    productId: 'eduflow-ai',
    workspaceLabel: 'Multi-Tenant School & College ERP',
    accountLabel: 'Oakridge International Academy · 640 Students',
    navTabs: [
      {
        id: 'overview',
        label: 'Student & Fee Ledger',
        subtitle: 'Enrollment roster, daily attendance, and recurring USD tuition invoices',
        icon: 'users',
      },
      {
        id: 'simulator',
        label: '4.0 GPA Report Builder',
        subtitle: 'Compute weighted 4.0 GPA report cards and parent portal digests',
        icon: 'checkSquare',
      },
      {
        id: 'analytics',
        label: 'Campus & MRR Metrics',
        subtitle: 'Tuition collection rate, daily attendance, and parent portal logins',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Billing & Parent Alerts',
        subtitle: 'AirTM/bKash/Nagad recurring tuition and automated absent notifications',
        icon: 'creditCard',
      },
    ],
    kpis: [
      { label: 'Active Students', value: '642', delta: 'Growth plan (1,000 cap)', tone: 'neutral' },
      { label: 'Tuition Collected', value: '$58,400', delta: '94.8% on-time', tone: 'emerald' },
      { label: 'Attendance Rate', value: '96.2%', delta: 'Today across 18 grades', tone: 'emerald' },
      { label: 'GPA Reports Issued', value: '618', delta: 'Fall 2026 term', tone: 'amber' },
    ],
    tableTitle: 'Student Academic & Tuition Records',
    columns: ['Student & Grade', 'GPA / Attendance', 'Term Tuition', 'Account Status'],
    statuses: ['Paid & Active', 'Fee Pending', 'Honor Roll', 'Grace Period'],
    initialRows: makeRows(
      [
        {
          primary: 'Zara Chowdhury · Grade 11 Science',
          secondary: 'GPA 3.92 · 98% Attendance · Parent Portal Linked',
          metric: '$450.00 Paid',
          status: 'Honor Roll',
          detailSummary: 'Fall 2026 PDF report card downloaded by guardian.',
          actionLabel: 'Verify Paid',
          nextStatus: 'Paid & Active',
        },
        {
          primary: 'Ethan Brooks · Grade 10 STEM',
          secondary: 'GPA 3.64 · 95% Attendance · AirTM Verified',
          metric: '$450.00 Paid',
          status: 'Paid & Active',
          detailSummary: 'Recurring monthly tuition cleared with automated receipt.',
          actionLabel: 'Flag Honor Roll',
          nextStatus: 'Honor Roll',
        },
        {
          primary: 'Amina Sultana · Grade 9 Arts',
          secondary: 'GPA 3.78 · 94% Attendance · Invoice #EF-902',
          metric: '$420.00 Due',
          status: 'Fee Pending',
          detailSummary: 'Automated reminder scheduled via Parent Portal & Email.',
          actionLabel: 'Mark Paid',
          nextStatus: 'Paid & Active',
        },
        {
          primary: 'Lucas Meyer · Grade 12 IB',
          secondary: 'GPA 3.85 · 91% Attendance · 7-day grace active',
          metric: '$520.00 Due',
          status: 'Grace Period',
          detailSummary: 'Parent notified of upcoming recurring card retry.',
          actionLabel: 'Mark Paid',
          nextStatus: 'Paid & Active',
        },
      ],
      'eduflow',
    ),
    quickAdd: {
      buttonLabel: 'Enroll Student',
      primaryLabel: 'Student Name & Grade',
      primaryPlaceholder: 'e.g., Mia Khan · Grade 11 Commerce',
      secondaryLabel: 'GPA & Attendance Note',
      secondaryPlaceholder: 'e.g., GPA 3.70 · 97% Attendance',
      metricLabel: 'Term Fee',
      metricDefault: '$450.00 Paid',
      defaultStatus: 'Paid & Active',
    },
    simulator: {
      tabTitle: 'GPA Calculator',
      title: 'Generate Student 4.0 GPA Summary & Guardian Report Note',
      description:
        'Enter subject scores to preview EduFlow automatic 4.0 GPA calculation and parent report summary.',
      inputLabel: 'Subject Scores (e.g., Math 94, Physics 89, English 91, CS 96)',
      defaultInput: 'Math 94, Physics 89, English 91, Computer Science 96, Chemistry 86',
      presets: [
        'Math 94, Physics 89, English 91, Computer Science 96, Chemistry 86',
        'Biology 88, Literature 92, History 85, Calculus 90',
        'Economics 95, Accounting 93, Statistics 91, Business 94',
      ],
      actionLabel: 'Calculate GPA & Report Card',
      run: (input) => {
        const nums = input.match(/\d+/g)?.map(Number).filter((n) => n >= 0 && n <= 100) ?? [90];
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        const gpa = Math.min(4.0, Math.max(1.0, (avg / 100) * 4.05)).toFixed(2);
        return {
          headline: `Calculated Term GPA: ${gpa} / 4.00 · Parent PDF Ready`,
          summary: `Evaluated ${nums.length} subjects (Mean ${avg.toFixed(1)}%). Generated signed academic standing card, attendance digest, and 1-click Parent Portal publish payload.`,
          highlights: [
            'Weighted 4.0 scale applied across all listed courses',
            'Dean’s Honor standing flagged automatically above 3.75',
            'Ready for guardian PDF portal & email notification',
          ],
          metrics: [
            { label: 'Term GPA', value: `${gpa} / 4.0` },
            { label: 'Course Average', value: `${avg.toFixed(1)}%` },
            { label: 'Portal PDF', value: 'Ready' },
          ],
        };
      },
    },
    analyticsTab: {
      title: 'Campus Academic & Billing Health',
      subtitle: 'Cross-grade attendance, GPA averages, and recurring fee adherence',
      breakdowns: [
        { label: 'Daily Attendance Rate', value: '96.2%', percent: 96 },
        { label: 'Monthly Tuition Auto-Collection', value: '94.8%', percent: 95 },
        { label: 'Parent Portal Engagement', value: '88.1%', percent: 88 },
        { label: 'Honor Roll Eligibility (GPA >= 3.75)', value: '34.0%', percent: 34 },
      ],
    },
    automationsTab: {
      title: 'School ERP Automations',
      subtitle: 'Recurring billing gateways and parent communication workflows',
      toggles: [
        {
          id: 'ef-1',
          title: 'Automated Monthly Tuition Batching',
          description: 'Issues multi-currency invoices on the 1st of every month via AirTM, bKash & Nagad.',
          enabled: true,
          meta: '642 invoices/mo',
        },
        {
          id: 'ef-2',
          title: 'Daily Absent Alert to Guardians',
          description: 'Notifies parents within 15 minutes of morning homeroom roll call.',
          enabled: true,
          meta: 'SMS + Portal',
        },
        {
          id: 'ef-3',
          title: 'Grace-Period Auto-Suspend Guard',
          description: 'Sends 3 reminders before restricting overdue portal downloads.',
          enabled: true,
          meta: '7-day grace',
        },
      ],
    },
  },

  'coachpulse-ai': {
    productId: 'coachpulse-ai',
    workspaceLabel: 'Coaching & Client Operations Hub',
    accountLabel: 'Beacon Prep Studio · Pro ($15/m)',
    navTabs: [
      {
        id: 'overview',
        label: 'Client & Session Hub',
        subtitle: 'Active clients, AI session action-items, and automated SMS/WhatsApp reminders',
        icon: 'calendar',
      },
      {
        id: 'simulator',
        label: 'AI Session Summarizer',
        subtitle: 'Convert raw coaching session notes into client action items & progress logs',
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Client Progress & Sync',
        subtitle: 'Attendance adherence, reminder delivery, and calendar utilization',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Reminders & Calendar',
        subtitle: 'Automated SMS, WhatsApp, and email session reminder workflows',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Active Clients', value: '38 / 50', delta: 'Pro ($15/mo)', tone: 'emerald' },
      { label: 'Sessions This Week', value: '64', delta: 'Calendar synced', tone: 'neutral' },
      { label: 'Reminder Delivery', value: '98.4%', delta: 'SMS + WhatsApp', tone: 'emerald' },
      { label: 'Action Items Tracked', value: '142', delta: '89% completed', tone: 'amber' },
    ],
    tableTitle: 'Active Coaching Clients & Action Items',
    columns: ['Client & Track', 'Next Session & Reminder', 'Progress / Action Items', 'Client Status'],
    statuses: ['On Track', 'Action Due', 'Rescheduled', 'Completed'],
    initialRows: makeRows(
      [
        {
          primary: 'Nusrat Jahan · Executive Leadership',
          secondary: 'Thu 3:00 PM · WhatsApp Reminder Sent',
          metric: '4/4 actions done',
          status: 'On Track',
          detailSummary: 'AI summary from last call shared with automated prep checklist.',
          actionLabel: 'Complete Cycle',
          nextStatus: 'Completed',
        },
        {
          primary: 'Daniel Cho · IELTS Band 8.0 Prep',
          secondary: 'Fri 5:30 PM · SMS Reminder Queued',
          metric: '2/3 drills done',
          status: 'Action Due',
          detailSummary: 'Mock speaking test feedback & vocabulary drills assigned.',
          actionLabel: 'Mark On Track',
          nextStatus: 'On Track',
        },
        {
          primary: 'Tariqul Islam · SaaS Founder Cohort',
          secondary: 'Mon 11:00 AM · Calendar Synced',
          metric: '5/6 milestones',
          status: 'On Track',
          detailSummary: 'Action-item tracker synced to Notion & Google Calendar.',
          actionLabel: 'Complete Cycle',
          nextStatus: 'Completed',
        },
        {
          primary: 'Maya Kapoor · Career Transition',
          secondary: 'Moved to Wed 4:00 PM · Email Confirmed',
          metric: '1/3 actions done',
          status: 'Rescheduled',
          detailSummary: 'Automated calendar reschedule completed with updated prep notes.',
          actionLabel: 'Mark On Track',
          nextStatus: 'On Track',
        },
      ],
      'coachpulse',
    ),
    quickAdd: {
      buttonLabel: 'Add Client',
      primaryLabel: 'Client Name & Program',
      primaryPlaceholder: 'e.g., Karim Uddin · Math Olympiad Batch',
      secondaryLabel: 'Next Session & Reminder Channel',
      secondaryPlaceholder: 'e.g., Sat 4:00 PM · WhatsApp Alert',
      metricLabel: 'Progress Metric',
      metricDefault: '0/3 actions done',
      defaultStatus: 'Action Due',
    },
    simulator: {
      tabTitle: 'Session Summary AI',
      title: 'Generate AI Coaching Session Summary & Action-Item Checklist',
      description:
        'Paste quick coaching call notes to produce structured progress tracking and an automated WhatsApp follow-up.',
      inputLabel: 'Raw Session Notes',
      defaultInput:
        'Reviewed Q4 client pipeline with Nusrat. Blocked 2 hours daily for outbound calls, fixed pricing deck slide 4, next review Thursday 3 PM.',
      presets: [
        'Reviewed Q4 pipeline with Nusrat. Blocked 2h daily for outbound, fixed pricing deck, next call Thu 3 PM.',
        'Completed HSC Physics practice set #4 with Ariful—needs extra work on optics derivations before Sunday.',
        'IELTS Speaking mock 7.5—focus on coherence transitions and 2-minute cue card pacing.',
      ],
      actionLabel: 'Generate Action Summary',
      run: (input) => ({
        headline: 'AI Session Summary & 3 Action Items Extracted',
        summary: `Session Notes: "${input.slice(0, 85)}". Built client-facing recap, assigned 3 measurable action items with due dates, and queued a calendar-synced WhatsApp reminder.`,
        highlights: [
          'Action items added to client progress dashboard',
          'WhatsApp & Email recap formatted for 1-click send',
          'Next session locked on synced Google Calendar',
        ],
        metrics: [
          { label: 'Actions Extracted', value: '3 Tasks' },
          { label: 'Reminder Channel', value: 'SMS + WA' },
          { label: 'Calendar Sync', value: 'Verified' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Client Outcomes & Reminder Performance',
      subtitle: 'Engagement metrics across active coaching cohorts',
      breakdowns: [
        { label: 'Session Attendance Rate', value: '95.8%', percent: 96 },
        { label: 'Client Action-Item Completion', value: '89.0%', percent: 89 },
        { label: 'SMS & WhatsApp Open Rate', value: '98.4%', percent: 98 },
        { label: 'Calendar Auto-Sync Accuracy', value: '100%', percent: 100 },
      ],
    },
    automationsTab: {
      title: 'Coaching Reminder & Portal Controls',
      subtitle: 'Configure automated follow-ups and white-label portal preferences',
      toggles: [
        {
          id: 'cp-1',
          title: 'Automated SMS & WhatsApp Session Reminders',
          description: 'Dispatches friendly check-ins 24 hours and 1 hour prior to each session.',
          enabled: true,
          meta: 'Pro feature',
        },
        {
          id: 'cp-2',
          title: 'AI Post-Session Action Tracker',
          description: 'Converts call transcripts into checkable client milestones automatically.',
          enabled: true,
          meta: 'Active',
        },
        {
          id: 'cp-3',
          title: 'Two-Way Google & Outlook Calendar Sync',
          description: 'Prevents double-bookings across group batches and 1:1 sessions.',
          enabled: true,
          meta: 'Synced',
        },
      ],
    },
  },

  'growbiz-erp': {
    productId: 'growbiz-erp',
    workspaceLabel: 'Multi-Tenant B2B ERP Console',
    accountLabel: 'Northstar Trading Co. · Isolated Tenant',
    navTabs: [
      {
        id: 'overview',
        label: 'Inventory & Sales',
        subtitle: 'Live SKU stock alerts, GST/VAT invoices, and isolated ledger operations',
        icon: 'package',
      },
      {
        id: 'simulator',
        label: 'GST/VAT Invoice Studio',
        subtitle: 'Preview instant tax calculation and low-stock reorder triggers',
        icon: 'creditCard',
      },
      {
        id: 'analytics',
        label: 'Profit & Expense Margin',
        subtitle: 'Consolidated revenue, approved expenses, and monthly payroll costs',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Payroll & Tenant Rules',
        subtitle: 'Salary sheet generation, approval gates, and billing workflows',
        icon: 'shield',
      },
    ],
    kpis: [
      { label: 'Monthly Revenue', value: '$128,450', delta: '+14.1% MoM', tone: 'emerald' },
      { label: 'SKUs Tracked', value: '842', delta: '6 low-stock alerts', tone: 'amber' },
      { label: 'Pending Expenses', value: '$4,120', delta: '5 awaiting approval', tone: 'amber' },
      { label: 'Payroll Status', value: '$38,900', delta: '28 staff ready', tone: 'emerald' },
    ],
    tableTitle: 'Inventory, Sales & Expense Ledger',
    columns: ['Record / SKU Item', 'Department & Tenant Ref', 'Amount / Stock Level', 'Approval Status'],
    statuses: ['In Stock', 'Low Stock', 'Approved', 'Pending Approval'],
    initialRows: makeRows(
      [
        {
          primary: 'SKU-402 · Industrial Barcode Scanner',
          secondary: 'Main Warehouse · Reorder point: 25 units',
          metric: '14 units left',
          status: 'Low Stock',
          detailSummary: 'PO #884 drafted automatically to primary distributor.',
          actionLabel: 'Restock +50',
          nextStatus: 'In Stock',
        },
        {
          primary: 'GST-9914 · Metro Wholesale Distribution',
          secondary: 'Sales Ledger · 15% VAT Included',
          metric: '$18,400.00',
          status: 'Approved',
          detailSummary: 'PDF tax invoice dispatched with automated AirTM/Bank settlement instructions.',
          actionLabel: 'Review',
          nextStatus: 'Pending Approval',
        },
        {
          primary: 'EXP-310 · Regional Fleet Fuel Batch',
          secondary: 'Operations Dept · Receipt Attached',
          metric: '$1,280.00',
          status: 'Pending Approval',
          detailSummary: 'Awaiting Company Admin verification before posting to GL.',
          actionLabel: 'Approve Expense',
          nextStatus: 'Approved',
        },
        {
          primary: 'SKU-118 · Thermal Receipt Rolls (Box 50)',
          secondary: 'Retail Supply · Bin C4',
          metric: '210 boxes',
          status: 'In Stock',
          detailSummary: 'Healthy inventory buffer for 6 weeks at current sales velocity.',
          actionLabel: 'Flag Low',
          nextStatus: 'Low Stock',
        },
      ],
      'erp',
    ),
    quickAdd: {
      buttonLabel: 'Log ERP Entry',
      primaryLabel: 'SKU or Invoice Title',
      primaryPlaceholder: 'e.g., EXP-314 · Warehouse Forklift Service',
      secondaryLabel: 'Department & Note',
      secondaryPlaceholder: 'e.g., Logistics · Receipt Uploaded',
      metricLabel: 'Amount / Qty',
      metricDefault: '$640.00',
      defaultStatus: 'Pending Approval',
    },
    simulator: {
      tabTitle: 'Invoice & Tax Calc',
      title: 'Simulate GST/VAT Invoice & Margin Impact',
      description:
        'Enter an invoice subtotal and tax rate or product line to calculate total tax, net margin, and ledger posting.',
      inputLabel: 'Line Item Description & Subtotal',
      defaultInput: '40x Barcode Scanners @ $145 each ($5,800 subtotal) with 15% GST/VAT',
      presets: [
        '40x Barcode Scanners @ $145 each ($5,800 subtotal) with 15% GST/VAT',
        'Monthly Enterprise Distribution Retainer $12,000 + 5% Service Tax',
        'Warehouse Rack Hardware Order $3,400 with 10% VAT',
      ],
      actionLabel: 'Compute Tax & Ledger Entry',
      run: (input) => ({
        headline: 'GST/VAT Tax Invoice & Inventory Deduction Computed',
        summary: `Processed "${input.slice(0, 85)}". Calculated itemized tax liability, updated SKU stock allocation, and queued printable PDF + CSV accounting journal entry.`,
        highlights: [
          'Strictly isolated to active company tenant_id',
          'Auto-updates inventory quantity on invoice finalization',
          '1-click salary/expense CSV journal export supported',
        ],
        metrics: [
          { label: 'Tax Calc', value: 'Verified' },
          { label: 'PDF Ready', value: 'A4 Format' },
          { label: 'Tenant Isolation', value: '100%' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Financial & Inventory Health',
      subtitle: 'Company-wide metrics across isolated ERP modules',
      breakdowns: [
        { label: 'Catalog Stock Availability', value: '93.8%', percent: 94 },
        { label: 'Invoices Settled Within Terms', value: '91.2%', percent: 91 },
        { label: 'Expenses Verified With Receipts', value: '98.5%', percent: 99 },
        { label: 'Monthly Payroll Readiness', value: '100%', percent: 100 },
      ],
    },
    automationsTab: {
      title: 'Enterprise Governance & Payroll',
      subtitle: 'Role-based approvals and stock alert thresholds',
      toggles: [
        {
          id: 'erp-1',
          title: 'Low-Stock Threshold Alerts',
          description: 'Alerts purchasing managers whenever SKU counts drop below reorder safety buffer.',
          enabled: true,
          meta: '6 active alerts',
        },
        {
          id: 'erp-2',
          title: 'Dual-Approval Expense Gate (> $1,000)',
          description: 'Requires Company Admin sign-off for high-value operational expenses.',
          enabled: true,
          meta: 'Enforced',
        },
        {
          id: 'erp-3',
          title: '1-Click Monthly HR Salary Sheet',
          description: 'Compiles base pay, overtime, and deductions into downloadable payroll CSV.',
          enabled: true,
          meta: '28 staff',
        },
      ],
    },
  },

  'growbiz-keyword-pro': {
    productId: 'growbiz-keyword-pro',
    workspaceLabel: 'AI SEO & Keyword Intelligence',
    accountLabel: 'Growth SEO Desk · Pro ($15/m)',
    navTabs: [
      {
        id: 'overview',
        label: 'Keyword Explorer',
        subtitle: 'Search volume, KD% difficulty scores, CPC, and commercial buyer intent',
        icon: 'search',
      },
      {
        id: 'simulator',
        label: 'AI Outline Generator',
        subtitle: 'Build competitor gap analysis and H2/H3 SEO article briefs instantly',
        icon: 'fileText',
      },
      {
        id: 'analytics',
        label: 'SERP & Intent Share',
        subtitle: 'Keyword difficulty distribution and project tracking utilization',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Exports & Projects',
        subtitle: 'Configure CSV exports, daily search quotas, and tracked project folders',
        icon: 'folder',
      },
    ],
    kpis: [
      { label: 'Searches Today', value: '42 / 250', delta: 'Pro ($15/mo)', tone: 'emerald' },
      { label: 'Avg Opportunity KD%', value: '27.4%', delta: 'Low competition', tone: 'emerald' },
      { label: 'Tracked Projects', value: '4 / 5', delta: '1 slot remaining', tone: 'neutral' },
      { label: 'AI Outlines Built', value: '19', delta: 'SERP gap checked', tone: 'amber' },
    ],
    tableTitle: 'Discovered Keyword Opportunities',
    columns: ['Keyword & Intent', 'Monthly Vol & CPC', 'KD% Difficulty', 'Project State'],
    statuses: ['Saved', 'Low KD Gem', 'Brief Ready', 'Exported'],
    initialRows: makeRows(
      [
        {
          primary: 'ai automation services for small business',
          secondary: 'Transactional · Featured Snippet · Project: Agency',
          metric: '3,600/mo · KD 26%',
          status: 'Low KD Gem',
          detailSummary: 'High commercial intent ($8.15 CPC) with weak top-5 competitor depth.',
          actionLabel: 'Generate Brief',
          nextStatus: 'Brief Ready',
        },
        {
          primary: 'whatsapp crm automation for clinics',
          secondary: 'Commercial · AI Overview · Project: Healthcare',
          metric: '2,100/mo · KD 21%',
          status: 'Brief Ready',
          detailSummary: 'Full H1/H2/H3 SEO outline + 6 competitor content gaps ready.',
          actionLabel: 'Export CSV',
          nextStatus: 'Exported',
        },
        {
          primary: 'best ai voice agent for appointments',
          secondary: 'Commercial · People Also Ask · Project: VoxFlow',
          metric: '5,400/mo · KD 34%',
          status: 'Saved',
          detailSummary: 'Bookmarked in VoxFlow Launch folder for Q1 comparison article.',
          actionLabel: 'Generate Brief',
          nextStatus: 'Brief Ready',
        },
        {
          primary: 'automated b2b invoice ocr software',
          secondary: 'Transactional · Top Stories · Project: Fintech',
          metric: '1,900/mo · KD 19%',
          status: 'Low KD Gem',
          detailSummary: 'Low competition gap ready for 1,800-word buyer guide.',
          actionLabel: 'Save to Folder',
          nextStatus: 'Saved',
        },
      ],
      'kwpro',
    ),
    quickAdd: {
      buttonLabel: 'Add Keyword',
      primaryLabel: 'Seed / Long-Tail Keyword',
      primaryPlaceholder: 'e.g., multi-tenant coaching center erp',
      secondaryLabel: 'Intent & Project Folder',
      secondaryPlaceholder: 'e.g., Commercial · Project: EdTech',
      metricLabel: 'Volume & KD%',
      metricDefault: '1,400/mo · KD 22%',
      defaultStatus: 'Saved',
    },
    simulator: {
      tabTitle: 'SEO Brief Builder',
      title: 'Run Competitor Keyword Gap & AI Content Outline',
      description:
        'Enter any target keyword to inspect competitor gaps, recommended word count, and structured H2/H3 sections.',
      inputLabel: 'Target Keyword',
      defaultInput: 'whatsapp crm automation for clinics',
      presets: [
        'whatsapp crm automation for clinics',
        'ai automation agency pricing guide',
        'best voice ai software for dental practices',
      ],
      actionLabel: 'Generate SEO Brief',
      run: (input) => ({
        headline: `SEO Content Brief Built for "${input.slice(0, 60)}"`,
        summary: `Identified 3 competitor gaps (missing ROI calculator, lack of HIPAA/WhatsApp compliance checklist, no setup timeline). Generated 5 structured H2 headings and secondary semantic keywords.`,
        highlights: [
          'Recommended length: 1,950 words · Target KD 21%',
          'Includes meta title, meta description & FAQ schema prompts',
          'Exportable to CSV or Markdown in 1 click',
        ],
        metrics: [
          { label: 'Est. Monthly Vol', value: '2,100' },
          { label: 'KD% Score', value: '21% Easy' },
          { label: 'Target Words', value: '1,950' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Tracked Keyword Portfolio',
      subtitle: 'Difficulty spread and buyer intent distribution across saved folders',
      breakdowns: [
        { label: 'Easy / Low-KD Keywords (KD < 30%)', value: '62%', percent: 62 },
        { label: 'Commercial & Transactional Intent', value: '74%', percent: 74 },
        { label: 'Keywords With Ready AI Briefs', value: '48%', percent: 48 },
        { label: 'Daily Search Quota Remaining', value: '83.2%', percent: 83 },
      ],
    },
    automationsTab: {
      title: 'Research & Export Preferences',
      subtitle: 'Configure CSV formatting, competitor scraping depth, and folder alerts',
      toggles: [
        {
          id: 'kp-1',
          title: 'Include CPC & Intent Column in CSV Exports',
          description: 'Appends exact USD CPC, volume, and KD% band to every downloaded CSV.',
          enabled: true,
          meta: 'UTF-8 CSV',
        },
        {
          id: 'kp-2',
          title: 'Competitor Keyword Gap Detection',
          description: 'Highlights H2/H3 topics missing from the top 5 ranking pages.',
          enabled: true,
          meta: 'Pro enabled',
        },
        {
          id: 'kp-3',
          title: 'Auto-Group Long-Tail Questions',
          description: 'Separates question queries into FAQ schema blocks automatically.',
          enabled: true,
          meta: 'Active',
        },
      ],
    },
  },
};

export function getProductDemoBlueprint(product: SaasProduct): ProductDemoBlueprint {
  const existing = BLUEPRINTS[product.id];
  if (existing) {
    return existing;
  }

  return {
    productId: product.id,
    workspaceLabel: `${product.category} Workspace`,
    accountLabel: `${product.name} · Sandbox Org`,
    navTabs: [
      {
        id: 'overview',
        label: 'Operations Hub',
        subtitle: product.tagline,
        icon: 'layers',
      },
      {
        id: 'simulator',
        label: 'Interactive Tester',
        subtitle: `Run live sample workflows inside ${product.name}`,
        icon: 'sparkles',
      },
      {
        id: 'analytics',
        label: 'Performance',
        subtitle: 'Operational KPIs and adoption breakdown',
        icon: 'barChart',
      },
      {
        id: 'automations',
        label: 'Workflow Rules',
        subtitle: 'Configure triggers and tenant settings',
        icon: 'zap',
      },
    ],
    kpis: [
      { label: 'Active Workflows', value: '24', delta: '+4 this week', tone: 'emerald' },
      { label: 'Automation Rate', value: '86.4%', delta: 'Verified', tone: 'emerald' },
      { label: 'Records Processed', value: '1,280', delta: 'Last 30 days', tone: 'neutral' },
      { label: 'Hours Saved', value: '94 hrs', delta: 'Per month', tone: 'amber' },
    ],
    tableTitle: `${product.name} Live Activity`,
    columns: ['Workflow Item', 'Details & Target', 'Metric', 'Status'],
    statuses: ['Active', 'Queued', 'Completed', 'Paused'],
    initialRows: makeRows(
      product.highlights.map((item, idx) => ({
        primary: item,
        secondary: `${product.category} · Automated Pipeline #${idx + 1}`,
        metric: `${(idx + 1) * 140} runs`,
        status: idx === 0 ? 'Active' : idx === 1 ? 'Completed' : 'Queued',
        detailSummary: `${product.name} workflow running on isolated tenant schedule.`,
        actionLabel: 'Advance',
        nextStatus: 'Completed',
      })),
      product.id,
    ),
    quickAdd: {
      buttonLabel: 'Add Entry',
      primaryLabel: 'Workflow Title',
      primaryPlaceholder: `e.g., ${product.name} Pipeline Task`,
      secondaryLabel: 'Owner / Channel',
      secondaryPlaceholder: 'e.g., Operations Team',
      metricLabel: 'Runs / Value',
      metricDefault: '120 runs',
      defaultStatus: 'Queued',
    },
    simulator: {
      tabTitle: 'Workflow Tester',
      title: `Test ${product.name} Automation`,
      description: product.description,
      inputLabel: 'Sample Input',
      defaultInput: `Run ${product.name} workflow for ${product.highlights[0] ?? 'primary automation'}.`,
      presets: product.highlights.slice(0, 3),
      actionLabel: 'Run Sample Workflow',
      run: (input) => ({
        headline: `${product.name} Workflow Executed Successfully`,
        summary: `Processed input "${input.slice(0, 85)}" using ${product.name} automation pipeline.`,
        highlights: product.highlights.slice(0, 3),
        metrics: [
          { label: 'Execution Time', value: '1.2 sec' },
          { label: 'Status', value: 'Completed' },
          { label: 'Export', value: 'CSV Ready' },
        ],
      }),
    },
    analyticsTab: {
      title: 'Operational Coverage',
      subtitle: `Key performance indicators for ${product.name}`,
      breakdowns: [
        { label: 'Primary Workflow Automation', value: '91%', percent: 91 },
        { label: 'Team Adoption', value: '84%', percent: 84 },
        { label: 'SLA Adherence', value: '99%', percent: 99 },
      ],
    },
    automationsTab: {
      title: 'Workspace Settings',
      subtitle: 'Manage notification and export defaults',
      toggles: [
        {
          id: `${product.id}-t1`,
          title: 'Automated Webhook Sync',
          description: 'Sends structured updates when records transition status.',
          enabled: true,
          meta: 'Active',
        },
        {
          id: `${product.id}-t2`,
          title: 'Daily Summary Digest',
          description: 'Compiles key operational metrics at 6:00 PM local time.',
          enabled: true,
          meta: 'Email',
        },
      ],
    },
  };
}
