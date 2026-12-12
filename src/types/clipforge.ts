export type ClipForgeTab =
  | 'landing'
  | 'new-project'
  | 'library'
  | 'repurposer'
  | 'brand-kit'
  | 'billing';

export type ClipForgePlanId = 'free' | 'pro' | 'agency';

export type ClipForgeBillingCycle = 'monthly' | 'yearly';

export type SubtitleStyleId = 'hormozi' | 'neon-cyan' | 'minimal';

export type ExportResolution = '720p' | '1080p' | '4k';

export interface ClipForgePlan {
  id: ClipForgePlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  yearlyPrice: number;
  monthlyMinutes: number;
  maxClipsPerVideo: number | null;
  maxExportResolution: ExportResolution;
  watermarkFree: boolean;
  allowsLinkedInAndBlog: boolean;
  allowsCustomBrandKit: boolean;
  teamSeats: number;
  isPopular?: boolean;
  features: string[];
}

export interface ClipForgeClip {
  id: string;
  hookTitle: string;
  startTime: string;
  endTime: string;
  viralityScore: number;
  viralReason: string;
  captions: string[];
  socialCaption: string;
}

export interface ClipForgeBlogSection {
  heading: string;
  body: string;
}

export interface ClipForgeBlogPost {
  title: string;
  metaDescription: string;
  keyTakeaways: string[];
  sections: ClipForgeBlogSection[];
}

export interface ClipForgeProject {
  id: string;
  title: string;
  sourceLabel: string;
  sourceUrl?: string;
  durationMinutes: number;
  createdAt: string;
  summary: string;
  clips: ClipForgeClip[];
  xThread: string[];
  linkedInPost: string;
  blogPost: ClipForgeBlogPost;
}

export interface ClipForgeBrandKit {
  brandName: string;
  defaultSubtitleStyle: SubtitleStyleId;
  highlightColor: string;
  fontFamily: 'Plus Jakarta Sans' | 'Outfit' | 'Bricolage Grotesque';
  watermarkPosition: 'top-right' | 'bottom-center';
}

export interface ClipForgeWorkspaceState {
  activePlanId: ClipForgePlanId;
  billingCycle: ClipForgeBillingCycle;
  minutesUsed: number;
  projects: ClipForgeProject[];
  brandKit: ClipForgeBrandKit;
}

export interface SampleTranscriptPreset {
  id: string;
  label: string;
  durationMinutes: number;
  sourceUrl: string;
  transcript: string;
}
