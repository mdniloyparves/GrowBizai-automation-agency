import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Languages,
  Mic,
  MicOff,
  PhoneOff,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

interface PresetVoiceOption {
  id: string;
  displayName: string;
  gender?: string;
  languageCode?: string;
  accent?: string;
}

interface TranslationTurn {
  id: string;
  timestamp: string;
  targetLanguageLabel: string;
  originalText: string;
  translatedText: string;
}

type ConnectionState = 'idle' | 'connecting' | 'live' | 'error';

const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'bn', label: 'Bangla', nativeLabel: 'বাংলা' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語' },
  { code: 'ko', label: 'Korean', nativeLabel: '한국어' },
  { code: 'zh', label: 'Chinese (Mandarin)', nativeLabel: '中文' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'pt', label: 'Portuguese', nativeLabel: 'Português' },
  { code: 'it', label: 'Italian', nativeLabel: 'Italiano' },
  { code: 'tr', label: 'Turkish', nativeLabel: 'Türkçe' },
  { code: 'vi', label: 'Vietnamese', nativeLabel: 'Tiếng Việt' },
  { code: 'th', label: 'Thai', nativeLabel: 'ไทย' },
  { code: 'id', label: 'Indonesian', nativeLabel: 'Bahasa Indonesia' },
  { code: 'nl', label: 'Dutch', nativeLabel: 'Nederlands' },
  { code: 'pl', label: 'Polish', nativeLabel: 'Polski' },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский' },
  { code: 'uk', label: 'Ukrainian', nativeLabel: 'Українська' },
  { code: 'sv', label: 'Swedish', nativeLabel: 'Svenska' },
  { code: 'ms', label: 'Malay', nativeLabel: 'Bahasa Melayu' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'fil', label: 'Filipino', nativeLabel: 'Filipino' },
];

const QUICK_LANGUAGE_TARGETS: Array<{ code: string; label: string }> = [
  { code: 'es', label: 'To Spanish' },
  { code: 'bn', label: 'To Bangla' },
  { code: 'en', label: 'To English' },
  { code: 'ar', label: 'To Arabic' },
  { code: 'fr', label: 'To French' },
  { code: 'ja', label: 'To Japanese' },
];

const DEFAULT_VOICES: PresetVoiceOption[] = [
  { id: 'Kore', displayName: 'Kore', gender: 'Female', accent: 'Balanced' },
  { id: 'Zephyr', displayName: 'Zephyr', gender: 'Female', accent: 'Warm' },
  { id: 'Puck', displayName: 'Puck', gender: 'Male', accent: 'Energetic' },
  { id: 'Charon', displayName: 'Charon', gender: 'Male', accent: 'Calm' },
  { id: 'Fenrir', displayName: 'Fenrir', gender: 'Male', accent: 'Clear' },
  { id: 'Aoede', displayName: 'Aoede', gender: 'Female', accent: 'Expressive' },
];

function downsampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000) return input;
  const ratio = sourceRate / 16000;
  const targetLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(targetLength);
  for (let i = 0; i < targetLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const nextIdx = Math.min(idx + 1, input.length - 1);
    result[i] = input[idx] * (1 - frac) + input[nextIdx] * frac;
  }
  return result;
}

function pcmFloat32ToBase64(samples: Float32Array): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(i * 2, int16, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm24kToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function mergeStreamChunk(current: string, incoming: string): string {
  if (!current) return incoming;
  if (!incoming) return current;
  const endsWithSpace = /\s$/.test(current);
  const startsWithSpaceOrPunct = /^[\s.,!?;:)'"\]]/.test(incoming);
  if (endsWithSpace || startsWithSpaceOrPunct) {
    return `${current}${incoming}`;
  }
  return `${current} ${incoming}`;
}

export function LiveTranslatePage() {
  const [targetLanguageCode, setTargetLanguageCode] = useState<string>('es');
  const [voiceName, setVoiceName] = useState<string>('auto');
  const [echoTargetLanguage, setEchoTargetLanguage] = useState<boolean>(false);
  const [voices, setVoices] = useState<PresetVoiceOption[]>(DEFAULT_VOICES);

  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [turns, setTurns] = useState<TranslationTurn[]>([]);
  const [copiedTranscript, setCopiedTranscript] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionReadyRef = useRef<boolean>(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMicMutedRef = useRef<boolean>(false);
  const isSpeakerMutedRef = useRef<boolean>(false);
  const activeTurnIdRef = useRef<string | null>(null);
  const lastMeterUpdateRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const targetLanguageObj =
    TARGET_LANGUAGES.find((lang) => lang.code === targetLanguageCode) ?? TARGET_LANGUAGES[0];

  useEffect(() => {
    isMicMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  useEffect(() => {
    isSpeakerMutedRef.current = isSpeakerMuted;
    if (isSpeakerMuted) {
      activeSourcesRef.current.forEach((src) => {
        try {
          src.stop();
        } catch {
          // ignore
        }
      });
      activeSourcesRef.current.clear();
      nextStartTimeRef.current = 0;
    }
  }, [isSpeakerMuted]);

  useEffect(() => {
    let active = true;
    fetch('/api/live-translate/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: PresetVoiceOption[] } | null) => {
        if (!active || !data?.voices?.length) return;
        const merged = new Map<string, PresetVoiceOption>();
        for (const v of DEFAULT_VOICES) merged.set(v.id, v);
        for (const v of data.voices) {
          if (v.id && !merged.has(v.id)) {
            merged.set(v.id, v);
          }
        }
        setVoices(Array.from(merged.values()));
      })
      .catch(() => {
        // Keep curated default preset voices
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (connectionState !== 'live') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [connectionState]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns]);

  const stopPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const cleanupSession = useCallback(
    (nextState: ConnectionState = 'idle') => {
      sessionReadyRef.current = false;
      activeTurnIdRef.current = null;
      stopPlaybackQueue();

      if (processorRef.current) {
        try {
          processorRef.current.onaudioprocess = null;
          processorRef.current.disconnect();
        } catch {
          // ignore
        }
        processorRef.current = null;
      }

      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }

      if (inputCtxRef.current) {
        void inputCtxRef.current.close().catch(() => {});
        inputCtxRef.current = null;
      }

      if (outputCtxRef.current) {
        void outputCtxRef.current.close().catch(() => {});
        outputCtxRef.current = null;
      }

      if (wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onmessage = null;
          wsRef.current.onerror = null;
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      setMicLevel(0);
      setConnectionState(nextState);
    },
    [stopPlaybackQueue],
  );

  useEffect(() => {
    return () => {
      cleanupSession('idle');
    };
  }, [cleanupSession]);

  const play24kAudioChunk = useCallback((base64Audio: string) => {
    if (isSpeakerMutedRef.current) return;
    const outputCtx = outputCtxRef.current;
    if (!outputCtx) return;

    if (outputCtx.state === 'suspended') {
      void outputCtx.resume().catch(() => {});
    }

    const float32 = base64Pcm24kToFloat32(base64Audio);
    if (float32.length === 0) return;

    const buffer = outputCtx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);

    const source = outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outputCtx.destination);

    const startAt = Math.max(outputCtx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const appendTranscript = useCallback(
    (kind: 'input' | 'output', chunkText: string, langLabel: string) => {
      const cleaned = chunkText.trim();
      if (!cleaned) return;

      const currentTurnId = activeTurnIdRef.current;
      if (currentTurnId) {
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === currentTurnId
              ? {
                  ...turn,
                  originalText:
                    kind === 'input'
                      ? mergeStreamChunk(turn.originalText, cleaned)
                      : turn.originalText,
                  translatedText:
                    kind === 'output'
                      ? mergeStreamChunk(turn.translatedText, cleaned)
                      : turn.translatedText,
                }
              : turn,
          ),
        );
        return;
      }

      const newTurnId = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeTurnIdRef.current = newTurnId;
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setTurns((prev) => [
        ...prev,
        {
          id: newTurnId,
          timestamp: nowLabel,
          targetLanguageLabel: langLabel,
          originalText: kind === 'input' ? cleaned : '',
          translatedText: kind === 'output' ? cleaned : '',
        },
      ]);
    },
    [],
  );

  const startSession = useCallback(
    async (
      langCode = targetLanguageCode,
      voice = voiceName,
      echo = echoTargetLanguage,
    ) => {
      cleanupSession('connecting');
      setErrorMsg(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Microphone capture is not supported in this browser.');
        setConnectionState('error');
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Microphone permission denied. Allow microphone access to translate speech.';
        setErrorMsg(msg);
        setConnectionState('error');
        return;
      }

      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume().catch(() => {});
      }

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        targetLanguageCode: langCode,
        voiceName: voice,
        echoTargetLanguage: String(echo),
      });
      const wsUrl = `${wsProtocol}//${window.location.host}/api/live-translate/ws?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const langLabel =
        TARGET_LANGUAGES.find((item) => item.code === langCode)?.label ?? langCode.toUpperCase();

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            error?: string;
            reason?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            turnComplete?: boolean;
          };

          if (msg.type === 'ready') {
            sessionReadyRef.current = true;
            setConnectionState('live');
            return;
          }

          if (msg.error) {
            setErrorMsg(msg.error);
            cleanupSession('error');
            return;
          }

          if (msg.type === 'closed') {
            cleanupSession('idle');
            return;
          }

          if (msg.inputTranscript) {
            appendTranscript('input', msg.inputTranscript, langLabel);
          }

          if (msg.outputTranscript) {
            appendTranscript('output', msg.outputTranscript, langLabel);
          }

          if (msg.audio) {
            play24kAudioChunk(msg.audio);
          }

          if (msg.interrupted) {
            stopPlaybackQueue();
          }

          if (msg.turnComplete) {
            activeTurnIdRef.current = null;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection error while connecting to Live Translation.');
        cleanupSession('error');
      };

      ws.onclose = () => {
        if (sessionReadyRef.current) {
          cleanupSession('idle');
        }
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      processor.onaudioprocess = (event) => {
        const channelData = event.inputBuffer.getChannelData(0);

        // Update meter smoothly at ~12fps
        const now = performance.now();
        if (now - lastMeterUpdateRef.current > 80) {
          lastMeterUpdateRef.current = now;
          if (isMicMutedRef.current) {
            setMicLevel(0);
          } else {
            let sum = 0;
            for (let i = 0; i < channelData.length; i++) {
              sum += channelData[i] * channelData[i];
            }
            const rms = Math.sqrt(sum / channelData.length);
            setMicLevel(Math.min(100, Math.round(rms * 420)));
          }
        }

        if (
          isMicMutedRef.current ||
          !sessionReadyRef.current ||
          !wsRef.current ||
          wsRef.current.readyState !== WebSocket.OPEN
        ) {
          return;
        }

        const pcm16k = downsampleTo16k(channelData, inputCtx.sampleRate);
        const base64Audio = pcmFloat32ToBase64(pcm16k);
        wsRef.current.send(JSON.stringify({ audio: base64Audio }));
      };
    },
    [
      appendTranscript,
      cleanupSession,
      echoTargetLanguage,
      play24kAudioChunk,
      stopPlaybackQueue,
      targetLanguageCode,
      voiceName,
    ],
  );

  const handleLanguageChange = (nextCode: string) => {
    setTargetLanguageCode(nextCode);
    if (connectionState === 'live' || connectionState === 'connecting') {
      void startSession(nextCode, voiceName, echoTargetLanguage);
    }
  };

  const handleVoiceChange = (nextVoice: string) => {
    setVoiceName(nextVoice);
    if (connectionState === 'live' || connectionState === 'connecting') {
      void startSession(targetLanguageCode, nextVoice, echoTargetLanguage);
    }
  };

  const handleEchoToggle = () => {
    const nextEcho = !echoTargetLanguage;
    setEchoTargetLanguage(nextEcho);
    if (connectionState === 'live' || connectionState === 'connecting') {
      void startSession(targetLanguageCode, voiceName, nextEcho);
    }
  };

  const handleCopyTranscript = async () => {
    if (turns.length === 0) return;
    const formatted = turns
      .map(
        (turn) =>
          `[${turn.timestamp}] Spoken: ${turn.originalText || '—'}\nTranslated (${turn.targetLanguageLabel}): ${turn.translatedText || '—'}`,
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const isActive = connectionState === 'live' || connectionState === 'connecting';

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#10B981] mb-2">
            <Languages className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Real-Time Speech-to-Speech Translation</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Live Voice <span className="text-metallic">Interpreter</span>
          </h1>
          <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
            Speak naturally into your microphone and hear instant low-latency voice translation
            with live bilingual transcripts—ready for sales calls, client onboarding, and support.
          </p>
        </div>

        {/* Quick Language Presets */}
        <div
          role="group"
          aria-label="Quick target language presets"
          className="flex flex-wrap items-center gap-2"
        >
          {QUICK_LANGUAGE_TARGETS.map((preset) => {
            const selected = targetLanguageCode === preset.code;
            return (
              <button
                key={preset.code}
                type="button"
                onClick={() => handleLanguageChange(preset.code)}
                aria-pressed={selected}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  selected
                    ? 'bg-[#10B981]/15 border-[#10B981]/55 text-[#10B981]'
                    : 'bg-[#091229]/70 border-slate-800 text-[#94A3B8] hover:text-white hover:border-slate-700'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Translator Console */}
      <div className="glass-card-navy-gold rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 4 Columns: Audio Session Controls & Configuration */}
          <div className="lg:col-span-4 space-y-6">
            <div>
              <label
                htmlFor="live-target-language"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Target Output Language
              </label>
              <div className="relative">
                <Globe
                  className="w-4 h-4 text-[#10B981] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="live-target-language"
                  value={targetLanguageCode}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                >
                  {TARGET_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} ({lang.nativeLabel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="live-voice-preset"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Interpreter Voice
              </label>
              <select
                id="live-voice-preset"
                value={voiceName}
                onChange={(e) => handleVoiceChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
              >
                <option value="auto">Mirror Speaker Voice (Default)</option>
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.displayName}
                    {v.gender ? ` · ${v.gender}` : ''}
                    {v.accent ? ` (${v.accent})` : ''}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                Mirror mode preserves speaker tone automatically, or choose a preset studio voice.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-200">Echo Target Language</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Speak back input already spoken in {targetLanguageObj.label}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={echoTargetLanguage}
                aria-label="Toggle echo target language"
                onClick={handleEchoToggle}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  echoTargetLanguage
                    ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                    : 'bg-[#060B19] border-slate-800 text-[#94A3B8] hover:text-white'
                }`}
              >
                {echoTargetLanguage ? 'On' : 'Off'}
              </button>
            </div>

            {/* Microphone & Session Action Bar */}
            <div className="pt-5 border-t border-slate-800/80 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">Session Status</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    connectionState === 'live'
                      ? 'text-[#10B981]'
                      : connectionState === 'connecting'
                        ? 'text-[#FBBF24]'
                        : connectionState === 'error'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                  }`}
                >
                  {connectionState === 'live'
                    ? `Live · ${formatTimer(elapsedSec)}`
                    : connectionState === 'connecting'
                      ? 'Connecting...'
                      : connectionState === 'error'
                        ? 'Connection Error'
                        : 'Ready'}
                </span>
              </div>

              {/* Live Mic Input Level Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#94A3B8] mb-1.5">
                  <span>16kHz Mic Signal</span>
                  <span className="font-mono tabular-nums">
                    {isMicMuted ? 'Muted' : `${micLevel}%`}
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 6"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="h-2 w-full rounded-full bg-slate-800/90 block"
                >
                  <rect
                    x={0}
                    y={0}
                    width={isActive && !isMicMuted ? Math.max(4, micLevel) : 0}
                    height={6}
                    rx={3}
                    className="fill-[#10B981] transition-all duration-100"
                  />
                </svg>
              </div>

              <div className="space-y-2.5 pt-2">
                {!isActive ? (
                  <button
                    type="button"
                    onClick={() => void startSession()}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap min-h-[44px]"
                  >
                    <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Start Live Translation
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => cleanupSession('idle')}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors whitespace-nowrap min-h-[44px]"
                  >
                    <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                    End Live Session
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!isActive}
                    onClick={() => setIsMicMuted((prev) => !prev)}
                    aria-pressed={isMicMuted}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium btn-secondary-glass disabled:opacity-45 rounded-lg whitespace-nowrap min-h-[40px]"
                  >
                    {isMicMuted ? (
                      <>
                        <MicOff className="w-3.5 h-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                        Unmute Mic
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Mute Mic
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSpeakerMuted((prev) => !prev)}
                    aria-pressed={isSpeakerMuted}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap min-h-[40px]"
                  >
                    {isSpeakerMuted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                        Unmute Audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Mute Audio
                      </>
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs text-rose-300 bg-rose-950/40 border border-rose-900/70 rounded-lg p-3 leading-relaxed"
                >
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          {/* Right 8 Columns: Real-Time Bilingual Transcript Feed */}
          <div className="lg:col-span-8 pt-6 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-8 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Live Bilingual Transcript ({targetLanguageObj.label})
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Streaming 16kHz voice input and 24kHz translated audio playback
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={turns.length === 0}
                  onClick={() => void handleCopyTranscript()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-secondary-glass disabled:opacity-45 rounded-lg whitespace-nowrap"
                >
                  {copiedTranscript ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Log
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={turns.length === 0}
                  onClick={() => {
                    setTurns([]);
                    activeTurnIdRef.current = null;
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-secondary-glass disabled:opacity-45 rounded-lg whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>

            <div
              aria-live="polite"
              className="mt-5 min-h-[380px] max-h-[520px] overflow-y-auto pr-1 space-y-4"
            >
              {turns.length === 0 ? (
                <div className="h-[340px] flex flex-col items-center justify-center text-center px-6">
                  <Languages className="w-10 h-10 text-[#10B981]/70 mb-3" aria-hidden="true" />
                  <p className="font-display text-base font-semibold text-white">
                    {connectionState === 'live'
                      ? 'Listening — Speak Into Your Microphone'
                      : 'Ready for Instant Speech-to-Speech Translation'}
                  </p>
                  <p className="mt-1.5 text-xs text-[#94A3B8] max-w-md leading-relaxed">
                    {connectionState === 'live'
                      ? `Speak in any language. GrowBizAI will translate and speak back in ${targetLanguageObj.label} automatically.`
                      : `Click "Start Live Translation", allow microphone access, and speak naturally. Your speech and ${targetLanguageObj.label} translation will stream here in real time.`}
                  </p>
                </div>
              ) : (
                turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="py-4 border-b border-slate-800/70 last:border-b-0 space-y-3"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                      <span>Live Speech Turn</span>
                      <span className="font-mono tabular-nums">{turn.timestamp}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-[11px] font-medium text-[#94A3B8] mb-1">
                          Original Spoken Input
                        </p>
                        <p className="text-sm text-slate-200 leading-relaxed">
                          {turn.originalText || 'Listening...'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#10B981] mb-1">
                          Translated ({turn.targetLanguageLabel})
                        </p>
                        <p className="text-sm font-medium text-white leading-relaxed">
                          {turn.translatedText || 'Translating audio...'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
