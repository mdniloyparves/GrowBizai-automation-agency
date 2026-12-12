import {
  INITIAL_VOXFLOW_STATE,
  VOXFLOW_STORAGE_KEY,
  VOXFLOW_VOICES,
} from '../data/voxflowDefaults';
import type {
  CallSentiment,
  VoxFlowAgent,
  VoxFlowTranscriptTurn,
  VoxFlowWorkspaceState,
} from '../types/voxflow';

export function loadVoxFlowState(): VoxFlowWorkspaceState {
  try {
    const raw = localStorage.getItem(VOXFLOW_STORAGE_KEY);
    if (!raw) return INITIAL_VOXFLOW_STATE;
    const parsed = JSON.parse(raw) as Partial<VoxFlowWorkspaceState>;

    const activePlanId =
      parsed.activePlanId === 'starter' ||
      parsed.activePlanId === 'growth' ||
      parsed.activePlanId === 'enterprise'
        ? parsed.activePlanId
        : INITIAL_VOXFLOW_STATE.activePlanId;

    return {
      activePlanId,
      billingCycle: parsed.billingCycle === 'yearly' ? 'yearly' : 'monthly',
      minutesUsed:
        typeof parsed.minutesUsed === 'number' && parsed.minutesUsed >= 0
          ? parsed.minutesUsed
          : INITIAL_VOXFLOW_STATE.minutesUsed,
      agents:
        Array.isArray(parsed.agents) && parsed.agents.length > 0
          ? parsed.agents
          : INITIAL_VOXFLOW_STATE.agents,
      callLogs:
        Array.isArray(parsed.callLogs) && parsed.callLogs.length > 0
          ? parsed.callLogs
          : INITIAL_VOXFLOW_STATE.callLogs,
      phoneNumbers:
        Array.isArray(parsed.phoneNumbers) && parsed.phoneNumbers.length > 0
          ? parsed.phoneNumbers
          : INITIAL_VOXFLOW_STATE.phoneNumbers,
    };
  } catch {
    return INITIAL_VOXFLOW_STATE;
  }
}

export function saveVoxFlowState(state: VoxFlowWorkspaceState): void {
  try {
    localStorage.setItem(VOXFLOW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchAgentVoiceReply(params: {
  agent: VoxFlowAgent;
  messages: Array<{ sender: 'caller' | 'agent'; text: string }>;
}): Promise<string> {
  const voice = VOXFLOW_VOICES.find((v) => v.id === params.agent.voiceId);
  const response = await fetch('/api/voxflow/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentName: params.agent.name,
      agentRole: params.agent.role,
      voiceLabel: voice?.label ?? 'Emma',
      systemPrompt: params.agent.systemPrompt,
      knowledgeBase: params.agent.knowledgeBase,
      allowTransfer: params.agent.allowTransfer,
      allowBooking: params.agent.allowBooking,
      messages: params.messages,
    }),
  });

  const payload = (await response.json()) as { error?: string; reply?: string };
  if (!response.ok || !payload.reply) {
    throw new Error(payload.error || 'Failed to generate AI voice response.');
  }
  return payload.reply;
}

export async function analyzeCallTranscript(params: {
  agentName: string;
  agentRole: string;
  durationSeconds: number;
  transcript: VoxFlowTranscriptTurn[];
}): Promise<{
  summary: string;
  sentiment: CallSentiment;
  actionItems: string[];
  appointmentBooked: boolean;
}> {
  const response = await fetch('/api/voxflow/analyze-call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await response.json()) as {
    error?: string;
    summary?: string;
    sentiment?: CallSentiment;
    actionItems?: string[];
    appointmentBooked?: boolean;
  };

  if (!response.ok) {
    throw new Error(payload.error || 'Failed to analyze call transcript.');
  }

  return {
    summary: payload.summary || 'Call completed.',
    sentiment: payload.sentiment || 'Neutral',
    actionItems: Array.isArray(payload.actionItems) ? payload.actionItems : [],
    appointmentBooked: Boolean(payload.appointmentBooked),
  };
}

export function stopBrowserTTS(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakTextWithBrowserTTS(
  text: string,
  voiceId: string,
  onEnd?: () => void,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voiceOption = VOXFLOW_VOICES.find((v) => v.id === voiceId);

  if (voiceOption) {
    utterance.pitch = voiceOption.pitch;
    utterance.rate = voiceOption.rate;
    const availableVoices = window.speechSynthesis.getVoices();
    const match = availableVoices.find((v) =>
      v.lang.toLowerCase().startsWith(voiceOption.accent.toLowerCase().slice(0, 5)),
    );
    if (match) {
      utterance.voice = match;
    }
  }

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export function formatDurationMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
