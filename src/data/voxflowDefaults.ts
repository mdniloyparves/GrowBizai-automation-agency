import type {
  VoxFlowAgent,
  VoxFlowCallLog,
  VoxFlowPhoneNumber,
  VoxFlowPlan,
  VoxFlowUseCase,
  VoxFlowVoiceOption,
  VoxFlowWorkspaceState,
} from '../types/voxflow';

export const VOXFLOW_STORAGE_KEY = 'growbizai_voxflow_workspace_v1';

export const VOXFLOW_PRODUCT_IMAGE =
  '/src/assets/images/product_voxflow_ai_1796659949706.jpg';
export const VOXFLOW_STUDIO_IMAGE =
  '/src/assets/images/voxflow_voice_studio_1796659949848.jpg';

export const VOXFLOW_PLANS: VoxFlowPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For clinics, local businesses & solo teams testing AI voice calls',
    monthlyPrice: 9,
    yearlyPrice: 7,
    includedMinutes: 100,
    extraMinuteRate: '$0.12/extra min',
    maxAgents: 1,
    allowsVoiceCloning: false,
    allowsKnowledgeUpload: false,
    allowsWhiteLabel: false,
    concurrentCalls: 3,
    isPopular: false,
    features: [
      '100 AI voice minutes/month',
      '1 AI voice agent',
      'Standard voice templates',
      'Call transcript logs',
    ],
  },
  {
    id: 'growth',
    name: 'Pro',
    audience: 'For scaling revenue teams automating inbound & outbound calling',
    monthlyPrice: 15,
    yearlyPrice: 12,
    includedMinutes: 350,
    extraMinuteRate: '$0.09/extra min',
    maxAgents: 3,
    allowsVoiceCloning: false,
    allowsKnowledgeUpload: true,
    allowsWhiteLabel: false,
    concurrentCalls: 15,
    isPopular: true,
    features: [
      '350 AI voice minutes/month',
      '3 custom AI voice agents',
      'CRM & calendar booking integration',
      'Multi-language voice support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Business',
    audience: 'For agencies and high-volume call centers needing white-label scale',
    monthlyPrice: 21,
    yearlyPrice: 17,
    includedMinutes: 1000,
    extraMinuteRate: '$0.06/extra min',
    maxAgents: null,
    allowsVoiceCloning: true,
    allowsKnowledgeUpload: true,
    allowsWhiteLabel: true,
    concurrentCalls: 50,
    isPopular: false,
    features: [
      '1,000 AI voice minutes/month',
      'Unlimited AI voice agents',
      'Custom voice cloning',
      'Webhook & Zapier/Make automation',
    ],
  },
];

export const VOXFLOW_VOICES: VoxFlowVoiceOption[] = [
  {
    id: 'emma-us',
    label: 'Emma - Warm US Female',
    accent: 'en-US',
    tone: 'Warm & Empathetic',
    pitch: 1.08,
    rate: 1.0,
    sampleLine:
      'Hi there, thanks for calling BrightSmile Dental! I can book your cleaning or check insurance coverage right away.',
  },
  {
    id: 'liam-uk',
    label: 'Liam - Professional UK Male',
    accent: 'en-GB',
    tone: 'Crisp & Executive',
    pitch: 0.92,
    rate: 0.98,
    sampleLine:
      'Good afternoon, Liam speaking from VoxFlow Enterprise Support. Let us resolve your account question promptly.',
  },
  {
    id: 'aria-energetic',
    label: 'Aria - Energetic',
    accent: 'en-US',
    tone: 'Upbeat Outbound',
    pitch: 1.15,
    rate: 1.06,
    sampleLine:
      'Hey! Thanks for requesting a demo. I have two calendar slots open tomorrow morning—would 10 AM Eastern work for you?',
  },
  {
    id: 'noah-calm',
    label: 'Noah - Calm US Male',
    accent: 'en-US',
    tone: 'Measured & Clear',
    pitch: 0.88,
    rate: 0.96,
    sampleLine:
      'Hello, this is a courteous reminder regarding your upcoming invoice balance. Would you like me to send a quick payment link?',
  },
  {
    id: 'sofia-support',
    label: 'Sofia - Bilingual Support',
    accent: 'en-US',
    tone: 'Friendly Concierge',
    pitch: 1.04,
    rate: 1.0,
    sampleLine:
      'Welcome! I can check order tracking, update your shipping address, or connect you directly to a specialist.',
  },
  {
    id: 'cloned-studio',
    label: 'Custom Cloned Brand Voice',
    accent: 'en-US',
    tone: 'Studio Voice Clone',
    pitch: 1.0,
    rate: 1.0,
    premiumOnly: true,
    sampleLine:
      'This is your custom cloned executive voice speaking seamlessly with zero robotic cadence.',
  },
];

export const VOXFLOW_USE_CASES: VoxFlowUseCase[] = [
  {
    id: 'support',
    label: 'Customer Support',
    headline: 'Resolve Tier-1 Billing, Status & FAQ Calls Instantly',
    description:
      'Answer 100% of inbound support calls on the first ring, verify order details against your Knowledge Base, and warm-transfer edge cases.',
    metric: '84% First-Call Resolution · < 550ms Latency',
    sampleCallerPrompt: 'Hi, I need to check our clinic hours and whether you accept Delta Dental PPO.',
    defaultAgentId: 'agent-sarah-dental',
  },
  {
    id: 'booking',
    label: 'Appointment Booking',
    headline: 'Qualify & Book Calendar Slots Directly on the Phone',
    description:
      'Eliminate missed appointment revenue with 24/7 natural scheduling, intake questions, and instant SMS confirmations.',
    metric: '+42% Booked Appointments After Hours',
    sampleCallerPrompt: 'Can I book a new patient teeth cleaning for Thursday afternoon?',
    defaultAgentId: 'agent-sarah-dental',
  },
  {
    id: 'qualification',
    label: 'Lead Qualification',
    headline: 'Call New Inbound Web Leads Within 10 Seconds',
    description:
      'Qualify budget, timeline, and team size automatically via outbound AI voice calls and route hot prospects straight to account executives.',
    metric: '3.6x Higher Speed-to-Lead Conversion',
    sampleCallerPrompt: 'We have a 12-person sales team and want to automate inbound call routing.',
    defaultAgentId: 'agent-marcus-support',
  },
  {
    id: 'reminders',
    label: 'Debt / Payment Reminders',
    headline: 'Courteous Automated Invoice & Renewal Follow-Ups',
    description:
      'Send polite outbound payment reminder calls with instant pay-by-SMS links while staying compliant and empathetic.',
    metric: '61% Faster Overdue Invoice Recovery',
    sampleCallerPrompt: 'I missed the renewal notice—can you resend the payment link and extend by 3 days?',
    defaultAgentId: 'agent-marcus-support',
  },
];

export const INITIAL_VOXFLOW_AGENTS: VoxFlowAgent[] = [
  {
    id: 'agent-sarah-dental',
    name: 'Sarah - Dental Clinic Receptionist',
    role: 'Inbound Patient Scheduling & Clinic FAQ',
    voiceId: 'emma-us',
    systemPrompt:
      'You are Sarah, the warm front-desk receptionist for BrightSmile Dental Clinic. Confirm patient name, preferred day/time, and insurance plan before confirming a 45-minute slot. Keep responses friendly and under 3 sentences.',
    knowledgeBase:
      'Clinic Hours: Mon-Fri 8:00 AM - 6:00 PM, Sat 9:00 AM - 2:00 PM.\nAccepted Insurance: Delta Dental PPO, Cigna, MetLife, Aetna.\nNew Patient Cleaning + X-Ray: $129 cash or $0 copay with PPO.\nEmergency Same-Day Slot: 11:30 AM and 4:15 PM daily.\nAddress: 440 Madison Ave, Suite 500.',
    allowTransfer: true,
    allowBooking: true,
    voiceCloningEnabled: false,
    whiteLabelBranding: false,
    greeting:
      'Thanks for calling BrightSmile Dental, this is Sarah! How can I help you with an appointment or question today?',
    phoneNumber: '+1 (415) 890-4412',
  },
  {
    id: 'agent-marcus-support',
    name: 'Marcus - Revenue & Support Specialist',
    role: 'SaaS Qualification, Billing & Payment Reminders',
    voiceId: 'liam-uk',
    systemPrompt:
      'You are Marcus, a sharp B2B revenue and billing specialist. Qualify team size and monthly call volume, answer pricing questions accurately, or resolve overdue invoice questions politely.',
    knowledgeBase:
      'Starter Plan: $29/mo (200 mins). Growth Plan: $99/mo (1,000 mins, CRM webhooks, voice cloning). Enterprise: $299/mo (4,000 mins, 50 concurrent calls, SIP trunking).\nPayment Links: Sent via SMS within 10 seconds.\nSupport SLA: Under 2 hours for Growth and Enterprise.',
    allowTransfer: true,
    allowBooking: true,
    voiceCloningEnabled: false,
    whiteLabelBranding: false,
    greeting:
      'Hello, Marcus here from VoxFlow Operations. Are you looking to book a quick walkthrough or check an account balance?',
    phoneNumber: '+1 (646) 712-9034',
  },
];

export const INITIAL_VOXFLOW_NUMBERS: VoxFlowPhoneNumber[] = [
  {
    id: 'num-1',
    number: '+1 (415) 890-4412',
    region: 'US West · San Francisco',
    assignedAgentId: 'agent-sarah-dental',
    capabilities: 'Inbound + Outbound Voice',
    status: 'Active',
  },
  {
    id: 'num-2',
    number: '+1 (646) 712-9034',
    region: 'US East · New York',
    assignedAgentId: 'agent-marcus-support',
    capabilities: 'Inbound + Outbound Voice',
    status: 'Active',
  },
  {
    id: 'num-3',
    number: '+44 20 7946 0821',
    region: 'UK · London',
    assignedAgentId: 'agent-marcus-support',
    capabilities: 'Inbound Toll-Local',
    status: 'Provisioned',
  },
];

export const INITIAL_VOXFLOW_CALL_LOGS: VoxFlowCallLog[] = [
  {
    id: 'call-1001',
    callerNumber: '+1 (415) 555-0192',
    callerName: 'Rachel Lin',
    agentId: 'agent-sarah-dental',
    agentName: 'Sarah - Dental Clinic Receptionist',
    direction: 'Inbound',
    durationSeconds: 420,
    createdAt: '2026-12-07T06:45:00Z',
    sentiment: 'Positive',
    appointmentBooked: true,
    summary:
      'Verified Delta Dental PPO coverage for a new patient and booked a routine cleaning and X-ray for Thursday at 2:30 PM.',
    actionItems: [
      'Booked New Patient Cleaning — Thu Dec 10, 2:30 PM',
      'Sent digital intake form via SMS to +1 (415) 555-0192',
    ],
    waveform: [24, 52, 78, 44, 86, 65, 38, 72, 91, 58, 41, 69, 82, 49, 63, 34, 74, 56, 39, 28],
    transcript: [
      {
        id: 't1',
        sender: 'agent',
        text: 'Thanks for calling BrightSmile Dental, this is Sarah! How can I help you today?',
        timestamp: '00:02',
      },
      {
        id: 't2',
        sender: 'caller',
        text: 'Hi Sarah, do you take Delta Dental PPO? I would like to book a cleaning this Thursday afternoon.',
        timestamp: '00:11',
      },
      {
        id: 't3',
        sender: 'agent',
        text: 'Yes, we accept Delta Dental PPO with zero copay for routine cleanings. I have a 2:30 PM opening this Thursday with Dr. Patel—shall I reserve that for you?',
        timestamp: '00:19',
      },
      {
        id: 't4',
        sender: 'caller',
        text: '2:30 PM works great, thank you!',
        timestamp: '00:28',
      },
    ],
  },
  {
    id: 'call-1002',
    callerNumber: '+1 (312) 555-0148',
    callerName: 'Devon Brooks',
    agentId: 'agent-marcus-support',
    agentName: 'Marcus - Revenue & Support Specialist',
    direction: 'Outbound',
    durationSeconds: 360,
    createdAt: '2026-12-07T04:15:00Z',
    sentiment: 'Positive',
    appointmentBooked: true,
    summary:
      'Qualified a 14-seat B2B agency lead seeking CRM webhook routing and scheduled a Growth plan demo with the sales pod.',
    actionItems: [
      'Scheduled Growth Plan Demo — Fri Dec 8, 11:00 AM EST',
      'Tagged lead in HubSpot as High-Intent (14 seats)',
    ],
    waveform: [30, 61, 45, 84, 72, 53, 88, 64, 47, 79, 92, 55, 42, 71, 68, 44, 59, 81, 48, 32],
    transcript: [
      {
        id: 't5',
        sender: 'agent',
        text: 'Hello Devon, Marcus calling from VoxFlow Operations regarding your inbound automation request. Do you have two minutes?',
        timestamp: '00:03',
      },
      {
        id: 't6',
        sender: 'caller',
        text: 'Sure, we need 1,000 voice minutes and GoHighLevel webhook sync.',
        timestamp: '00:14',
      },
      {
        id: 't7',
        sender: 'agent',
        text: 'Our Growth plan at $99/month includes 1,000 minutes, GoHighLevel webhooks, and 10 voice agents. Would tomorrow at 11 AM Eastern work for a live setup call?',
        timestamp: '00:24',
      },
    ],
  },
  {
    id: 'call-1003',
    callerNumber: '+1 (646) 555-0177',
    callerName: 'Elena Vance',
    agentId: 'agent-sarah-dental',
    agentName: 'Sarah - Dental Clinic Receptionist',
    direction: 'Inbound',
    durationSeconds: 300,
    createdAt: '2026-12-06T21:10:00Z',
    sentiment: 'Neutral',
    appointmentBooked: false,
    summary:
      'Answered Saturday clinic hours and cash pricing for uninsured dental X-rays; caller will confirm availability with spouse.',
    actionItems: [
      'Send follow-up SMS with Saturday 9 AM – 2 PM booking link',
    ],
    waveform: [22, 40, 58, 35, 62, 48, 39, 54, 67, 45, 33, 50, 61, 44, 38, 49, 41, 30, 26, 20],
    transcript: [
      {
        id: 't8',
        sender: 'caller',
        text: 'Are you open on Saturdays and what is the cost without insurance?',
        timestamp: '00:06',
      },
      {
        id: 't9',
        sender: 'agent',
        text: 'Yes, we are open Saturdays from 9 AM to 2 PM, and our new patient cleaning with X-rays is $129 flat without insurance.',
        timestamp: '00:15',
      },
    ],
  },
  {
    id: 'call-1004',
    callerNumber: '+1 (206) 555-0133',
    callerName: 'Carlos Mendez',
    agentId: 'agent-marcus-support',
    agentName: 'Marcus - Revenue & Support Specialist',
    direction: 'Outbound',
    durationSeconds: 540,
    createdAt: '2026-12-06T17:40:00Z',
    sentiment: 'Positive',
    appointmentBooked: true,
    summary:
      'Handled automated invoice #INV-4092 payment reminder call and dispatched a secure pay-by-SMS link accepted on the line.',
    actionItems: [
      'Dispatched SMS invoice settlement link ($480.00)',
      'Updated billing status to Payment Pending Confirmation',
    ],
    waveform: [35, 70, 56, 89, 77, 62, 48, 83, 69, 52, 76, 88, 60, 44, 71, 65, 53, 79, 47, 36],
    transcript: [
      {
        id: 't10',
        sender: 'agent',
        text: 'Hi Carlos, Marcus calling with a quick reminder on invoice 4092. Would you like me to text over the direct payment link?',
        timestamp: '00:04',
      },
      {
        id: 't11',
        sender: 'caller',
        text: 'Yes please, text it to this number and I will clear it right now.',
        timestamp: '00:14',
      },
    ],
  },
  {
    id: 'call-1005',
    callerNumber: '+1 (512) 555-0181',
    callerName: 'Gregory Shaw',
    agentId: 'agent-sarah-dental',
    agentName: 'Sarah - Dental Clinic Receptionist',
    direction: 'Inbound',
    durationSeconds: 480,
    createdAt: '2026-12-06T12:20:00Z',
    sentiment: 'Negative',
    appointmentBooked: false,
    summary:
      'Caller reported urgent toothache outside same-day emergency availability and requested immediate callback from the on-call dentist.',
    actionItems: [
      'Escalated urgent dental pain callback to Dr. Patel',
      'Flagged call priority as High in reception queue',
    ],
    waveform: [42, 79, 91, 64, 88, 94, 71, 58, 86, 73, 62, 81, 69, 55, 74, 60, 49, 66, 51, 38],
    transcript: [
      {
        id: 't12',
        sender: 'caller',
        text: 'I have severe tooth pain right now and all your online slots show full.',
        timestamp: '00:05',
      },
      {
        id: 't13',
        sender: 'agent',
        text: 'I am so sorry you are in discomfort. I am escalating your request immediately to our on-call dentist for a priority callback within 15 minutes.',
        timestamp: '00:16',
      },
    ],
  },
];

export const INITIAL_VOXFLOW_STATE: VoxFlowWorkspaceState = {
  activePlanId: 'starter',
  billingCycle: 'monthly',
  minutesUsed: 35, // 200 - 35 = 165/200 mins remaining on Starter plan
  agents: INITIAL_VOXFLOW_AGENTS,
  callLogs: INITIAL_VOXFLOW_CALL_LOGS,
  phoneNumbers: INITIAL_VOXFLOW_NUMBERS,
};
