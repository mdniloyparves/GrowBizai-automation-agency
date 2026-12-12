export type VoxFlowTab =
  | 'landing'
  | 'overview'
  | 'builder'
  | 'simulator'
  | 'logs'
  | 'numbers'
  | 'billing';

export type VoxFlowPlanId = 'starter' | 'growth' | 'enterprise';

export type VoxFlowBillingCycle = 'monthly' | 'yearly';

export type CallSentiment = 'Positive' | 'Neutral' | 'Negative';

export interface VoxFlowPlan {
  id: VoxFlowPlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  yearlyPrice: number;
  includedMinutes: number;
  extraMinuteRate: string;
  maxAgents: number | null;
  allowsVoiceCloning: boolean;
  allowsKnowledgeUpload: boolean;
  allowsWhiteLabel: boolean;
  concurrentCalls: number;
  isPopular?: boolean;
  features: string[];
}

export interface VoxFlowVoiceOption {
  id: string;
  label: string;
  accent: string;
  tone: string;
  pitch: number;
  rate: number;
  premiumOnly?: boolean;
  sampleLine: string;
}

export interface VoxFlowAgent {
  id: string;
  name: string;
  role: string;
  voiceId: string;
  systemPrompt: string;
  knowledgeBase: string;
  allowTransfer: boolean;
  allowBooking: boolean;
  voiceCloningEnabled: boolean;
  whiteLabelBranding: boolean;
  greeting: string;
  phoneNumber: string;
}

export interface VoxFlowTranscriptTurn {
  id: string;
  sender: 'caller' | 'agent';
  text: string;
  timestamp: string;
}

export interface VoxFlowCallLog {
  id: string;
  callerNumber: string;
  callerName: string;
  agentId: string;
  agentName: string;
  direction: 'Inbound' | 'Outbound';
  durationSeconds: number;
  createdAt: string;
  sentiment: CallSentiment;
  appointmentBooked: boolean;
  summary: string;
  actionItems: string[];
  waveform: number[];
  transcript: VoxFlowTranscriptTurn[];
}

export interface VoxFlowPhoneNumber {
  id: string;
  number: string;
  region: string;
  assignedAgentId: string;
  capabilities: string;
  status: 'Active' | 'Provisioned';
}

export interface VoxFlowUseCase {
  id: string;
  label: string;
  headline: string;
  description: string;
  metric: string;
  sampleCallerPrompt: string;
  defaultAgentId: string;
}

export interface VoxFlowWorkspaceState {
  activePlanId: VoxFlowPlanId;
  billingCycle: VoxFlowBillingCycle;
  minutesUsed: number;
  agents: VoxFlowAgent[];
  callLogs: VoxFlowCallLog[];
  phoneNumbers: VoxFlowPhoneNumber[];
}
