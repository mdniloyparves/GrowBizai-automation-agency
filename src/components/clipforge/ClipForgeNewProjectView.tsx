import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileUp,
  Link2,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { SAMPLE_TRANSCRIPT_PRESETS } from '../../data/clipforgeDefaults';
import {
  isValidHttpVideoUrl,
  repurposeVideoWithGemini,
} from '../../services/clipforgeService';
import type {
  ClipForgeBrandKit,
  ClipForgePlan,
  ClipForgeProject,
} from '../../types/clipforge';
import { ClipForgePreviewer } from './ClipForgePreviewer';

interface ClipForgeNewProjectViewProps {
  activePlan: ClipForgePlan;
  minutesUsed: number;
  brandKit: ClipForgeBrandKit;
  preloadSampleTrigger: number;
  onProjectCreated: (project: ClipForgeProject) => void;
  onOpenRepurposerForProject: (projectId: string) => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
}

export function ClipForgeNewProjectView({
  activePlan,
  minutesUsed,
  brandKit,
  preloadSampleTrigger,
  onProjectCreated,
  onOpenRepurposerForProject,
  onTriggerPaywall,
}: ClipForgeNewProjectViewProps) {
  const [videoUrl, setVideoUrl] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [transcript, setTranscript] = useState('');
  const [clipCount, setClipCount] = useState(4);
  const [tone, setTone] = useState('High-Retention Creator');
  const [uploadedFileName, setUploadedFileName] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [generatedProject, setGeneratedProject] = useState<ClipForgeProject | null>(null);
  const [selectedClipIdx, setSelectedClipIdx] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const remainingMinutes = Math.max(0, activePlan.monthlyMinutes - minutesUsed);

  const loadSamplePreset = (presetIndex = 0) => {
    const preset = SAMPLE_TRANSCRIPT_PRESETS[presetIndex] ?? SAMPLE_TRANSCRIPT_PRESETS[0];
    setVideoUrl(preset.sourceUrl);
    setProjectTitle(preset.label);
    setTranscript(preset.transcript);
    setUploadedFileName('');
    setErrorMsg('');
  };

  useEffect(() => {
    if (preloadSampleTrigger > 0) {
      loadSamplePreset(0);
    }
  }, [preloadSampleTrigger]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const lower = file.name.toLowerCase();
    setUploadedFileName(file.name);

    if (lower.endsWith('.txt') || lower.endsWith('.srt') || lower.endsWith('.vtt') || lower.endsWith('.md')) {
      const content = await file.text();
      setTranscript(content.slice(0, 28000));
      if (!projectTitle) {
        setProjectTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } else {
      if (!projectTitle) {
        setProjectTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      if (!transcript.trim()) {
        setTranscript(
          `Uploaded media asset "${file.name}" (${Math.max(1, Math.round(file.size / (1024 * 1024)))} MB). Analyze creator talking points, high-retention visual hooks, and multi-platform summary angles for this recording.`,
        );
      }
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (remainingMinutes <= 0) {
      onTriggerPaywall('Additional Monthly Processing Minutes', 'pro');
      return;
    }

    const cleanUrl = videoUrl.trim();
    const cleanTranscript = transcript.trim();

    if (cleanUrl && !isValidHttpVideoUrl(cleanUrl)) {
      setErrorMsg('Please enter a valid http:// or https:// video URL.');
      return;
    }

    if (!cleanUrl && !cleanTranscript) {
      setErrorMsg('Paste a YouTube/video URL, upload a transcript, or click "Try Sample Podcast Transcript".');
      return;
    }

    const effectiveClipCount =
      activePlan.maxClipsPerVideo !== null
        ? Math.min(clipCount, activePlan.maxClipsPerVideo)
        : clipCount;

    setLoading(true);
    try {
      const result = await repurposeVideoWithGemini({
        videoUrl: cleanUrl || undefined,
        transcript: cleanTranscript || undefined,
        projectTitle: projectTitle.trim() || undefined,
        clipCount: effectiveClipCount,
        tone,
      });

      const billableMinutes = Math.min(
        remainingMinutes,
        Math.max(3, result.estimatedMinutes),
      );

      const newProject: ClipForgeProject = {
        id: `proj-${Date.now()}`,
        title: result.title,
        sourceLabel: uploadedFileName
          ? `Uploaded File · ${billableMinutes}m`
          : cleanUrl
            ? `Video URL · ${billableMinutes}m`
            : `Transcript · ${billableMinutes}m`,
        sourceUrl: cleanUrl || undefined,
        durationMinutes: billableMinutes,
        createdAt: new Date().toISOString(),
        summary: result.summary,
        clips: result.clips,
        xThread: result.xThread,
        linkedInPost: result.linkedInPost,
        blogPost: result.blogPost,
      };

      onProjectCreated(newProject);
      setGeneratedProject(newProject);
      setSelectedClipIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze video content.');
    } finally {
      setLoading(false);
    }
  };

  const activeClip = generatedProject?.clips[selectedClipIdx] ?? generatedProject?.clips[0];

  return (
    <div className="space-y-8">
      {/* Input Zone */}
      <form
        onSubmit={handleGenerate}
        className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#06B6D4]">AI Video-to-Shorts Engine</p>
            <h2 className="font-display text-xl font-bold text-white">
              Analyze a Long-Form Video or Transcript
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_TRANSCRIPT_PRESETS.map((preset, idx) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadSamplePreset(idx)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0B0F19] border border-slate-700 text-[#67E8F9] hover:border-[#06B6D4] transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{idx === 0 ? 'Try Sample Podcast Transcript' : 'Sample Outbound Clip'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#06B6D4]" />
              YouTube or Video URL
            </span>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#7C3AED]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              Project Title (Optional)
            </span>
            <input
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g., Founder Podcast Ep. 42 — Organic Growth"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#7C3AED]"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Video Transcript or Timestamped Notes
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.srt,.vtt,.md,.mp4,.mov,.webm"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white hover:border-[#7C3AED] transition-colors whitespace-nowrap"
              >
                <FileUp className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>{uploadedFileName ? uploadedFileName : 'Upload .TXT / .SRT / Video'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={6}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Paste your podcast or YouTube transcript with timestamps here, or click 'Try Sample Podcast Transcript' above..."
            className="w-full px-3.5 py-3 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#7C3AED] leading-relaxed"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Viral Clips to Extract</span>
            <select
              value={clipCount}
              onChange={(e) => setClipCount(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value={3}>3 Viral Short Clips</option>
              <option value={4}>4 Viral Short Clips</option>
              <option value={5}>5 Viral Short Clips</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Repurposing Style</span>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0F19] border border-slate-800 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="High-Retention Creator">High-Retention Creator</option>
              <option value="B2B Founder & SaaS Authority">B2B Founder &amp; SaaS Authority</option>
              <option value="Punchy Contrarian Hook">Punchy Contrarian Hook</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110 transition-all disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing with Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Viral Clips &amp; Posts</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-800/70 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* Generated Output + 9:16 Simulator */}
      {generatedProject && activeClip && (
        <section className="space-y-6">
          <div className="bg-[#111827] border border-[#06B6D4]/40 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#06B6D4] font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>AI Repurposing Complete · Saved to My Clips Library</span>
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {generatedProject.title}
              </h3>
              <p className="text-xs text-slate-300 max-w-3xl">{generatedProject.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenRepurposerForProject(generatedProject.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>View X Thread, LinkedIn &amp; Blog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              {generatedProject.clips.map((clip, idx) => {
                const selected = idx === selectedClipIdx;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => setSelectedClipIdx(idx)}
                    className={`w-full text-left p-5 rounded-xl border transition-colors space-y-2.5 ${
                      selected
                        ? 'bg-[#111827] border-[#7C3AED] shadow-lg shadow-[#7C3AED]/10'
                        : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-400">
                        <Clock className="w-3.5 h-3.5 text-[#06B6D4]" />
                        {clip.startTime} – {clip.endTime}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-[#06B6D4]">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Virality Score: {clip.viralityScore}/100
                      </span>
                    </div>

                    <h4 className="font-display text-base font-semibold text-white">
                      {clip.hookTitle}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{clip.viralReason}</p>
                    <p className="text-xs text-slate-400 pt-1 border-t border-slate-800/80">
                      Caption preview: {clip.socialCaption}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-5">
              <ClipForgePreviewer
                projectTitle={generatedProject.title}
                clip={activeClip}
                activePlan={activePlan}
                brandKit={brandKit}
                onTriggerPaywall={onTriggerPaywall}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
