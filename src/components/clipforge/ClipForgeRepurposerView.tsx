import { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Linkedin,
  Lock,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { ClipForgePlan, ClipForgeProject } from '../../types/clipforge';

interface ClipForgeRepurposerViewProps {
  projects: ClipForgeProject[];
  selectedProjectId: string;
  onSelectProject: (projectId: string) => void;
  activePlan: ClipForgePlan;
  onTriggerPaywall: (featureLabel: string, requiredPlan?: 'pro' | 'agency') => void;
  onCreateNewProject: () => void;
}

type FormatTab = 'x-thread' | 'linkedin' | 'blog';

export function ClipForgeRepurposerView({
  projects,
  selectedProjectId,
  onSelectProject,
  activePlan,
  onTriggerPaywall,
  onCreateNewProject,
}: ClipForgeRepurposerViewProps) {
  const [formatTab, setFormatTab] = useState<FormatTab>('x-thread');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard denial
    }
  };

  if (!project) {
    return (
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-12 text-center space-y-4">
        <FileText className="w-10 h-10 text-[#06B6D4] mx-auto" />
        <h3 className="font-display text-lg font-semibold text-white">
          No Repurposed Content Yet
        </h3>
        <button
          type="button"
          onClick={onCreateNewProject}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#7C3AED] text-white"
        >
          Analyze Your First Video
        </button>
      </div>
    );
  }

  const handleTabClick = (nextTab: FormatTab) => {
    setFormatTab(nextTab);
    if ((nextTab === 'linkedin' || nextTab === 'blog') && !activePlan.allowsLinkedInAndBlog) {
      onTriggerPaywall(
        nextTab === 'linkedin'
          ? 'Auto-Generated LinkedIn Posts'
          : 'SEO Mini Blog Post Generator',
        'pro',
      );
    }
  };

  const blogMarkdown = [
    `# ${project.blogPost.title}`,
    ``,
    `> ${project.blogPost.metaDescription}`,
    ``,
    `## Key Takeaways`,
    ...project.blogPost.keyTakeaways.map((k) => `- ${k}`),
    ``,
    ...project.blogPost.sections.flatMap((s) => [`## ${s.heading}`, s.body, ``]),
  ].join('\n');

  return (
    <div className="space-y-6">
      {/* Header & Project Selector */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#06B6D4]">Content Repurposer</p>
          <h2 className="font-display text-xl font-bold text-white">
            X Threads, LinkedIn Posts &amp; SEO Blog Summaries
          </h2>
        </div>

        <label className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs text-slate-300">
          <span className="whitespace-nowrap">Source Project:</span>
          <select
            value={project.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#0B0F19] border border-slate-800 text-xs text-white focus:outline-none focus:border-[#7C3AED] max-w-sm"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Format Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#111827] border border-slate-800 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => handleTabClick('x-thread')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            formatTab === 'x-thread'
              ? 'bg-[#7C3AED] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>X (Twitter) Thread</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabClick('linkedin')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            formatTab === 'linkedin'
              ? 'bg-[#7C3AED] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {!activePlan.allowsLinkedInAndBlog ? (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Linkedin className="w-3.5 h-3.5" />
          )}
          <span>LinkedIn Post</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabClick('blog')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            formatTab === 'blog'
              ? 'bg-[#7C3AED] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {!activePlan.allowsLinkedInAndBlog ? (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <FileText className="w-3.5 h-3.5" />
          )}
          <span>Mini SEO Blog Post</span>
        </button>
      </div>

      {/* X (Twitter) Thread View */}
      {formatTab === 'x-thread' && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Ready-to-Post X Thread ({project.xThread.length} Posts)
              </h3>
              <p className="text-xs text-slate-400">
                Formatted for high bookmark and repost velocity.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('thread-all', project.xThread.join('\n\n---\n\n'))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B0F19] border border-slate-700 text-white hover:border-[#06B6D4] transition-colors whitespace-nowrap"
            >
              {copiedKey === 'thread-all' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Copied Full Thread</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Copy Full Thread</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-3">
            {project.xThread.map((tweet, idx) => (
              <div
                key={`tweet-${idx}`}
                className="p-4 rounded-xl bg-[#0B0F19] border border-slate-800 flex items-start justify-between gap-4"
              >
                <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                  {tweet}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopy(`tweet-${idx}`, tweet)}
                  className="p-2 rounded-lg bg-[#111827] border border-slate-800 text-slate-400 hover:text-white shrink-0"
                  aria-label={`Copy tweet ${idx + 1}`}
                >
                  {copiedKey === `tweet-${idx}` ? (
                    <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LinkedIn Post View (Gated on Free Plan) */}
      {formatTab === 'linkedin' && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                LinkedIn Authority Post
              </h3>
              <p className="text-xs text-slate-400">
                Long-form hook + scannable takeaways tailored for B2B feeds.
              </p>
            </div>
            {activePlan.allowsLinkedInAndBlog ? (
              <button
                type="button"
                onClick={() => void handleCopy('linkedin', project.linkedInPost)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B0F19] border border-slate-700 text-white hover:border-[#06B6D4] transition-colors whitespace-nowrap"
              >
                {copiedKey === 'linkedin' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Copied Post</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Copy LinkedIn Post</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTriggerPaywall('Auto-Generated LinkedIn Posts', 'pro')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade to Pro to Unlock</span>
              </button>
            )}
          </div>

          {activePlan.allowsLinkedInAndBlog ? (
            <div className="p-5 rounded-xl bg-[#0B0F19] border border-slate-800 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              {project.linkedInPost}
            </div>
          ) : (
            <div className="relative p-6 rounded-xl bg-[#0B0F19] border border-slate-800">
              <div className="blur-sm select-none pointer-events-none text-sm text-slate-300 whitespace-pre-line">
                {project.linkedInPost}
              </div>
              <div className="absolute inset-0 bg-[#0B0F19]/70 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Lock className="w-7 h-7 text-amber-400" />
                <p className="font-display text-base font-semibold text-white">
                  LinkedIn &amp; SEO Blog Repurposing is a Pro Feature
                </p>
                <p className="text-xs text-slate-300 max-w-md">
                  Upgrade to Pro Creator ($49/mo) to unlock unlimited LinkedIn posts, SEO blog
                  articles, and watermark-free 1080p HD exports.
                </p>
                <button
                  type="button"
                  onClick={() => onTriggerPaywall('Auto-Generated LinkedIn Posts', 'pro')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white"
                >
                  Upgrade to Pro to Unlock
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mini SEO Blog Post View (Gated on Free Plan) */}
      {formatTab === 'blog' && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Mini SEO Blog Article
              </h3>
              <p className="text-xs text-slate-400">
                Structured headings, meta description, and key takeaways.
              </p>
            </div>
            {activePlan.allowsLinkedInAndBlog ? (
              <button
                type="button"
                onClick={() => void handleCopy('blog-md', blogMarkdown)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B0F19] border border-slate-700 text-white hover:border-[#06B6D4] transition-colors whitespace-nowrap"
              >
                {copiedKey === 'blog-md' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Copied Markdown</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTriggerPaywall('SEO Mini Blog Post Generator', 'pro')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade to Pro to Unlock</span>
              </button>
            )}
          </div>

          {activePlan.allowsLinkedInAndBlog ? (
            <div className="p-6 rounded-xl bg-[#0B0F19] border border-slate-800 space-y-5">
              <div className="space-y-1.5">
                <h4 className="font-display text-xl font-bold text-white">
                  {project.blogPost.title}
                </h4>
                <p className="text-xs text-[#06B6D4]">
                  Meta Description: {project.blogPost.metaDescription}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#111827] border border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-white">Key Takeaways</p>
                <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                  {project.blogPost.keyTakeaways.map((item, idx) => (
                    <li key={`kt-${idx}`}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                {project.blogPost.sections.map((sec, idx) => (
                  <div key={`sec-${idx}`} className="space-y-1">
                    <h5 className="font-display text-sm font-semibold text-white">
                      {sec.heading}
                    </h5>
                    <p className="text-sm text-slate-300 leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="relative p-6 rounded-xl bg-[#0B0F19] border border-slate-800">
              <div className="blur-sm select-none pointer-events-none space-y-3">
                <h4 className="font-display text-lg font-bold text-white">
                  {project.blogPost.title}
                </h4>
                <p className="text-sm text-slate-300">{project.blogPost.metaDescription}</p>
                {project.blogPost.sections.map((sec, idx) => (
                  <p key={`blur-${idx}`} className="text-xs text-slate-400">
                    {sec.heading}: {sec.body}
                  </p>
                ))}
              </div>
              <div className="absolute inset-0 bg-[#0B0F19]/75 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Lock className="w-7 h-7 text-amber-400" />
                <p className="font-display text-base font-semibold text-white">
                  Unlock Full SEO Blog Articles on Pro Creator
                </p>
                <p className="text-xs text-slate-300 max-w-md">
                  Turn every podcast and YouTube video into an indexed SEO blog post with key
                  takeaways and clean Markdown export.
                </p>
                <button
                  type="button"
                  onClick={() => onTriggerPaywall('SEO Mini Blog Post Generator', 'pro')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white"
                >
                  Upgrade to Pro to Unlock
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
