import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface SuggestedAction {
  label: string;
  route: string;
}

interface AgentMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  suggestedActions?: SuggestedAction[];
}

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const DISMISSED_STORAGE_KEY = 'growbizai_sales_agent_dismissed';

const WELCOME_MESSAGE =
  'Welcome to GrowBizAI Agency! What are you looking for today? Ask me anything about our AI services or pricing plans.';

const INITIAL_ACTIONS: SuggestedAction[] = [
  { label: 'Explore AI Services', route: '/service' },
  { label: 'Compare Pricing Plans', route: '/pricing' },
  { label: 'See SaaS Portfolio', route: '/products' },
  { label: 'Book a Consultation', route: '/#consultation' },
];

const STARTER_PROMPTS = [
  'Which AI plan or SaaS tool fits my business?',
  'Tell me about WhatsApp & CRM automation ROI',
  'Show me MediCore HMS & GrowBiz Keyword Pro pricing',
];

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode recorded audio.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function GrowBizSalesAgentWidget() {
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.sessionStorage.getItem(DISMISSED_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: WELCOME_MESSAGE,
      suggestedActions: INITIAL_ACTIONS,
    },
  ]);

  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'idle' | 'listening' | 'recording' | 'transcribing'>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceRepliesEnabled, setVoiceRepliesEnabled] = useState(true);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isGeneratingSpeech, setIsGeneratingSpeech] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechRequestSeqRef = useRef(0);
  const messagesRef = useRef<AgentMessage[]>(messages);
  messagesRef.current = messages;

  const stopAudioPlayback = useCallback(() => {
    speechRequestSeqRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsGeneratingSpeech(false);
    setSpeakingMessageId(null);
  }, []);

  const cleanupVoiceCapture = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort?.();
        recognitionRef.current.stop();
      } catch {
        // Ignore cleanup errors on already-stopped recognition
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore recorder stop errors
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupVoiceCapture();
      stopAudioPlayback();
    };
  }, [cleanupVoiceCapture, stopAudioPlayback]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending, liveTranscript]);

  const speakWithBrowserFallback = useCallback(
    (text: string, messageId: string, requestSeq: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingMessageId(null);
        return;
      }
      if (speechRequestSeqRef.current !== requestSeq) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1.02;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && /natural|neural|google|samantha|aria/i.test(v.name)) ??
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onend = () => {
        if (speechRequestSeqRef.current === requestSeq) {
          setSpeakingMessageId(null);
        }
      };
      utterance.onerror = () => {
        if (speechRequestSeqRef.current === requestSeq) {
          setSpeakingMessageId(null);
        }
      };

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [],
  );

  const speakMessage = useCallback(
    async (text: string, messageId: string) => {
      stopAudioPlayback();
      const requestSeq = ++speechRequestSeqRef.current;
      setIsGeneratingSpeech(true);
      setSpeakingMessageId(messageId);

      try {
        const res = await fetch('/api/sales-agent/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });

        if (speechRequestSeqRef.current !== requestSeq) return;

        if (!res.ok) {
          setIsGeneratingSpeech(false);
          speakWithBrowserFallback(text, messageId, requestSeq);
          return;
        }

        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (speechRequestSeqRef.current !== requestSeq) return;

        if (!data.audioBase64) {
          setIsGeneratingSpeech(false);
          speakWithBrowserFallback(text, messageId, requestSeq);
          return;
        }

        const mimeType = data.mimeType || 'audio/wav';
        const audio = new Audio(`data:${mimeType};base64,${data.audioBase64}`);
        activeAudioRef.current = audio;

        audio.onended = () => {
          if (speechRequestSeqRef.current === requestSeq) {
            activeAudioRef.current = null;
            setSpeakingMessageId(null);
          }
        };
        audio.onerror = () => {
          if (speechRequestSeqRef.current === requestSeq) {
            activeAudioRef.current = null;
            speakWithBrowserFallback(text, messageId, requestSeq);
          }
        };

        setIsGeneratingSpeech(false);
        await audio.play();
      } catch {
        if (speechRequestSeqRef.current !== requestSeq) return;
        setIsGeneratingSpeech(false);
        speakWithBrowserFallback(text, messageId, requestSeq);
      }
    },
    [speakWithBrowserFallback, stopAudioPlayback],
  );

  const sendVisitorMessage = useCallback(
    async (rawText: string, options?: { forceSpeak?: boolean }) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      setErrorBanner(null);
      setInputValue('');
      setLiveTranscript('');

      const userMessage: AgentMessage = {
        id: `user-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      };

      const nextHistory = [...messagesRef.current, userMessage];
      setMessages(nextHistory);
      setIsSending(true);

      try {
        const res = await fetch('/api/sales-agent/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPath: `${location.pathname}${location.hash}`,
            messages: nextHistory.map((m) => ({
              sender: m.sender,
              text: m.text,
            })),
          }),
        });

        const payload = (await res.json()) as {
          reply?: string;
          suggestedActions?: SuggestedAction[];
          error?: string;
        };

        if (!res.ok || !payload.reply) {
          throw new Error(payload.error || 'Could not reach the GrowBizAI assistant right now.');
        }

        const aiMessage: AgentMessage = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: payload.reply,
          suggestedActions: Array.isArray(payload.suggestedActions)
            ? payload.suggestedActions
            : undefined,
        };

        setMessages((prev) => [...prev, aiMessage]);

        if (options?.forceSpeak || voiceRepliesEnabled) {
          void speakMessage(aiMessage.text, aiMessage.id);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to send message right now. Please try again.';
        setErrorBanner(message);
      } finally {
        setIsSending(false);
      }
    },
    [isSending, location.hash, location.pathname, speakMessage, voiceRepliesEnabled],
  );

  const handleNavigateRoute = useCallback(
    (route: string) => {
      if (route === '/#consultation') {
        if (location.pathname === '/') {
          document.getElementById('consultation')?.scrollIntoView({ behavior: 'smooth' });
        } else {
          navigate('/');
          window.setTimeout(() => {
            document.getElementById('consultation')?.scrollIntoView({ behavior: 'smooth' });
          }, 150);
        }
      } else {
        navigate(route);
      }

      if (typeof window !== 'undefined' && window.innerWidth < 640) {
        setIsOpen(false);
      }
    },
    [location.pathname, navigate],
  );

  const startMediaRecorderFallback = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorBanner('Microphone recording is not supported in this browser. Please type your question below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (mediaStreamRef.current) {
          for (const track of mediaStreamRef.current.getTracks()) {
            track.stop();
          }
          mediaStreamRef.current = null;
        }

        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (chunks.length === 0) {
          setVoiceMode('idle');
          return;
        }

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          setVoiceMode('idle');
          setErrorBanner('Audio clip was too short. Hold or speak clearly and try again.');
          return;
        }

        setVoiceMode('transcribing');
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/sales-agent/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType }),
          });
          const payload = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !payload.transcript) {
            throw new Error(payload.error || 'Could not transcribe audio.');
          }
          setVoiceMode('idle');
          setVoiceRepliesEnabled(true);
          await sendVisitorMessage(payload.transcript, { forceSpeak: true });
        } catch (err) {
          setVoiceMode('idle');
          setErrorBanner(
            err instanceof Error
              ? err.message
              : 'Voice transcription failed. You can also type your message below.',
          );
        }
      };

      recorder.start();
      setErrorBanner(null);
      setVoiceMode('recording');
    } catch {
      setVoiceMode('idle');
      setErrorBanner('Microphone access was blocked or unavailable. Allow mic permission or type below.');
    }
  }, [sendVisitorMessage]);

  const handleToggleVoiceInput = useCallback(() => {
    setErrorBanner(null);

    if (voiceMode === 'listening') {
      recognitionRef.current?.stop();
      setVoiceMode('idle');
      return;
    }

    if (voiceMode === 'recording') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        setVoiceMode('idle');
      }
      return;
    }

    if (voiceMode === 'transcribing' || isSending) return;

    stopAudioPlayback();

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognitionRef.current = recognition;

      let latestFinal = '';
      let latestInterim = '';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const results = event.results;
        if (!results) return;
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < results.length; i += 1) {
          const item = results[i];
          const text = item?.[0]?.transcript ?? '';
          if (item?.isFinal) {
            finalText += text;
          } else {
            interimText += text;
          }
        }
        if (finalText.trim()) {
          latestFinal = finalText.trim();
        }
        latestInterim = interimText.trim();
        setLiveTranscript(latestFinal || latestInterim);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const code = event.error ?? '';
        recognitionRef.current = null;
        setVoiceMode('idle');
        setLiveTranscript('');

        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorBanner('Microphone permission is required for voice chat. Please enable mic access in your browser.');
        } else if (code === 'no-speech') {
          setErrorBanner('No speech detected. Tap the microphone and speak clearly.');
        } else if (code !== 'aborted') {
          void startMediaRecorderFallback();
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setVoiceMode('idle');
        const spoken = (latestFinal || latestInterim).trim();
        setLiveTranscript('');
        if (spoken) {
          setVoiceRepliesEnabled(true);
          void sendVisitorMessage(spoken, { forceSpeak: true });
        }
      };

      setLiveTranscript('');
      setVoiceMode('listening');
      recognition.start();
    } catch {
      void startMediaRecorderFallback();
    }
  }, [isSending, sendVisitorMessage, startMediaRecorderFallback, stopAudioPlayback, voiceMode]);

  const handleMinimize = () => {
    cleanupVoiceCapture();
    stopAudioPlayback();
    setVoiceMode('idle');
    setIsOpen(false);
    try {
      window.sessionStorage.setItem(DISMISSED_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  };

  const handleOpen = () => {
    setIsOpen(true);
    try {
      window.sessionStorage.removeItem(DISMISSED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendVisitorMessage(inputValue);
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Open GrowBizAI Assistant & Sales Agent"
          className="btn-primary-glow inline-flex items-center gap-2.5 h-11 px-4 rounded-xl text-sm font-semibold shadow-2xl border border-emerald-400/40"
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>Ask GrowBizAI</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="GrowBizAI Agency AI Assistant and Sales Agent"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[396px] max-h-[min(580px,calc(100vh-2rem))] glass-modal rounded-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/90 bg-[#070D1F]/95">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">
              GrowBizAI Sales Agent
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              AI Advisory &amp; Two-Way Voice Chat
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(speakingMessageId || isGeneratingSpeech) && (
            <button
              type="button"
              onClick={stopAudioPlayback}
              title="Stop voice playback"
              aria-label="Stop voice playback"
              className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-200 hover:bg-amber-400/25 text-[11px] font-medium transition-colors"
            >
              <Square className="w-3 h-3 mr-1 fill-current" />
              Stop
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !voiceRepliesEnabled;
              setVoiceRepliesEnabled(next);
              if (!next) {
                stopAudioPlayback();
              }
            }}
            title={voiceRepliesEnabled ? 'Mute automatic voice replies' : 'Enable voice replies'}
            aria-label={voiceRepliesEnabled ? 'Mute automatic voice replies' : 'Enable voice replies'}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
              voiceRepliesEnabled
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            {voiceRepliesEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleMinimize}
            title="Minimize assistant"
            aria-label="Minimize assistant"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Message Feed */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 text-sm">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-emerald-500 text-slate-950 font-medium rounded-br-sm'
                  : 'bg-slate-900/90 border border-slate-800 text-slate-100 rounded-bl-sm'
              }`}
            >
              <p className="whitespace-pre-wrap break-words text-[13.5px]">{msg.text}</p>

              {msg.sender === 'ai' && (
                <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                  <span className="text-[10.5px] font-medium text-amber-300/90">
                    GrowBizAI Advisor
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (speakingMessageId === msg.id) {
                        stopAudioPlayback();
                      } else {
                        void speakMessage(msg.text, msg.id);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-emerald-300 transition-colors"
                    aria-label={speakingMessageId === msg.id ? 'Stop reading message' : 'Listen to message'}
                  >
                    {speakingMessageId === msg.id ? (
                      <>
                        {isGeneratingSpeech ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Square className="w-2.5 h-2.5 fill-current text-amber-300" />
                        )}
                        <span className="text-amber-300">
                          {isGeneratingSpeech ? 'Loading...' : 'Stop'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {msg.sender === 'ai' && msg.suggestedActions && msg.suggestedActions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                {msg.suggestedActions.map((action) => (
                  <button
                    key={`${msg.id}-${action.route}-${action.label}`}
                    type="button"
                    onClick={() => handleNavigateRoute(action.route)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900/95 border border-emerald-500/35 text-xs font-medium text-emerald-300 hover:border-amber-400/60 hover:text-amber-200 transition-colors"
                  >
                    <span>{action.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {messages.length === 1 && !isSending && (
          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
              Quick Questions
            </p>
            <div className="flex flex-col gap-1.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendVisitorMessage(prompt)}
                  className="text-left px-3 py-2 rounded-xl bg-white/[0.03] border border-slate-800 hover:border-amber-400/50 text-xs text-slate-200 hover:text-white transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {voiceMode !== 'idle' && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-200">
            {voiceMode === 'listening' && (
              <span>
                Listening{liveTranscript ? `: "${liveTranscript}"` : '... speak clearly into your microphone'}
              </span>
            )}
            {voiceMode === 'recording' && (
              <span>Recording voice message... tap the Stop Mic button to send.</span>
            )}
            {voiceMode === 'transcribing' && (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Transcribing your voice message...
              </span>
            )}
          </div>
        )}

        {isSending && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              <span>Preparing tailored recommendation...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Inline Notice */}
      {errorBanner && (
        <div
          role="alert"
          className="relative z-10 mx-4 mb-2 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start justify-between gap-2"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error"
            className="text-rose-200 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 p-3 border-t border-slate-800/90 bg-[#070D1F]/95 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleToggleVoiceInput}
          disabled={isSending || voiceMode === 'transcribing'}
          title={
            voiceMode === 'listening' || voiceMode === 'recording'
              ? 'Stop voice input'
              : 'Speak to GrowBizAI via microphone'
          }
          aria-label={
            voiceMode === 'listening' || voiceMode === 'recording'
              ? 'Stop voice input'
              : 'Start voice chat'
          }
          className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border shrink-0 transition-colors disabled:opacity-50 ${
            voiceMode === 'listening' || voiceMode === 'recording'
              ? 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300'
              : 'bg-slate-900 border-slate-700 text-emerald-300 hover:border-emerald-400 hover:text-emerald-200'
          }`}
        >
          {voiceMode === 'listening' || voiceMode === 'recording' ? (
            <MicOff className="w-4 h-4" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about AI services, SaaS plans..."
          aria-label="Message GrowBizAI Sales Agent"
          className="input-obsidian flex-1 min-w-0 h-10 px-3 rounded-xl text-sm"
        />

        <button
          type="submit"
          disabled={!inputValue.trim() || isSending}
          aria-label="Send message"
          className="btn-primary-glow inline-flex items-center justify-center w-10 h-10 rounded-xl shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
