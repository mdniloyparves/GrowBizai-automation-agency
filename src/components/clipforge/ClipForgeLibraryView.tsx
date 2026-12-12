import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Film,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  ClipForgeBrandKit,
  ClipForgePlan,
  ClipForgeProject,
} from '../../types/clipforge';
import { ClipForgePreviewer } from './ClipForgePreviewer';

interface ClipForgeLibraryViewProps {
  projects: ClipForgeProject[];
  activePlan: ClipForgePlan;
  brandKit: ClipForgeBrandKit;
  onDeleteProject: (projectId: string) => void;
  onOpenRepurposerForProject: (projectId: string) => void;
  onCreateNewProject: () => void;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
}

export function ClipForgeLibraryView({
  projects,
  activePlan,
  brandKit,
  onDeleteProject,
  onOpenRepurposerForProject,
  onCreateNewProject,
  onTriggerPaywall,
}: ClipForgeLibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    projects[0]?.id ?? '',
  );
  const [selectedClipId, setSelectedClipId] = useState<string>(
    projects[0]?.clips[0]?.id ?? '',
  );
  const [copiedClipId, setCopiedClipId] = useState<string | null>(null);

  const filteredProjects = projects.filter((proj) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      proj.title.toLowerCase().includes(q) ||
      proj.clips.some((c) => c.hookTitle.toLowerCase().includes(q))
    );
  });

  const activeProject =
    filteredProjects.find((p) => p.id === selectedProjectId) ??
    filteredProjects[0] ??
    null;

  const activeClip =
    activeProject?.clips.find((c) => c.id === selectedClipId) ??
    activeProject?.clips[0] ??
    null;

  const handleCopyCaption = async (clipId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedClipId(clipId);
      window.setTimeout(() => setCopiedClipId(null), 1500);
    } catch {
      // ignore clipboard denial
    }
  };

  if (projects.length === 0) {
    return (
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-12 text-center space-y-4">
        <Film className="w-10 h-10 text-[#06B6D4] mx-auto" />
        <h3 className="font-display text-lg font-semibold text-white">
          No Repurposed Video Projects Yet
        </h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Paste a YouTube link or load a sample podcast transcript to extract viral short clips and
          social posts.
        </p>
        <button
          type="button"
          onClick={onCreateNewProject}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors"
        >
          <span>Create First Project</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search + Project Selector Strip */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#06B6D4]">My Clips Library</p>
            <h2 className="font-display text-xl font-bold text-white">
              Completed Video Projects &amp; Extracted Shorts
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects or clip hooks..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0F19] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProjects.map((proj) => {
            const isSelected = activeProject?.id === proj.id;
            return (
              <div
                key={proj.id}
                onClick={() => {
                  setSelectedProjectId(proj.id);
                  setSelectedClipId(proj.clips[0]?.id ?? '');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedProjectId(proj.id);
                    setSelectedClipId(proj.clips[0]?.id ?? '');
                  }
                }}
                className={`p-4 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#7C3AED]/15 border-[#7C3AED]'
                    : 'bg-[#0B0F19]/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{proj.sourceLabel}</span>
                    <span className="font-mono tabular-nums text-[#06B6D4]">
                      {proj.clips.length} clips
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-white line-clamp-2">
                    {proj.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenRepurposerForProject(proj.id);
                    }}
                    className="text-[#06B6D4] hover:text-[#67E8F9] font-medium"
                  >
                    Open X &amp; Blog Posts
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProject(proj.id);
                    }}
                    className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                    aria-label={`Delete ${proj.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Project Clips + 9:16 Simulator */}
      {activeProject && activeClip && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {activeProject.clips.map((clip) => {
              const selected = clip.id === activeClip.id;
              return (
                <article
                  key={clip.id}
                  onClick={() => setSelectedClipId(clip.id)}
                  className={`p-5 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                    selected
                      ? 'bg-[#111827] border-[#7C3AED]'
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

                  <h3 className="font-display text-base font-semibold text-white">
                    {clip.hookTitle}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{clip.viralReason}</p>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-400 truncate">{clip.socialCaption}</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyCaption(clip.id, clip.socialCaption);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white shrink-0 whitespace-nowrap"
                    >
                      {copiedClipId === clip.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Caption</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <ClipForgePreviewer
              projectTitle={activeProject.title}
              clip={activeClip}
              activePlan={activePlan}
              brandKit={brandKit}
              onTriggerPaywall={onTriggerPaywall}
            />
          </div>
        </div>
      )}
    </div>
  );
}
