import { useState } from 'react';
import { Check, Lock, Palette, Save } from 'lucide-react';
import type {
  ClipForgeBrandKit,
  ClipForgePlan,
  SubtitleStyleId,
} from '../../types/clipforge';

interface ClipForgeBrandKitViewProps {
  brandKit: ClipForgeBrandKit;
  activePlan: ClipForgePlan;
  onSaveBrandKit: (next: ClipForgeBrandKit) => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
}

const HIGHLIGHT_SWATCHES = ['#FACC15', '#06B6D4', '#A855F7', '#34D399', '#F43F5E'];

export function ClipForgeBrandKitView({
  brandKit,
  activePlan,
  onSaveBrandKit,
  onTriggerPaywall,
}: ClipForgeBrandKitViewProps) {
  const [draft, setDraft] = useState<ClipForgeBrandKit>(brandKit);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan.allowsCustomBrandKit) {
      onTriggerPaywall('Custom Subtitle Templates & Brand Kit', 'pro');
      return;
    }
    onSaveBrandKit(draft);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#06B6D4]">Brand &amp; Subtitle Studio</p>
            <h2 className="font-display text-xl font-bold text-white">
              Custom Brand Kit &amp; Caption Presets
            </h2>
          </div>
          {!activePlan.allowsCustomBrandKit && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
              <Lock className="w-3.5 h-3.5" />
              Pro / Agency
            </span>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Creator / Channel Label</span>
          <input
            type="text"
            value={draft.brandName}
            onChange={(e) => setDraft((prev) => ({ ...prev, brandName: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Default Subtitle Template</span>
            <select
              value={draft.defaultSubtitleStyle}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultSubtitleStyle: e.target.value as SubtitleStyleId,
                }))
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="hormozi">Hormozi Bold (Yellow/White)</option>
              <option value="neon-cyan">Cyan Pop Box</option>
              <option value="minimal">Minimal Clean</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Display Font Family</span>
            <select
              value={draft.fontFamily}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fontFamily: e.target.value as ClipForgeBrandKit['fontFamily'],
                }))
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Outfit">Outfit</option>
              <option value="Bricolage Grotesque">Bricolage Grotesque</option>
            </select>
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-300 block">
            Keyword Highlight Accent Color
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            {HIGHLIGHT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, highlightColor: hex }))}
                className={`w-9 h-9 rounded-lg border-2 transition-transform ${
                  draft.highlightColor === hex
                    ? 'border-white scale-105'
                    : 'border-slate-700 opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select accent color ${hex}`}
              />
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Team Seats Included: <span className="font-mono text-white">{activePlan.teamSeats}</span>
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110 transition-all whitespace-nowrap"
          >
            {savedToast ? (
              <>
                <Check className="w-4 h-4" />
                <span>Brand Kit Saved</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Brand Kit</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Live Subtitle Style Preview Card */}
      <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#06B6D4]">
          <Palette className="w-4 h-4" />
          <span>Live Caption Render Preview</span>
        </div>

        <div className="rounded-xl bg-[#0B0F19] border border-slate-800 p-8 flex flex-col items-center justify-center min-h-[220px] space-y-4 text-center">
          <span className="text-[11px] font-medium text-slate-400">
            {draft.brandName || 'Your Channel'} · {draft.fontFamily}
          </span>
          <p className="font-display text-2xl font-extrabold uppercase tracking-tight leading-snug">
            <span className="text-white mr-2">Stop wasting</span>
            <span style={{ color: draft.highlightColor }}>10 hours</span>
            <span className="text-white ml-2">editing</span>
          </p>
          <p className="text-xs text-slate-400">
            Applied automatically across all exported 9:16 vertical shorts.
          </p>
        </div>
      </div>
    </div>
  );
}
