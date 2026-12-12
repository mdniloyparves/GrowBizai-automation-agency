import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { CLIPFORGE_HERO_STUDIO_IMAGE } from '../../data/clipforgeDefaults';
import { downloadClipExportManifest } from '../../services/clipforgeService';
import type {
  ClipForgeBrandKit,
  ClipForgeClip,
  ClipForgePlan,
  ExportResolution,
  SubtitleStyleId,
} from '../../types/clipforge';

interface ClipForgePreviewerProps {
  projectTitle: string;
  clip: ClipForgeClip;
  activePlan: ClipForgePlan;
  brandKit: ClipForgeBrandKit;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
  compact?: boolean;
}

const SUBTITLE_STYLES: Array<{ id: SubtitleStyleId; label: string }> = [
  { id: 'hormozi', label: 'Hormozi Bold' },
  { id: 'neon-cyan', label: 'Cyan Pop' },
  { id: 'minimal', label: 'Minimal' },
];

export function ClipForgePreviewer({
  projectTitle,
  clip,
  activePlan,
  brandKit,
  onTriggerPaywall,
  compact = false,
}: ClipForgePreviewerProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [captionIndex, setCaptionIndex] = useState(0);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyleId>(
    brandKit.defaultSubtitleStyle,
  );
  const [resolution, setResolution] = useState<ExportResolution>(
    activePlan.id === 'agency' ? '4k' : activePlan.id === 'pro' ? '1080p' : '720p',
  );
  const [exportState, setExportState] = useState<'idle' | 'rendering' | 'done'>('idle');
  const [imageError, setImageError] = useState(false);

  const captions = clip.captions.length > 0 ? clip.captions : [clip.hookTitle];

  useEffect(() => {
    setCaptionIndex(0);
    setExportState('idle');
  }, [clip.id]);

  useEffect(() => {
    setSubtitleStyle(brandKit.defaultSubtitleStyle);
  }, [brandKit.defaultSubtitleStyle]);

  useEffect(() => {
    if (!isPlaying || captions.length <= 1) return;
    const timer = window.setInterval(() => {
      setCaptionIndex((prev) => (prev + 1) % captions.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isPlaying, captions.length]);

  const currentCaption = captions[captionIndex % captions.length] ?? clip.hookTitle;
  const progressPct = Math.round(((captionIndex + 1) / captions.length) * 100);
  const showWatermark = !activePlan.watermarkFree || resolution === '720p';

  const handleResolutionSelect = (target: ExportResolution) => {
    if (target === '1080p' && activePlan.id === 'free') {
      onTriggerPaywall('1080p HD Export Without Watermark', 'pro');
      return;
    }
    if (target === '4k' && activePlan.id !== 'agency') {
      onTriggerPaywall('4K Studio Export & Custom Brand Kits', 'agency');
      return;
    }
    setResolution(target);
  };

  const handleExportClick = () => {
    if (resolution === '1080p' && activePlan.id === 'free') {
      onTriggerPaywall('1080p HD Export Without Watermark', 'pro');
      return;
    }
    if (resolution === '4k' && activePlan.id !== 'agency') {
      onTriggerPaywall('4K Studio Export', 'agency');
      return;
    }

    setExportState('rendering');
    window.setTimeout(() => {
      downloadClipExportManifest({
        projectTitle,
        clip,
        resolution,
        watermarkApplied: showWatermark,
        subtitleStyle,
      });
      setExportState('done');
    }, 650);
  };

  const renderSubtitleOverlay = () => {
    if (subtitleStyle === 'hormozi') {
      const words = currentCaption.split(' ');
      const highlightIdx = Math.max(0, words.length - 2);
      return (
        <p className="font-display text-center text-base sm:text-lg font-extrabold uppercase tracking-tight leading-snug drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
          {words.map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              style={{ color: idx >= highlightIdx ? brandKit.highlightColor || '#FACC15' : '#FFFFFF' }}
              className="mr-1.5 inline-block"
            >
              {word}
            </span>
          ))}
        </p>
      );
    }

    if (subtitleStyle === 'neon-cyan') {
      return (
        <div className="inline-block px-3 py-1.5 rounded-lg bg-[#0B0F19]/85 border border-[#06B6D4]/60 shadow-[0_0_20px_rgba(6,182,212,0.35)]">
          <p className="font-display text-center text-sm sm:text-base font-bold text-[#67E8F9] leading-snug">
            {currentCaption}
          </p>
        </div>
      );
    }

    return (
      <div className="inline-block px-3 py-1 rounded bg-black/75">
        <p className="text-center text-xs sm:text-sm font-medium text-white leading-snug">
          {currentCaption}
        </p>
      </div>
    );
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#06B6D4]">9:16 Vertical Previewer</p>
          <h3 className="font-display text-sm font-semibold text-white truncate max-w-[260px]">
            {clip.hookTitle}
          </h3>
        </div>
        <span className="font-mono tabular-nums text-xs font-semibold text-slate-300">
          {clip.startTime} – {clip.endTime}
        </span>
      </div>

      {/* Mobile 9:16 Frame */}
      <div className="mx-auto w-full max-w-[268px]">
        <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#0B0F19] border-2 border-slate-700/90 shadow-2xl">
          {!imageError ? (
            <img
              src={CLIPFORGE_HERO_STUDIO_IMAGE}
              alt={clip.hookTitle}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className={`w-full h-full object-cover transition-transform duration-700 ${
                isPlaying ? 'scale-105' : 'scale-100'
              }`}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1E1B4B] via-[#0B0F19] to-[#083344] flex items-center justify-center p-6 text-center">
              <Sparkles className="w-10 h-10 text-[#7C3AED]" />
            </div>
          )}

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F19]/95 via-[#0B0F19]/30 to-[#0B0F19]/70" />

          {/* Top overlay: Timestamp & optional Free watermark */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono tabular-nums px-2 py-0.5 rounded bg-black/60 text-slate-200 border border-white/10">
              {clip.viralityScore}/100 Score
            </span>
            {showWatermark ? (
              <button
                type="button"
                onClick={() => onTriggerPaywall('Remove ClipForge Watermark (1080p HD)', 'pro')}
                className="px-2 py-0.5 rounded bg-black/65 text-slate-300 hover:text-white border border-white/15 text-[10px] font-medium whitespace-nowrap"
                title="Upgrade to Pro to remove watermark"
              >
                ClipForge AI · Watermark
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded bg-[#06B6D4]/20 text-[#67E8F9] border border-[#06B6D4]/40 text-[10px] font-medium">
                {brandKit.brandName || 'Clean HD'}
              </span>
            )}
          </div>

          {/* Center Dynamic Animated Captions */}
          <div className="absolute inset-x-4 bottom-20 flex flex-col items-center justify-end min-h-[76px]">
            {renderSubtitleOverlay()}
          </div>

          {/* Bottom Timeline & Controls */}
          <div className="absolute bottom-3 inset-x-3 space-y-2">
            <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-200">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                  aria-label={isPlaying ? 'Pause clip preview' : 'Play clip preview'}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCaptionIndex(0);
                    setIsPlaying(true);
                  }}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  aria-label="Restart clip preview"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-300">
                <Volume2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                {captionIndex + 1}/{captions.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtitle style selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-400">Subtitle Style</span>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg">
          {SUBTITLE_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => setSubtitleStyle(style.id)}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                subtitleStyle === style.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {style.label}
            </button>
          ))}
        </div>
      </div>

      {!compact && (
        <>
          {/* Resolution selector with Plan Paywall Check */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-400">Export Quality</span>
              {activePlan.id === 'free' && (
                <button
                  type="button"
                  onClick={() => onTriggerPaywall('1080p HD Export Without Watermark', 'pro')}
                  className="text-[#06B6D4] hover:text-[#67E8F9] font-medium"
                >
                  Remove watermark
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F19] border border-slate-800 rounded-lg">
              {(['720p', '1080p', '4k'] as ExportResolution[]).map((resOpt) => {
                const locked =
                  (resOpt === '1080p' && activePlan.id === 'free') ||
                  (resOpt === '4k' && activePlan.id !== 'agency');
                return (
                  <button
                    key={resOpt}
                    type="button"
                    onClick={() => handleResolutionSelect(resOpt)}
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      resolution === resOpt
                        ? 'bg-[#06B6D4]/20 text-[#67E8F9] border border-[#06B6D4]/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {locked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span>{resOpt === '4k' ? '4K Studio' : resOpt === '1080p' ? '1080p HD' : '720p'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportClick}
            disabled={exportState === 'rendering'}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110 transition-all disabled:opacity-60 whitespace-nowrap"
          >
            {exportState === 'rendering' ? (
              <span>Rendering {resolution.toUpperCase()} MP4...</span>
            ) : exportState === 'done' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Exported {resolution.toUpperCase()} Bundle</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Export MP4 ({resolution.toUpperCase()})</span>
              </>
            )}
          </button>
        </>
      )}
    </div>
  );
}
