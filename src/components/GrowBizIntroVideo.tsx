import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  INTRO_VIDEO_CHAPTERS,
  INTRO_VIDEO_DURATION,
  INTRO_VIDEO_HEIGHT,
  INTRO_VIDEO_WIDTH,
  renderIntroVideoFrame,
} from '../utils/introVideoRenderer';

interface GrowBizIntroVideoProps {
  onExploreProducts?: () => void;
  onBookConsultation?: () => void;
  showTheaterLink?: boolean;
  showChapterBar?: boolean;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.min(INTRO_VIDEO_DURATION, sec));
  const whole = Math.floor(clamped);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playTransitionCue(audioCtx: AudioContext, sceneIdx: number) {
  const now = audioCtx.currentTime;
  const chords: number[][] = [
    [220, 277.18, 329.63], // A major warm intro
    [246.94, 293.66, 369.99], // B minor uplift
    [261.63, 329.63, 392.0], // C major clarity
    [293.66, 369.99, 440.0], // D major momentum
    [329.63, 440.0, 523.25], // Resolve bright
  ];
  const notes = chords[sceneIdx % chords.length];
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.04);
    gain.gain.setValueAtTime(0.0001, now + i * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.032 / (i + 1), now + i * 0.04 + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.85);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + i * 0.04);
    osc.stop(now + i * 0.04 + 0.9);
  });
}

function getChapterIndexAtTime(sec: number): number {
  const idx = INTRO_VIDEO_CHAPTERS.findIndex(
    (ch, i) =>
      sec >= ch.startSec &&
      (sec < ch.endSec || i === INTRO_VIDEO_CHAPTERS.length - 1),
  );
  return Math.max(0, idx);
}

function selectPreferredVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;
  return (
    pool.find((v) => /natural|neural|google us english|samantha|aria|guy/i.test(v.name)) ||
    pool.find((v) => v.lang.toLowerCase() === 'en-us') ||
    pool[0] ||
    null
  );
}

export function GrowBizIntroVideo({
  onExploreProducts,
  onBookConsultation,
  showTheaterLink = false,
  showChapterBar = true,
}: GrowBizIntroVideoProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastCueSceneRef = useRef<number>(-1);

  // Voiceover refs (optional /audio/demo-voiceover.mp3 + browser speechSynthesis fallback)
  const mp3AudioRef = useRef<HTMLAudioElement | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const spokenChapterRef = useRef<number>(-1);
  const speechPausedChapterRef = useRef<number | null>(null);
  const userMutedRef = useRef<boolean>(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);
  const [currentTime, setCurrentTime] = useState(prefersReducedMotion ? 1.8 : 0);
  const [soundOn, setSoundOn] = useState(false);
  const [mp3Available, setMp3Available] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgressSec, setExportProgressSec] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;
  const mp3AvailableRef = useRef(mp3Available);
  mp3AvailableRef.current = mp3Available;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const exportCancelledRef = useRef(false);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        audioCtxRef.current = new Ctx();
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
  }, []);

  const stopSpeech = useCallback((resetChapterTracking = true) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    speechPausedChapterRef.current = null;
    if (resetChapterTracking) {
      spokenChapterRef.current = -1;
    }
  }, []);

  const speakChapter = useCallback((chapterIdx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const chapter = INTRO_VIDEO_CHAPTERS[chapterIdx];
    if (!chapter?.narration) return;

    const synth = window.speechSynthesis;
    synth.cancel();
    spokenChapterRef.current = chapterIdx;
    speechPausedChapterRef.current = null;

    const utterance = new SpeechSynthesisUtterance(chapter.narration);
    utterance.lang = 'en-US';
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const availableVoices = voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
    const preferredVoice = selectPreferredVoice(availableVoices);
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
      }
    };
    utterance.onerror = (ev) => {
      if (ev.error !== 'interrupted' && ev.error !== 'canceled') {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
        }
      }
    };

    utteranceRef.current = utterance;
    synth.speak(utterance);
  }, []);

  // Load browser speechSynthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      const loaded = synth.getVoices();
      if (loaded.length > 0) {
        voicesRef.current = loaded;
      }
    };
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, []);

  // Probe optional /audio/demo-voiceover.mp3 cleanly (bypassing SPA text/html fallback)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    let cancelled = false;
    let candidateAudio: HTMLAudioElement | null = null;
    const controller = new AbortController();

    const probeAndLoadMp3 = async () => {
      try {
        const res = await fetch('/audio/demo-voiceover.mp3', {
          method: 'HEAD',
          signal: controller.signal,
        });
        const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
        const isAudioResponse =
          res.ok &&
          contentType.length > 0 &&
          !contentType.includes('text/html') &&
          (contentType.startsWith('audio/') || contentType.includes('octet-stream'));

        if (!isAudioResponse || cancelled) return;

        const audio = new Audio('/audio/demo-voiceover.mp3');
        candidateAudio = audio;
        audio.preload = 'auto';
        audio.muted = !soundOnRef.current;

        const handleReady = () => {
          if (cancelled) return;
          mp3AudioRef.current = audio;
          setMp3Available(true);
          if (isPlayingRef.current && soundOnRef.current) {
            stopSpeech(true);
            audio.currentTime = timeRef.current;
            audio.muted = false;
            void audio.play().catch(() => {
              mp3AudioRef.current = null;
              setMp3Available(false);
            });
          }
        };

        const handleError = () => {
          if (cancelled) return;
          mp3AudioRef.current = null;
          setMp3Available(false);
        };

        audio.addEventListener('canplaythrough', handleReady, { once: true });
        audio.addEventListener('error', handleError, { once: true });
        audio.load();
      } catch {
        // Optional MP3 not present or aborted; built-in speechSynthesis fallback remains active
      }
    };

    void probeAndLoadMp3();

    return () => {
      cancelled = true;
      controller.abort();
      if (candidateAudio) {
        candidateAudio.pause();
        candidateAudio.src = '';
      }
      if (mp3AudioRef.current) {
        mp3AudioRef.current.pause();
        mp3AudioRef.current.src = '';
        mp3AudioRef.current = null;
      }
    };
  }, [stopSpeech]);

  // Draw frame whenever currentTime changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderIntroVideoFrame(ctx, currentTime);
  }, [currentTime]);

  const activeChapterIdx = getChapterIndexAtTime(currentTime);

  // Sync speechSynthesis chapter transitions during active playback when MP3 is not active
  useEffect(() => {
    if (!isPlaying || !soundOn || isExporting || mp3Available) return;
    if (currentTime >= INTRO_VIDEO_DURATION - 0.05) return;
    if (spokenChapterRef.current !== activeChapterIdx) {
      speakChapter(activeChapterIdx);
    }
  }, [activeChapterIdx, currentTime, isExporting, isPlaying, mp3Available, soundOn, speakChapter]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || isExporting) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const nextTime = timeRef.current + dt;
      if (nextTime >= INTRO_VIDEO_DURATION) {
        setCurrentTime(INTRO_VIDEO_DURATION);
        setIsPlaying(false);
        if (mp3AudioRef.current) {
          mp3AudioRef.current.pause();
        }
        stopSpeech(true);
        return;
      }

      // Keep optional MP3 track aligned with the 01:00 timer
      if (mp3AvailableRef.current && mp3AudioRef.current) {
        const audio = mp3AudioRef.current;
        if (Math.abs(audio.currentTime - nextTime) > 0.35) {
          audio.currentTime = nextTime;
        }
      }

      // Trigger subtle audio cue on scene changes if enabled (skipped when custom MP3 plays)
      if (soundOn && !mp3AvailableRef.current && audioCtxRef.current) {
        const sceneIdx = INTRO_VIDEO_CHAPTERS.findIndex(
          (ch) => nextTime >= ch.startSec && nextTime < ch.endSec,
        );
        if (sceneIdx >= 0 && sceneIdx !== lastCueSceneRef.current) {
          lastCueSceneRef.current = sceneIdx;
          playTransitionCue(audioCtxRef.current, sceneIdx);
        }
      }

      setCurrentTime(nextTime);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isExporting, soundOn, stopSpeech]);

  // Cleanup audio, speechSynthesis & exporter on unmount
  useEffect(() => {
    return () => {
      if (exportRafRef.current) cancelAnimationFrame(exportRafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopSpeech(true);
      if (mp3AudioRef.current) {
        mp3AudioRef.current.pause();
        mp3AudioRef.current.src = '';
        mp3AudioRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, [stopSpeech]);

  const startVoiceoverFromTime = useCallback(
    (targetSec: number, forceFreshChapterSpeech = false) => {
      const targetChapterIdx = getChapterIndexAtTime(targetSec);

      if (mp3AvailableRef.current && mp3AudioRef.current) {
        const audio = mp3AudioRef.current;
        audio.muted = false;
        audio.currentTime = targetSec;
        void audio.play().catch(() => {
          // Fallback to speechSynthesis if browser rejects MP3 playback
          mp3AudioRef.current = null;
          setMp3Available(false);
          speakChapter(targetChapterIdx);
        });
        return;
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;

      if (
        !forceFreshChapterSpeech &&
        speechPausedChapterRef.current === targetChapterIdx &&
        synth.paused
      ) {
        speechPausedChapterRef.current = null;
        synth.resume();
        if (!synth.speaking) {
          speakChapter(targetChapterIdx);
        }
        return;
      }

      if (forceFreshChapterSpeech || spokenChapterRef.current !== targetChapterIdx) {
        speakChapter(targetChapterIdx);
      }
    },
    [speakChapter],
  );

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      // Pause playback + audio/speech
      setIsPlaying(false);
      if (mp3AudioRef.current) {
        mp3AudioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const synth = window.speechSynthesis;
        if (synth.speaking && !synth.paused) {
          synth.pause();
          speechPausedChapterRef.current = getChapterIndexAtTime(timeRef.current);
        }
      }
      return;
    }

    // Play / Resume
    const restartedFromEnd = timeRef.current >= INTRO_VIDEO_DURATION - 0.05;
    const startSec = restartedFromEnd ? 0 : timeRef.current;

    if (restartedFromEnd) {
      setCurrentTime(0);
      timeRef.current = 0;
      lastCueSceneRef.current = -1;
      stopSpeech(true);
    }

    const shouldEnableSound = !userMutedRef.current;
    if (shouldEnableSound) {
      ensureAudioContext();
      soundOnRef.current = true;
      setSoundOn(true);
      startVoiceoverFromTime(startSec, restartedFromEnd);
    }

    setIsPlaying(true);
  }, [ensureAudioContext, startVoiceoverFromTime, stopSpeech]);

  const handleRestart = useCallback(() => {
    lastCueSceneRef.current = -1;
    stopSpeech(true);
    setCurrentTime(0);
    timeRef.current = 0;

    const shouldEnableSound = !userMutedRef.current;
    if (shouldEnableSound) {
      ensureAudioContext();
      soundOnRef.current = true;
      setSoundOn(true);
      startVoiceoverFromTime(0, true);
    } else if (mp3AudioRef.current) {
      mp3AudioRef.current.currentTime = 0;
      mp3AudioRef.current.muted = true;
      void mp3AudioRef.current.play().catch(() => undefined);
    }

    setIsPlaying(true);
  }, [ensureAudioContext, startVoiceoverFromTime, stopSpeech]);

  const handleSeek = useCallback(
    (sec: number, autoplayAfterSeek = false) => {
      const clampedSec = Math.max(0, Math.min(INTRO_VIDEO_DURATION, sec));
      const newChapterIdx = getChapterIndexAtTime(clampedSec);
      const chapterChanged = newChapterIdx !== spokenChapterRef.current;

      lastCueSceneRef.current = -1;
      setCurrentTime(clampedSec);
      timeRef.current = clampedSec;

      if (mp3AudioRef.current) {
        mp3AudioRef.current.currentTime = clampedSec;
      }

      if (chapterChanged) {
        stopSpeech(true);
      }

      if (autoplayAfterSeek) {
        const shouldEnableSound = !userMutedRef.current;
        if (shouldEnableSound) {
          ensureAudioContext();
          soundOnRef.current = true;
          setSoundOn(true);
          startVoiceoverFromTime(clampedSec, true);
        }
        setIsPlaying(true);
      }
    },
    [ensureAudioContext, startVoiceoverFromTime, stopSpeech],
  );

  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);

    if (next) {
      userMutedRef.current = false;
      ensureAudioContext();
      if (mp3AudioRef.current) {
        mp3AudioRef.current.muted = false;
        mp3AudioRef.current.currentTime = timeRef.current;
        if (isPlayingRef.current) {
          void mp3AudioRef.current.play().catch(() => {
            mp3AudioRef.current = null;
            setMp3Available(false);
            speakChapter(getChapterIndexAtTime(timeRef.current));
          });
        }
      } else if (isPlayingRef.current) {
        startVoiceoverFromTime(timeRef.current, true);
      }
    } else {
      userMutedRef.current = true;
      stopSpeech(true);
      if (mp3AudioRef.current) {
        mp3AudioRef.current.muted = true;
      }
      if (audioCtxRef.current?.state === 'running') {
        void audioCtxRef.current.suspend();
      }
    }
  }, [ensureAudioContext, speakChapter, startVoiceoverFromTime, stopSpeech]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  const handleCancelExport = () => {
    exportCancelledRef.current = true;
    if (exportRafRef.current) {
      cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsExporting(false);
    setExportProgressSec(0);
  };

  const handleExportWebm = () => {
    setExportError(null);
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportError('Video export requires a modern desktop browser supporting MediaRecorder.');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    if (!mimeType) {
      setExportError('WebM video recording is not supported in this browser.');
      return;
    }

    if (mp3AudioRef.current) {
      mp3AudioRef.current.pause();
    }
    stopSpeech(true);
    setIsPlaying(false);
    setIsExporting(true);
    setExportProgressSec(0);
    exportCancelledRef.current = false;

    const stream = canvas.captureStream(30);
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4_500_000,
    });
    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (!exportCancelledRef.current && chunks.length > 0) {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'growbizai-intro-60s.webm';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
      setIsExporting(false);
      setExportProgressSec(0);
    };

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportError('Canvas 2D context unavailable.');
      setIsExporting(false);
      return;
    }

    const startTime = performance.now();
    recorder.start(250);

    const renderExportTick = (now: number) => {
      if (exportCancelledRef.current) return;
      const elapsedSec = (now - startTime) / 1000;
      const clampedSec = Math.min(INTRO_VIDEO_DURATION, elapsedSec);

      renderIntroVideoFrame(ctx, clampedSec);
      setCurrentTime(clampedSec);
      setExportProgressSec(Math.floor(clampedSec));

      if (elapsedSec < INTRO_VIDEO_DURATION) {
        exportRafRef.current = requestAnimationFrame(renderExportTick);
      } else {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }
    };

    exportRafRef.current = requestAnimationFrame(renderExportTick);
  };

  const showEndCtaOverlay = !isExporting && currentTime >= INTRO_VIDEO_DURATION - 0.15;

  return (
    <div ref={containerRef} className="w-full space-y-3">
      <div className="relative glass-card-navy-gold rounded-xl overflow-hidden shadow-2xl">
        {/* 16:9 HD Motion Canvas */}
        <div
          className="relative aspect-video w-full bg-[#060B19] cursor-pointer select-none"
          onClick={togglePlay}
          role="button"
          tabIndex={0}
          aria-label={isPlaying ? 'Pause intro video' : 'Play intro video'}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              togglePlay();
            }
          }}
        >
          <canvas
            ref={canvasRef}
            width={INTRO_VIDEO_WIDTH}
            height={INTRO_VIDEO_HEIGHT}
            className="w-full h-full block"
          />

          {/* Interactive End-Frame CTA Buttons */}
          {showEndCtaOverlay && (
            <div
              className="absolute inset-x-0 bottom-8 sm:bottom-12 flex flex-wrap items-center justify-center gap-3 px-4"
              onClick={(e) => e.stopPropagation()}
            >
              {onExploreProducts ? (
                <button
                  type="button"
                  onClick={onExploreProducts}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                >
                  Explore SaaS Products
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                >
                  Explore SaaS Products
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              {onBookConsultation ? (
                <button
                  type="button"
                  onClick={onBookConsultation}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#060B19]/90 border border-[#FBBF24]/70 text-[#FBBF24] hover:bg-[#FBBF24]/15 rounded-lg transition-colors whitespace-nowrap"
                >
                  Book an AI Consultation
                </button>
              ) : (
                <Link
                  to="/#consultation"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#060B19]/90 border border-[#FBBF24]/70 text-[#FBBF24] hover:bg-[#FBBF24]/15 rounded-lg transition-colors whitespace-nowrap"
                >
                  Book an AI Consultation
                </Link>
              )}

              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>
            </div>
          )}

          {/* Export Live Overlay */}
          {isExporting && (
            <div
              className="absolute inset-x-0 bottom-5 flex items-center justify-center px-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#060B19]/95 border border-[#FBBF24]/50 rounded-lg px-4 py-2.5 flex items-center gap-4 shadow-xl">
                <span className="text-xs font-mono tabular-nums text-[#FBBF24]">
                  Rendering {INTRO_VIDEO_DURATION}s HD Video: {exportProgressSec}s / {INTRO_VIDEO_DURATION}s
                </span>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Clean Player Controls Bar */}
        <div className="px-4 py-3 bg-[#050A17]/95 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/25 disabled:opacity-40 transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={handleRestart}
              aria-label="Restart video"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-40 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? 'Mute voiceover & audio' : 'Enable voiceover & audio'}
              title={soundOn ? 'Mute voiceover & audio' : 'Enable voiceover & audio'}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
                soundOn
                  ? 'border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FBBF24]'
                  : 'border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
              }`}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <span className="ml-1 text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap">
              {formatTime(currentTime)} / {formatTime(INTRO_VIDEO_DURATION)}
            </span>
          </div>

          {/* Scrubber */}
          <div className="flex-1 min-w-[140px] px-1">
            <input
              type="range"
              aria-label="Video timeline"
              min={0}
              max={INTRO_VIDEO_DURATION}
              step={0.05}
              disabled={isExporting}
              value={currentTime}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="w-full accent-[#10B981] cursor-pointer h-1.5 bg-slate-800 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-2">
            {showTheaterLink && (
              <Link
                to="/intro-video"
                className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-[#FBBF24] border border-slate-800 hover:border-[#FBBF24]/40 rounded-lg transition-colors whitespace-nowrap"
              >
                Theater View
              </Link>
            )}

            <button
              type="button"
              disabled={isExporting}
              onClick={handleExportWebm}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-gold-glow disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? `${exportProgressSec}s / ${INTRO_VIDEO_DURATION}s` : 'Download Video'}
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              aria-label="Toggle fullscreen"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {exportError && (
        <p className="text-xs text-rose-300 bg-rose-950/30 border border-rose-900/60 rounded-lg px-3.5 py-2">
          {exportError}
        </p>
      )}

      {/* Scene Chapter Navigation */}
      {showChapterBar && (
        <div className="flex flex-wrap items-center gap-1.5">
          {INTRO_VIDEO_CHAPTERS.map((ch, idx) => {
            const isActive = idx === activeChapterIdx;
            return (
              <button
                key={ch.id}
                type="button"
                disabled={isExporting}
                onClick={() => {
                  handleSeek(ch.startSec + 0.25, true);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                    : 'bg-white/[0.02] border-slate-800/80 text-[#94A3B8] hover:text-white hover:border-slate-700'
                }`}
              >
                {ch.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
