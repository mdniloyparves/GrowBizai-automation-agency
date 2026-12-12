import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Loader2,
  Mic,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
} from 'lucide-react';
import {
  VOXFLOW_PLANS,
  VOXFLOW_STUDIO_IMAGE,
  VOXFLOW_USE_CASES,
} from '../../data/voxflowDefaults';
import {
  fetchAgentVoiceReply,
  speakTextWithBrowserTTS,
  stopBrowserTTS,
} from '../../services/voxflowService';
import type {
  VoxFlowAgent,
  VoxFlowBillingCycle,
  VoxFlowPlan,
  VoxFlowPlanId,
} from '../../types/voxflow';

interface VoxFlowLandingViewProps {
  activePlanId: VoxFlowPlanId;
  billingCycle: VoxFlowBillingCycle;
  agents: VoxFlowAgent[];
  onChangeCycle: (cycle: VoxFlowBillingCycle) => void;
  onSelectPlan: (plan: VoxFlowPlan) => void;
  onOpenSimulator: (agentId?: string) => void;
  onOpenBuilder: () => void;
}

export function VoxFlowLandingView({
  activePlanId,
  billingCycle,
  agents,
  onChangeCycle,
  onSelectPlan,
  onOpenSimulator,
  onOpenBuilder,
}: VoxFlowLandingViewProps) {
  const [selectedUseCaseId, setSelectedUseCaseId] = useState(VOXFLOW_USE_CASES[0].id);
  const [testCallActive, setTestCallActive] = useState(false);
  const [callerInput, setCallerInput] = useState(VOXFLOW_USE_CASES[0].sampleCallerPrompt);
  const [widgetTurns, setWidgetTurns] = useState<Array<{ sender: 'caller' | 'agent'; text: string }>>(
    [],
  );
  const [widgetLoading, setWidgetLoading] = useState(false);
  const [widgetError, setWidgetError] = useState('');
  const [listeningMic, setListeningMic] = useState(false);
  const [studioImgError, setStudioImgError] = useState(false);

  const activeUseCase =
    VOXFLOW_USE_CASES.find((u) => u.id === selectedUseCaseId) ?? VOXFLOW_USE_CASES[0];
  const activeDemoAgent =
    agents.find((a) => a.id === activeUseCase.defaultAgentId) ?? agents[0];

  const handleUseCaseSwitch = (useCaseId: string) => {
    const uc = VOXFLOW_USE_CASES.find((u) => u.id === useCaseId) ?? VOXFLOW_USE_CASES[0];
    setSelectedUseCaseId(uc.id);
    setCallerInput(uc.sampleCallerPrompt);
    setWidgetError('');
    if (testCallActive) {
      stopBrowserTTS();
      setTestCallActive(false);
      setWidgetTurns([]);
    }
  };

  const handleStartTestWidget = () => {
    setWidgetError('');
    setTestCallActive(true);
    const greeting = activeDemoAgent.greeting;
    setWidgetTurns([{ sender: 'agent', text: greeting }]);
    speakTextWithBrowserTTS(greeting, activeDemoAgent.voiceId);
  };

  const handleEndTestWidget = () => {
    stopBrowserTTS();
    setTestCallActive(false);
    setListeningMic(false);
  };

  const sendWidgetCallerMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || widgetLoading) return;
    setWidgetError('');
    if (!testCallActive) {
      setTestCallActive(true);
    }

    const updatedTurns: Array<{ sender: 'caller' | 'agent'; text: string }> = [
      ...widgetTurns,
      { sender: 'caller', text: clean },
    ];
    setWidgetTurns(updatedTurns);
    setCallerInput('');
    setWidgetLoading(true);

    try {
      const reply = await fetchAgentVoiceReply({
        agent: activeDemoAgent,
        messages: updatedTurns,
      });
      setWidgetTurns([...updatedTurns, { sender: 'agent', text: reply }]);
      speakTextWithBrowserTTS(reply, activeDemoAgent.voiceId);
    } catch (err) {
      setWidgetError(err instanceof Error ? err.message : 'Unable to reach voice agent.');
    } finally {
      setWidgetLoading(false);
    }
  };

  const handleMicCapture = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };

    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setWidgetError('Microphone speech recognition is not supported in this browser—type your message below.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      setListeningMic(true);
      setWidgetError('');
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript ?? '';
        setListeningMic(false);
        if (spoken.trim()) {
          void sendWidgetCallerMessage(spoken);
        }
      };
      recognition.onerror = () => {
        setListeningMic(false);
        setWidgetError('Microphone unavailable—you can type directly in the simulator.');
      };
      recognition.onend = () => setListeningMic(false);
      recognition.start();
    } catch {
      setListeningMic(false);
      setWidgetError('Unable to access microphone.');
    }
  };

  return (
    <div className="space-y-16 pb-12">
      {/* 1. Enterprise AI Hero + Live Voice Agent Test Widget */}
      <section className="relative overflow-hidden rounded-2xl bg-[#111827]/90 border border-slate-800 p-6 sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full bg-[#6366F1]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#10B981]/10 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold text-[#10B981]">
              VoxFlow AI · Enterprise Neural Voice Infrastructure
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.12] text-balance">
              Deploy Human-Like AI Voice Agents for Calls &amp; Support 24/7
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
              Answer inbound phone lines on the first ring, book appointments directly into your
              calendar, qualify outbound leads, and log every transcript and sentiment score
              automatically.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenSimulator(activeDemoAgent.id)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors shadow-lg shadow-[#6366F1]/25 whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Open Full Call Simulator</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenBuilder}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[#090D16] border border-slate-700 text-slate-200 hover:border-[#6366F1] hover:text-white transition-colors whitespace-nowrap"
              >
                <span>Build Custom Voice Agent</span>
              </button>
            </div>

            {/* Use-Case Tabs */}
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#090D16] border border-slate-800 rounded-xl w-fit">
                {VOXFLOW_USE_CASES.map((uc) => (
                  <button
                    key={uc.id}
                    type="button"
                    onClick={() => handleUseCaseSwitch(uc.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      uc.id === selectedUseCaseId
                        ? 'bg-[#6366F1] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {uc.label}
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#090D16]/90 border border-slate-800 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-semibold text-white">
                    {activeUseCase.headline}
                  </h2>
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-[#10B981]">
                    {activeUseCase.metric}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {activeUseCase.description}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive "Test Live Voice Agent" Homepage Widget */}
          <div className="lg:col-span-5 bg-[#090D16] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <p className="text-[11px] font-semibold text-[#10B981]">
                  Test Live Voice Agent
                </p>
                <h3 className="font-display text-sm font-semibold text-white truncate max-w-[230px]">
                  {activeDemoAgent.name}
                </h3>
              </div>
              {testCallActive ? (
                <button
                  type="button"
                  onClick={handleEndTestWidget}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>End</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartTestWidget}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#10B981] hover:bg-[#059669] text-[#090D16] transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Start Test Call</span>
                </button>
              )}
            </div>

            {/* Audio Waveform Visualizer */}
            <div className="h-14 rounded-xl bg-[#111827] border border-slate-800 px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 flex-1 h-8 justify-center">
                {[38, 66, 84, 52, 92, 68, 44, 78, 95, 62, 48, 82, 58, 74, 42, 64].map((h, i) => (
                  <span
                    key={`wave-${i}`}
                    className={`w-1 rounded-full transition-all duration-300 ${
                      testCallActive
                        ? widgetLoading
                          ? 'bg-[#6366F1] animate-pulse'
                          : 'bg-[#10B981]'
                        : 'bg-slate-700'
                    }`}
                    style={{ height: testCallActive ? `${h}%` : '22%' }}
                  />
                ))}
              </div>
              <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                {testCallActive ? (widgetLoading ? 'Thinking' : 'Live') : 'Standby'}
              </span>
            </div>

            {/* Live Transcript Window */}
            <div className="h-44 overflow-y-auto rounded-xl bg-[#111827]/70 border border-slate-800 p-3 space-y-2.5 text-xs">
              {widgetTurns.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 px-4 space-y-1">
                  <Volume2 className="w-5 h-5 text-[#6366F1]" />
                  <p>
                    Click <span className="text-white font-medium">Start Test Call</span> or send
                    the sample prompt below to speak with {activeDemoAgent.name.split(' - ')[0]}.
                  </p>
                </div>
              ) : (
                widgetTurns.map((turn, idx) => (
                  <div
                    key={`wt-${idx}`}
                    className={`p-2.5 rounded-lg ${
                      turn.sender === 'agent'
                        ? 'bg-[#6366F1]/15 border border-[#6366F1]/30 text-slate-100'
                        : 'bg-slate-800/90 text-slate-200 ml-6'
                    }`}
                  >
                    <p className="text-[10px] font-semibold text-slate-400 mb-0.5">
                      {turn.sender === 'agent' ? activeDemoAgent.name.split(' - ')[0] : 'You (Caller)'}
                    </p>
                    <p className="leading-relaxed">{turn.text}</p>
                  </div>
                ))
              )}
            </div>

            {widgetError && (
              <p className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-lg px-3 py-2">
                {widgetError}
              </p>
            )}

            {/* Mic + Text Caller Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendWidgetCallerMessage(callerInput);
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={handleMicCapture}
                className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
                  listeningMic
                    ? 'bg-[#10B981] border-[#10B981] text-[#090D16]'
                    : 'bg-[#111827] border-slate-700 text-slate-300 hover:text-white'
                }`}
                aria-label="Speak via microphone"
                title="Speak via microphone"
              >
                <Mic className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={callerInput}
                onChange={(e) => setCallerInput(e.target.value)}
                placeholder="Ask the voice agent anything..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#111827] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#6366F1]"
              />
              <button
                type="submit"
                disabled={widgetLoading || !callerInput.trim()}
                className="p-2.5 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition-colors shrink-0"
                aria-label="Send caller prompt"
              >
                {widgetLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Visual Acoustic Console Highlight */}
      <section className="bg-[#111827]/90 border border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 min-h-[210px] relative">
          {!studioImgError ? (
            <img
              src={VOXFLOW_STUDIO_IMAGE}
              alt="VoxFlow AI enterprise neural voice acoustic studio"
              referrerPolicy="no-referrer"
              onError={() => setStudioImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#6366F1]/20 to-[#10B981]/20 flex items-center justify-center">
              <PhoneCall className="w-10 h-10 text-[#6366F1]" />
            </div>
          )}
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#10B981]">
            Built for High-Volume Telephony &amp; Support Teams
          </p>
          <h2 className="font-display text-2xl font-bold text-white text-balance">
            No-Code Agent Prompts, Knowledge Bases &amp; Post-Call Action Extraction
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Every simulated or live phone call automatically produces a crisp summary, caller
            sentiment classification, and extracted booking or billing action items ready for your CRM.
          </p>
        </div>
      </section>

      {/* 2. Subscription Pricing Table */}
      <section className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#10B981]">
              Subscription &amp; Pay-As-You-Go Minute Rates
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Predictable Voice Infrastructure Pricing
            </h2>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#111827] border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeCycle('monthly')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => onChangeCycle('yearly')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                billingCycle === 'yearly'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Yearly (Save 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {VOXFLOW_PLANS.map((plan) => {
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            const isCurrent = plan.id === activePlanId;
            return (
              <article
                key={plan.id}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between ${
                  plan.isPopular
                    ? 'bg-[#111827] border-2 border-[#6366F1] shadow-xl shadow-[#6366F1]/15'
                    : 'bg-[#111827] border border-slate-800'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">{plan.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{plan.audience}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/30 text-[10px] font-semibold text-[#10B981] whitespace-nowrap">
                        14-Day Free Trial
                      </span>
                      {plan.isPopular && (
                        <span className="px-2 py-0.5 rounded bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24] whitespace-nowrap">
                          Most Popular
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-4xl font-bold text-white">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-400">
                      /mo{billingCycle === 'yearly' ? ' billed yearly' : ''}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-[#090D16] border border-slate-800 text-xs font-mono tabular-nums flex items-center justify-between">
                    <span className="text-slate-300">
                      {plan.includedMinutes.toLocaleString()} mins/mo
                    </span>
                    <span className="text-[#10B981] font-semibold">{plan.extraMinuteRate}</span>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan)}
                    disabled={isCurrent}
                    className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                      isCurrent
                        ? 'bg-slate-800 text-slate-400 cursor-default'
                        : plan.isPopular
                          ? 'bg-[#6366F1] hover:bg-[#4F46E5] text-white'
                          : 'bg-[#090D16] border border-slate-700 text-white hover:border-[#6366F1]'
                    }`}
                  >
                    {isCurrent ? 'Current Plan' : `Subscribe to ${plan.name}`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
