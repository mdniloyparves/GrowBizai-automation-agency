import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  analyzeCallTranscript,
  fetchAgentVoiceReply,
  formatDurationMMSS,
  speakTextWithBrowserTTS,
  stopBrowserTTS,
} from '../../services/voxflowService';
import type {
  VoxFlowAgent,
  VoxFlowCallLog,
  VoxFlowTranscriptTurn,
} from '../../types/voxflow';

interface VoxFlowSimulatorViewProps {
  agents: VoxFlowAgent[];
  initialAgentId?: string;
  onCallCompleted: (log: VoxFlowCallLog, minutesCharged: number) => void;
}

const CALLER_QUICK_PROMPTS = [
  'Hi, can I book an appointment for Thursday at 2:30 PM?',
  'What are your hours and pricing plans?',
  'I need to reschedule my visit and confirm insurance.',
];

export function VoxFlowSimulatorView({
  agents,
  initialAgentId,
  onCallCompleted,
}: VoxFlowSimulatorViewProps) {
  const [selectedAgentId, setSelectedAgentId] = useState(
    initialAgentId || agents[0]?.id || '',
  );
  const [callActive, setCallActive] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micListening, setMicListening] = useState(false);

  const [transcript, setTranscript] = useState<VoxFlowTranscriptTurn[]>([]);
  const [inputText, setInputText] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [analyzingCall, setAnalyzingCall] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedReport, setCompletedReport] = useState<VoxFlowCallLog | null>(null);

  const activeAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  useEffect(() => {
    if (initialAgentId && !callActive) {
      setSelectedAgentId(initialAgentId);
    }
  }, [initialAgentId, callActive]);

  useEffect(() => {
    if (!callActive) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callActive]);

  useEffect(() => {
    return () => stopBrowserTTS();
  }, []);

  const handleStartCall = () => {
    setErrorMsg('');
    setCompletedReport(null);
    setElapsedSeconds(0);
    setCallActive(true);

    const initialTurn: VoxFlowTranscriptTurn = {
      id: `turn-${Date.now()}`,
      sender: 'agent',
      text: activeAgent.greeting,
      timestamp: '00:01',
    };
    setTranscript([initialTurn]);

    if (ttsEnabled) {
      setIsSpeaking(true);
      speakTextWithBrowserTTS(activeAgent.greeting, activeAgent.voiceId, () => {
        setIsSpeaking(false);
      });
    }
  };

  const handleSendCallerTurn = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || replyLoading) return;
    setErrorMsg('');

    const callerTurn: VoxFlowTranscriptTurn = {
      id: `turn-${Date.now()}-c`,
      sender: 'caller',
      text: clean,
      timestamp: formatDurationMMSS(elapsedSeconds),
    };

    const nextTranscript = [...transcript, callerTurn];
    setTranscript(nextTranscript);
    setInputText('');
    setReplyLoading(true);

    try {
      const reply = await fetchAgentVoiceReply({
        agent: activeAgent,
        messages: nextTranscript.map((t) => ({ sender: t.sender, text: t.text })),
      });

      const agentTurn: VoxFlowTranscriptTurn = {
        id: `turn-${Date.now()}-a`,
        sender: 'agent',
        text: reply,
        timestamp: formatDurationMMSS(elapsedSeconds + 1),
      };

      setTranscript([...nextTranscript, agentTurn]);

      if (ttsEnabled) {
        setIsSpeaking(true);
        speakTextWithBrowserTTS(reply, activeAgent.voiceId, () => {
          setIsSpeaking(false);
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to get AI voice response.');
    } finally {
      setReplyLoading(false);
    }
  };

  const handleToggleMic = () => {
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
      setErrorMsg('Browser SpeechRecognition is unavailable—type your message below to simulate voice.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      setMicListening(true);
      setErrorMsg('');

      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript ?? '';
        setMicListening(false);
        if (spoken.trim()) {
          void handleSendCallerTurn(spoken);
        }
      };
      recognition.onerror = () => {
        setMicListening(false);
        setErrorMsg('Microphone capture cancelled or blocked—type below to talk to the agent.');
      };
      recognition.onend = () => setMicListening(false);
      recognition.start();
    } catch {
      setMicListening(false);
      setErrorMsg('Could not initialize browser microphone.');
    }
  };

  const handleEndCall = async () => {
    stopBrowserTTS();
    setIsSpeaking(false);
    setMicListening(false);
    setCallActive(false);

    const finalDuration = Math.max(15, elapsedSeconds);
    const minutesCharged = Math.max(1, Math.ceil(finalDuration / 60));

    setAnalyzingCall(true);
    setErrorMsg('');
    try {
      const analysis = await analyzeCallTranscript({
        agentName: activeAgent.name,
        agentRole: activeAgent.role,
        durationSeconds: finalDuration,
        transcript,
      });

      const logEntry: VoxFlowCallLog = {
        id: `call-${Date.now()}`,
        callerNumber: '+1 (415) 555-0109',
        callerName: 'Live Simulator Caller',
        agentId: activeAgent.id,
        agentName: activeAgent.name,
        direction: 'Inbound',
        durationSeconds: finalDuration,
        createdAt: new Date().toISOString(),
        sentiment: analysis.sentiment,
        appointmentBooked: analysis.appointmentBooked,
        summary: analysis.summary,
        actionItems: analysis.actionItems,
        waveform: [34, 62, 79, 48, 86, 65, 42, 77, 91, 56, 44, 72, 83, 50, 68, 41, 74, 59, 45, 32],
        transcript,
      };

      onCallCompleted(logEntry, minutesCharged);
      setCompletedReport(logEntry);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Call ended, but AI post-call analysis failed.',
      );
    } finally {
      setAnalyzingCall(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Phone Dialer & Waveform Card */}
      <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-400">Active Voice Agent</span>
            <select
              value={activeAgent.id}
              disabled={callActive}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#6366F1] disabled:opacity-60"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-[11px] font-mono text-slate-400">
            Assigned Line: {activeAgent.phoneNumber}
          </p>
        </div>

        {/* Live Phone Screen */}
        <div className="rounded-2xl bg-[#090D16] border border-slate-800 p-6 text-center space-y-5">
          <div className="flex items-center justify-between text-xs">
            <span
              className={`font-semibold ${
                callActive ? 'text-[#10B981]' : 'text-slate-400'
              }`}
            >
              {callActive
                ? isSpeaking
                  ? 'Agent Speaking'
                  : micListening
                    ? 'Listening to Mic'
                    : 'Call Connected'
                : 'Ready to Dial'}
            </span>
            <span className="font-mono tabular-nums text-white font-semibold">
              {formatDurationMMSS(elapsedSeconds)}
            </span>
          </div>

          {/* Animated Audio Waveform Visualizer */}
          <div className="h-20 flex items-center justify-center gap-1.5 px-3">
            {[32, 58, 86, 44, 94, 72, 48, 88, 96, 68, 52, 82, 60, 74, 42, 64, 80, 46].map(
              (height, idx) => (
                <span
                  key={`sim-wave-${idx}`}
                  className={`w-1.5 rounded-full transition-all duration-200 ${
                    callActive
                      ? isSpeaking || replyLoading || micListening
                        ? 'bg-gradient-to-t from-[#6366F1] to-[#10B981] animate-pulse'
                        : 'bg-[#10B981]/80'
                      : 'bg-slate-800'
                  }`}
                  style={{ height: callActive ? `${height}%` : '20%' }}
                />
              ),
            )}
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (ttsEnabled) stopBrowserTTS();
                setTtsEnabled((prev) => !prev);
              }}
              className="p-3 rounded-full bg-[#111827] border border-slate-700 text-slate-300 hover:text-white transition-colors"
              aria-label={ttsEnabled ? 'Mute voice audio' : 'Unmute voice audio'}
              title={ttsEnabled ? 'Mute AI Speech' : 'Unmute AI Speech'}
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {!callActive ? (
              <button
                type="button"
                onClick={handleStartCall}
                disabled={analyzingCall}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-[#10B981] hover:bg-[#059669] text-[#090D16] shadow-lg shadow-[#10B981]/25 transition-all whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Start Call</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleEndCall()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25 transition-all whitespace-nowrap"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End Call</span>
              </button>
            )}

            <button
              type="button"
              disabled={!callActive}
              onClick={handleToggleMic}
              className={`p-3 rounded-full border transition-colors disabled:opacity-40 ${
                micListening
                  ? 'bg-[#10B981] border-[#10B981] text-[#090D16]'
                  : 'bg-[#111827] border-slate-700 text-slate-300 hover:text-white'
              }`}
              aria-label="Speak with microphone"
              title="Speak via Web Speech Microphone"
            >
              {micListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Post-Call Gemini Analytics Card */}
        {analyzingCall && (
          <div className="p-4 rounded-xl bg-[#090D16] border border-[#6366F1]/40 flex items-center gap-3 text-xs text-slate-200">
            <Loader2 className="w-4 h-4 text-[#6366F1] animate-spin shrink-0" />
            <span>Generating AI Call Summary, Sentiment &amp; Action Items...</span>
          </div>
        )}

        {completedReport && !callActive && (
          <div className="p-4 rounded-xl bg-[#090D16] border border-[#10B981]/40 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#10B981]">
                <CheckCircle2 className="w-4 h-4" />
                Saved to Call Logs
              </span>
              <span
                className={`font-semibold ${
                  completedReport.sentiment === 'Positive'
                    ? 'text-[#10B981]'
                    : completedReport.sentiment === 'Negative'
                      ? 'text-rose-400'
                      : 'text-amber-400'
                }`}
              >
                Sentiment: {completedReport.sentiment}
              </span>
            </div>
            <p className="text-slate-200 leading-relaxed">{completedReport.summary}</p>
            {completedReport.actionItems.length > 0 && (
              <div className="pt-2 border-t border-slate-800 space-y-1">
                <p className="font-semibold text-white">Extracted Action Items:</p>
                <ul className="space-y-1 text-slate-300 list-disc pl-4">
                  {completedReport.actionItems.map((item, i) => (
                    <li key={`ai-${i}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Real-Time Transcript & Input */}
      <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between min-h-[520px] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#6366F1]">Real-Time Voice Transcript</p>
            <h2 className="font-display text-base font-bold text-white">
              {activeAgent.name} · {activeAgent.role}
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">Gemini 2.5 Flash</span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 max-h-[340px] pr-1">
          {transcript.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <PhoneCall className="w-8 h-8 text-[#6366F1] mx-auto" />
              <p className="text-sm font-medium text-white">
                Click &quot;Start Call&quot; to begin a live voice session
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Speak into your microphone or type caller messages below. After ending the call,
                VoxFlow AI automatically summarizes the transcript and extracts action items.
              </p>
            </div>
          ) : (
            transcript.map((turn) => (
              <div
                key={turn.id}
                className={`p-3.5 rounded-xl text-xs space-y-1 ${
                  turn.sender === 'agent'
                    ? 'bg-[#6366F1]/15 border border-[#6366F1]/35 text-slate-100 mr-8'
                    : 'bg-[#090D16] border border-slate-800 text-slate-200 ml-8'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">
                    {turn.sender === 'agent' ? activeAgent.name.split(' - ')[0] : 'Caller (You)'}
                  </span>
                  <span className="font-mono tabular-nums">{turn.timestamp}</span>
                </div>
                <p className="text-sm leading-relaxed">{turn.text}</p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-800">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/70 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick caller test prompts */}
          <div className="flex flex-wrap gap-2">
            {CALLER_QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={!callActive || replyLoading}
                onClick={() => void handleSendCallerTurn(q)}
                className="px-2.5 py-1 rounded-md text-[11px] bg-[#090D16] border border-slate-800 text-slate-300 hover:border-[#6366F1] hover:text-white disabled:opacity-40 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendCallerTurn(inputText);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              disabled={!callActive || replyLoading}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                callActive
                  ? 'Type caller message or click Mic button...'
                  : 'Start the call first to speak or type...'
              }
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#090D16] border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#6366F1] disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!callActive || replyLoading || !inputText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {replyLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
