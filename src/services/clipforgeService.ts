import {
  CLIPFORGE_STORAGE_KEY,
  INITIAL_CLIPFORGE_STATE,
} from '../data/clipforgeDefaults';
import type {
  ClipForgeClip,
  ClipForgeProject,
  ClipForgeWorkspaceState,
} from '../types/clipforge';

export function loadClipForgeState(): ClipForgeWorkspaceState {
  try {
    const raw = localStorage.getItem(CLIPFORGE_STORAGE_KEY);
    if (!raw) return INITIAL_CLIPFORGE_STATE;
    const parsed = JSON.parse(raw) as Partial<ClipForgeWorkspaceState>;

    const activePlanId =
      parsed.activePlanId === 'free' ||
      parsed.activePlanId === 'pro' ||
      parsed.activePlanId === 'agency'
        ? parsed.activePlanId
        : INITIAL_CLIPFORGE_STATE.activePlanId;

    const billingCycle = parsed.billingCycle === 'yearly' ? 'yearly' : 'monthly';

    const projects =
      Array.isArray(parsed.projects) && parsed.projects.length > 0
        ? parsed.projects
        : INITIAL_CLIPFORGE_STATE.projects;

    return {
      activePlanId,
      billingCycle,
      minutesUsed:
        typeof parsed.minutesUsed === 'number' && parsed.minutesUsed >= 0
          ? parsed.minutesUsed
          : INITIAL_CLIPFORGE_STATE.minutesUsed,
      projects,
      brandKit: {
        ...INITIAL_CLIPFORGE_STATE.brandKit,
        ...(parsed.brandKit ?? {}),
      },
    };
  } catch {
    return INITIAL_CLIPFORGE_STATE;
  }
}

export function saveClipForgeState(state: ClipForgeWorkspaceState): void {
  try {
    localStorage.setItem(CLIPFORGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function isValidHttpVideoUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function repurposeVideoWithGemini(params: {
  videoUrl?: string;
  transcript?: string;
  projectTitle?: string;
  clipCount: number;
  tone: string;
}): Promise<Omit<ClipForgeProject, 'id' | 'sourceLabel' | 'createdAt' | 'durationMinutes'> & {
  estimatedMinutes: number;
}> {
  const response = await fetch('/api/clipforge/repurpose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await response.json()) as {
    error?: string;
    projectTitle?: string;
    estimatedMinutes?: number;
    summary?: string;
    clips?: ClipForgeClip[];
    xThread?: string[];
    linkedInPost?: string;
    blogPost?: ClipForgeProject['blogPost'];
  };

  if (!response.ok) {
    throw new Error(payload.error || 'Failed to repurpose video with Gemini AI.');
  }

  return {
    title: payload.projectTitle || 'Repurposed Video Project',
    sourceUrl: params.videoUrl?.trim() || undefined,
    estimatedMinutes: payload.estimatedMinutes ?? 8,
    summary: payload.summary || '',
    clips: Array.isArray(payload.clips) ? payload.clips : [],
    xThread: Array.isArray(payload.xThread) ? payload.xThread : [],
    linkedInPost: payload.linkedInPost || '',
    blogPost: payload.blogPost ?? {
      title: 'Video Breakdown',
      metaDescription: '',
      keyTakeaways: [],
      sections: [],
    },
  };
}

export function downloadClipExportManifest(params: {
  projectTitle: string;
  clip: ClipForgeClip;
  resolution: string;
  watermarkApplied: boolean;
  subtitleStyle: string;
}): void {
  const safeSlug = params.clip.hookTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const exportLines = [
    `ClipForge AI — Export Manifest`,
    `Project: ${params.projectTitle}`,
    `Clip Hook: ${params.clip.hookTitle}`,
    `Timestamps: ${params.clip.startTime} - ${params.clip.endTime}`,
    `Virality Score: ${params.clip.viralityScore}/100`,
    `Resolution: ${params.resolution}`,
    `Watermark: ${params.watermarkApplied ? 'ClipForge AI Watermark (Free Tier)' : 'Clean (No Watermark)'}`,
    `Subtitle Preset: ${params.subtitleStyle}`,
    ``,
    `--- Dynamic Captions ---`,
    ...params.clip.captions.map((line, i) => `${i + 1}. ${line}`),
    ``,
    `--- Social Caption ---`,
    params.clip.socialCaption,
  ].join('\n');

  const blob = new Blob([exportLines], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeSlug || 'clipforge-clip'}-${params.resolution}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
