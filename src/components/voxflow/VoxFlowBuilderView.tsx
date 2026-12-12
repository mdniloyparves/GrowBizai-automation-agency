import { useRef, useState } from 'react';
import {
  Bot,
  Check,
  FileUp,
  Lock,
  PhoneCall,
  Plus,
  Save,
  Volume2,
} from 'lucide-react';
import { VOXFLOW_VOICES } from '../../data/voxflowDefaults';
import { speakTextWithBrowserTTS } from '../../services/voxflowService';
import type { VoxFlowAgent, VoxFlowPlan } from '../../types/voxflow';

interface VoxFlowBuilderViewProps {
  agents: VoxFlowAgent[];
  activePlan: VoxFlowPlan;
  onSaveAgent: (agent: VoxFlowAgent) => void;
  onCreateAgent: (agent: VoxFlowAgent) => void;
  onLaunchSimulator: (agentId: string) => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'growth' | 'enterprise') => void;
}

export function VoxFlowBuilderView({
  agents,
  activePlan,
  onSaveAgent,
  onCreateAgent,
  onLaunchSimulator,
  onTriggerPaywall,
}: VoxFlowBuilderViewProps) {
  const [selectedId, setSelectedId] = useState(agents[0]?.id ?? '');
  const currentAgent = agents.find((a) => a.id === selectedId) ?? agents[0];

  const [draft, setDraft] = useState<VoxFlowAgent>(currentAgent);
  const [savedFlag, setSavedFlag] = useState(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const kbFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectAgent = (agent: VoxFlowAgent) => {
    setSelectedId(agent.id);
    setDraft(agent);
    setSavedFlag(false);
  };

  const handleCreateNewClick = () => {
    if (activePlan.maxAgents !== null && agents.length >= activePlan.maxAgents) {
      onTriggerPaywall(
        `Creating more than ${activePlan.maxAgents} AI Voice Agents`,
        'growth',
      );
      return;
    }

    const newAgent: VoxFlowAgent = {
      id: `agent-${Date.now()}`,
      name: `New Voice Agent ${agents.length + 1}`,
      role: 'Customer Support & Appointment Specialist',
      voiceId: 'aria-energetic',
      systemPrompt:
        'Greet the caller warmly, answer questions concisely using the knowledge base, and book qualified appointments.',
      knowledgeBase: 'Business Hours: Mon-Fri 9 AM – 6 PM EST.\nStandard Onboarding: 48 hours.',
      allowTransfer: true,
      allowBooking: true,
      voiceCloningEnabled: false,
      whiteLabelBranding: false,
      greeting: 'Hi! Thanks for calling. How can I assist you today?',
      phoneNumber: '+1 (415) 890-4412',
    };
    onCreateAgent(newAgent);
    setSelectedId(newAgent.id);
    setDraft(newAgent);
  };

  const handlePreviewVoice = (voiceId: string) => {
    const voice = VOXFLOW_VOICES.find((v) => v.id === voiceId);
    if (!voice) return;
    if (voice.premiumOnly && !activePlan.allowsVoiceCloning) {
      onTriggerPaywall('Voice Cloning & 25+ Ultra-Realistic Voices', 'growth');
      return;
    }
    setPreviewingVoiceId(voice.id);
    speakTextWithBrowserTTS(voice.sampleLine, voice.id, () => {
      setPreviewingVoiceId(null);
    });
  };

  const handleVoiceSelect = (voiceId: string) => {
    const voice = VOXFLOW_VOICES.find((v) => v.id === voiceId);
    if (voice?.premiumOnly && !activePlan.allowsVoiceCloning) {
      onTriggerPaywall('Custom Voice Cloning', 'growth');
      return;
    }
    setDraft((prev) => ({ ...prev, voiceId }));
  };

  const handleKbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!activePlan.allowsKnowledgeUpload) {
      onTriggerPaywall('Custom Knowledge Base (PDF / URL Upload)', 'growth');
      return;
    }
    if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')) {
      const content = await file.text();
      setDraft((prev) => ({
        ...prev,
        knowledgeBase: `${prev.knowledgeBase}\n\n[Uploaded: ${file.name}]\n${content.slice(0, 4000)}`.trim(),
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        knowledgeBase: `${prev.knowledgeBase}\n\n[Indexed Document: ${file.name}]`.trim(),
      }));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAgent(draft);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Agent List */}
      <div className="lg:col-span-4 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#10B981]">Voice Agents</p>
            <h2 className="font-display text-base font-bold text-white">
              {agents.length} / {activePlan.maxAgents ?? '∞'} Configured
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCreateNewClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Agent</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {agents.map((agent) => {
            const active = agent.id === draft.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => handleSelectAgent(agent)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                  active
                    ? 'bg-[#6366F1]/15 border-[#6366F1]'
                    : 'bg-[#090D16] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#10B981] shrink-0" />
                  <p className="text-xs font-semibold text-white truncate">{agent.name}</p>
                </div>
                <p className="text-[11px] text-slate-400 truncate">{agent.role}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Agent Studio Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-8 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#6366F1]">No-Code Voice Agent Builder</p>
            <h2 className="font-display text-xl font-bold text-white">{draft.name}</h2>
          </div>

          <button
            type="button"
            onClick={() => onLaunchSimulator(draft.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#10B981] hover:bg-[#059669] text-[#090D16] transition-colors whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Test in Call Simulator</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Agent Name &amp; Title</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#6366F1]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Agent Role</span>
            <input
              type="text"
              value={draft.role}
              onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#6366F1]"
            />
          </label>
        </div>

        {/* Voice Selection with Sample Voice Preview */}
        <div className="space-y-2.5">
          <span className="block text-xs font-medium text-slate-300">
            Neural Voice Selection (Click Speaker to Audition)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {VOXFLOW_VOICES.map((voice) => {
              const selected = draft.voiceId === voice.id;
              const locked = Boolean(voice.premiumOnly && !activePlan.allowsVoiceCloning);
              return (
                <div
                  key={voice.id}
                  onClick={() => handleVoiceSelect(voice.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleVoiceSelect(voice.id);
                    }
                  }}
                  className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[#6366F1]/15 border-[#6366F1]'
                      : 'bg-[#090D16] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {locked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                      <p className="text-xs font-semibold text-white truncate">{voice.label}</p>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {voice.tone} · {voice.accent}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePreviewVoice(voice.id);
                    }}
                    className={`p-2 rounded-lg border transition-colors shrink-0 ${
                      previewingVoiceId === voice.id
                        ? 'bg-[#10B981] border-[#10B981] text-[#090D16]'
                        : 'bg-[#111827] border-slate-700 text-slate-300 hover:text-white'
                    }`}
                    aria-label={`Preview voice ${voice.label}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* System Prompt */}
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">
            System Prompt &amp; Personality Instructions
          </span>
          <textarea
            rows={3}
            value={draft.systemPrompt}
            onChange={(e) => setDraft((prev) => ({ ...prev, systemPrompt: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#6366F1] leading-relaxed"
          />
        </label>

        {/* Knowledge Base */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Knowledge Base (FAQs, Pricing, Hours)
            </span>
            <div>
              <input
                ref={kbFileInputRef}
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleKbUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  if (!activePlan.allowsKnowledgeUpload) {
                    onTriggerPaywall('Custom Knowledge Base (PDF / URL Upload)', 'growth');
                    return;
                  }
                  kbFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#090D16] border border-slate-700 text-slate-300 hover:text-white whitespace-nowrap"
              >
                {!activePlan.allowsKnowledgeUpload && <Lock className="w-3 h-3 text-amber-400" />}
                <FileUp className="w-3.5 h-3.5 text-[#6366F1]" />
                <span>Upload PDF / TXT</span>
              </button>
            </div>
          </div>
          <textarea
            rows={4}
            value={draft.knowledgeBase}
            onChange={(e) => setDraft((prev) => ({ ...prev, knowledgeBase: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#6366F1] leading-relaxed"
          />
        </div>

        {/* Call Transfer, Booking & Advanced Plan Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#090D16] border border-slate-800 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-white">Calendar Booking Rules</p>
              <p className="text-[11px] text-slate-400">Allow agent to confirm appointments</p>
            </div>
            <input
              type="checkbox"
              checked={draft.allowBooking}
              onChange={(e) => setDraft((prev) => ({ ...prev, allowBooking: e.target.checked }))}
              className="w-4 h-4 accent-[#10B981]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#090D16] border border-slate-800 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-white">Warm Human Call Transfer</p>
              <p className="text-[11px] text-slate-400">Escalate urgent callers to staff</p>
            </div>
            <input
              type="checkbox"
              checked={draft.allowTransfer}
              onChange={(e) => setDraft((prev) => ({ ...prev, allowTransfer: e.target.checked }))}
              className="w-4 h-4 accent-[#10B981]"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              if (!activePlan.allowsVoiceCloning) {
                onTriggerPaywall('Voice Cloning', 'growth');
                return;
              }
              setDraft((prev) => ({ ...prev, voiceCloningEnabled: !prev.voiceCloningEnabled }));
            }}
            className="flex items-center justify-between p-3.5 rounded-xl bg-[#090D16] border border-slate-800 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                {!activePlan.allowsVoiceCloning && <Lock className="w-3 h-3 text-amber-400" />}
                Voice Cloning
              </p>
              <p className="text-[11px] text-slate-400">Match custom brand voiceprint</p>
            </div>
            <span className="text-xs font-semibold text-[#10B981]">
              {draft.voiceCloningEnabled ? 'Enabled' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activePlan.allowsWhiteLabel) {
                onTriggerPaywall('White-Label Client Sub-Accounts', 'enterprise');
                return;
              }
              setDraft((prev) => ({ ...prev, whiteLabelBranding: !prev.whiteLabelBranding }));
            }}
            className="flex items-center justify-between p-3.5 rounded-xl bg-[#090D16] border border-slate-800 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                {!activePlan.allowsWhiteLabel && <Lock className="w-3 h-3 text-amber-400" />}
                White-Label Sub-Account
              </p>
              <p className="text-[11px] text-slate-400">Custom agency client branding</p>
            </div>
            <span className="text-xs font-semibold text-[#10B981]">
              {draft.whiteLabelBranding ? 'Enabled' : 'Off'}
            </span>
          </button>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap"
          >
            {savedFlag ? (
              <>
                <Check className="w-4 h-4 text-[#10B981]" />
                <span>Saved Agent Configuration</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Voice Agent</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
