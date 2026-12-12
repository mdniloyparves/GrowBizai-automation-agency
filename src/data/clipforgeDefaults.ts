import type {
  ClipForgePlan,
  ClipForgeWorkspaceState,
  SampleTranscriptPreset,
} from '../types/clipforge';

export const CLIPFORGE_STORAGE_KEY = 'growbizai_clipforge_workspace_v1';

export const CLIPFORGE_HERO_STUDIO_IMAGE =
  '/src/assets/images/clipforge_creator_studio_1796659448716.jpg';
export const CLIPFORGE_PRODUCT_IMAGE =
  '/src/assets/images/product_clipforge_ai_1796659448436.jpg';

export const CLIPFORGE_PLANS: ClipForgePlan[] = [
  {
    id: 'free',
    name: 'Free Creator',
    audience: 'For solo creators testing AI clip extraction & short-form hooks',
    monthlyPrice: 0,
    yearlyPrice: 0,
    monthlyMinutes: 60,
    maxClipsPerVideo: 5,
    maxExportResolution: '720p',
    watermarkFree: false,
    allowsLinkedInAndBlog: false,
    allowsCustomBrandKit: false,
    teamSeats: 1,
    features: [
      '60 minutes of video processing/month',
      'Up to 5 AI viral clips per video',
      '720p export with ClipForge watermark',
      'Basic social captions & X thread drafts',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Creator',
    audience: 'For creators & founders repurposing podcasts and YouTube weekly',
    monthlyPrice: 49,
    yearlyPrice: 37,
    monthlyMinutes: 400,
    maxClipsPerVideo: null,
    maxExportResolution: '1080p',
    watermarkFree: true,
    allowsLinkedInAndBlog: true,
    allowsCustomBrandKit: true,
    teamSeats: 1,
    isPopular: true,
    features: [
      '400 minutes of video processing/month',
      'Unlimited AI viral clip detection & virality score',
      '1080p HD export without watermark',
      'Auto-generated X threads, LinkedIn posts & SEO blog articles',
      'Custom subtitle templates & brand highlight colors',
    ],
  },
  {
    id: 'agency',
    name: 'Agency / Team',
    audience: 'For media agencies and multi-channel content production teams',
    monthlyPrice: 99,
    yearlyPrice: 74,
    monthlyMinutes: 1200,
    maxClipsPerVideo: null,
    maxExportResolution: '4k',
    watermarkFree: true,
    allowsLinkedInAndBlog: true,
    allowsCustomBrandKit: true,
    teamSeats: 5,
    features: [
      '1,200 minutes of video processing/month',
      '4K export & custom brand kits (fonts/colors/logos)',
      '5 team member seats with shared clip library',
      'Bulk video URL processing & priority queue',
      'Direct scheduling to YouTube Shorts, Reels & TikTok',
    ],
  },
];

export const SAMPLE_TRANSCRIPT_PRESETS: SampleTranscriptPreset[] = [
  {
    id: 'podcast-saas-growth',
    label: 'AI Founder Podcast: Zero-to-1M Organic Funnel (9m)',
    durationMinutes: 9,
    sourceUrl: 'https://www.youtube.com/watch?v=clipforge-founder-podcast',
    transcript: `[00:00] Host: Most founders spend $10,000 a month on paid ads before fixing the first five seconds of their product story.
[00:42] Guest: Exactly. When we stopped pitching features and started recording 45-second teardown videos of real customer workflows, our demo conversion rate jumped from 1.8% to 6.4% in three weeks.
[02:15] Guest: Here is the exact 3-part hook formula we use on every single short: Call out a costly mistake in second one, show the raw spreadsheet or screen proof by second four, and leave one counterintuitive rule at the end.
[04:10] Host: And how do you avoid burning out your marketing team trying to film ten times a week?
[04:35] Guest: We never film ten separate videos. We record one 25-minute founder teardown every Tuesday, extract four sharp 40-second verticals, turn the argument into a 5-post X thread, and publish the breakdown as a searchable LinkedIn case study.
[06:48] Guest: The biggest unlock is retention editing—every 3 seconds you need a visual pattern interrupt or bold keyword subtitle shift so viewers do not swipe away before the payoff.`,
  },
  {
    id: 'b2b-outbound-playbook',
    label: 'B2B Outbound Workshop: Cold Video & Email Hooks (7m)',
    durationMinutes: 7,
    sourceUrl: 'https://www.youtube.com/watch?v=clipforge-outbound-workshop',
    transcript: `[00:12] Speaker: If your cold outreach starts with "I hope this email finds you well," you lost the buyer before line two.
[01:18] Speaker: Last quarter we analyzed 40,000 B2B sequences. Messages under 85 words that opened with a specific observation from the prospect's latest podcast or product launch got 4.2x more replies.
[02:55] Speaker: Pair that short 20-second vertical Loom clip with a single binary question—not "Can we jump on a 30-minute discovery call?" Instead ask, "Worth sending the 2-minute breakdown?"
[04:40] Speaker: Why does that work? Because you remove calendar friction while proving you actually did the homework.`,
  },
];

export const INITIAL_CLIPFORGE_STATE: ClipForgeWorkspaceState = {
  activePlanId: 'free',
  billingCycle: 'monthly',
  minutesUsed: 15,
  brandKit: {
    brandName: 'GrowBizAI Studio',
    defaultSubtitleStyle: 'hormozi',
    highlightColor: '#FACC15',
    fontFamily: 'Plus Jakarta Sans',
    watermarkPosition: 'top-right',
  },
  projects: [
    {
      id: 'proj-saas-onboarding-60s',
      title: 'Why 90% of B2B SaaS Onboarding Fails in the First 60 Seconds',
      sourceLabel: 'YouTube Podcast · 9m',
      sourceUrl: 'https://www.youtube.com/watch?v=saas-onboarding-teardown',
      durationMinutes: 9,
      createdAt: '2026-12-05T14:20:00Z',
      summary:
        'A tactical teardown explaining why empty dashboards kill trial activation and how 45-second pre-populated templates double Day-7 retention.',
      clips: [
        {
          id: 'clip-onb-1',
          hookTitle: 'Stop Giving Trial Users an Empty Dashboard',
          startTime: '00:42',
          endTime: '01:28',
          viralityScore: 96,
          viralReason:
            'Opens with a polarizing product truth that immediately hooks SaaS founders and product managers in the first 2 seconds.',
          captions: [
            'Most SaaS trials die in sixty seconds.',
            'Not because your product is bad...',
            'Because you drop buyers into an EMPTY screen.',
            'Pre-load 5 real sample workflows on Day 1.',
            'Activation jumps from 18% to 54% overnight.',
          ],
          socialCaption:
            'Empty states kill SaaS activation. Give buyers real data in second one. #SaaS #ProductGrowth #StartupTips',
        },
        {
          id: 'clip-onb-2',
          hookTitle: 'The 3-Click Rule That Doubled Our Paid Conversions',
          startTime: '03:10',
          endTime: '03:58',
          viralityScore: 92,
          viralReason:
            'Concrete numerical benchmark ("3 clicks") paired with a clear before/after conversion metric drives high saves and shares.',
          captions: [
            'Count the clicks to your first "Aha" moment.',
            'If it takes more than THREE clicks...',
            'Half your signups have already closed the tab.',
            'Cut the 8-step setup wizard immediately.',
          ],
          socialCaption:
            'Audit your onboarding click-count today. Every extra modal costs conversions. #B2BSaaS #UXDesign #Growth',
        },
        {
          id: 'clip-onb-3',
          hookTitle: 'Why Feature Tours Actually Hurt Retention',
          startTime: '05:22',
          endTime: '06:04',
          viralityScore: 89,
          viralReason:
            'Contrarian stance against standard tooltip walkthroughs sparks active comment debate among designers and founders.',
          captions: [
            'Nobody reads a 12-step tooltip tour.',
            'Users click "Skip" as fast as humanly possible.',
            'Replace tooltips with ONE interactive checklist.',
            'Show momentum, not documentation.',
          ],
          socialCaption:
            'Tooltip fatigue is real. Guide users through real outcomes instead. #SaaSOnboarding #ProductLedGrowth',
        },
        {
          id: 'clip-onb-4',
          hookTitle: 'The Day-2 Follow-Up Email That Wins Back Silent Signups',
          startTime: '07:15',
          endTime: '07:56',
          viralityScore: 85,
          viralReason:
            'Actionable copywriting takeaway viewers can steal and implement in five minutes.',
          captions: [
            'Stop sending "Welcome to our app" emails.',
            'Send a 40-second founder teardown instead.',
            'Ask one question: What blocked you yesterday?',
            'Replies become your product roadmap.',
          ],
          socialCaption:
            'One human question on Day 2 beats six automated drip emails. #FounderLedGrowth #Retention',
        },
      ],
      xThread: [
        '1/ 90% of SaaS trial churn happens in the first 60 seconds—long before pricing ever becomes an objection.\n\nHere is how we cut time-to-value by 70%:',
        '2/ Rule #1: Kill the blank slate.\n\nNever drop a new user into an empty table or dashboard. Pre-populate realistic sample projects so they experience the core payoff in seconds.',
        '3/ Rule #2: Audit your click-to-Payoff.\n\nIf reaching the core outcome takes >3 clicks, remove setup fields and ask for billing or team invites AFTER they see value.',
        '4/ Rule #3: Replace 10-step tooltip tours with a 3-item action checklist.\n\nProgress bars motivate completion; modal popups trigger instant "Skip" reflex.',
        '5/ Save this thread before your next product sprint. Which onboarding friction point are you removing first?',
      ],
      linkedInPost: `Most B2B SaaS teams blame pricing when trial conversions dip. Nine times out of ten, the leak happens in the first 60 seconds.\n\nAfter auditing dozens of onboarding flows, three shifts consistently lift Day-7 activation:\n\n1. Eliminate empty states — pre-load real sample workflows so buyers feel immediate momentum.\n2. Cut setup wizards — defer team invites and branding until after the first core output.\n3. Swap tooltip tours for 45-second contextual walkthroughs.\n\nWhen buyers feel smart in under a minute, upgrades happen naturally.\n\nWhat was the single biggest change that improved your user activation?`,
      blogPost: {
        title: 'Why Most B2B SaaS Onboarding Fails in 60 Seconds (And How to Fix It)',
        metaDescription:
          'Learn how pre-populated sample data, 3-click activation paths, and async video walkthroughs lift B2B SaaS trial conversions.',
        keyTakeaways: [
          'Pre-populated sample data eliminates blank-canvas paralysis on first login.',
          'Reducing time-to-first-outcome to 3 clicks dramatically improves Day-1 retention.',
          'Replacing generic drip emails with targeted Day-2 check-ins surfaces hidden friction.',
        ],
        sections: [
          {
            heading: 'The Blank-Slate Trap',
            body: 'When a busy buyer signs up for a new workspace and sees zero records, empty charts, and a mandatory 6-step form, cognitive load spikes. Providing realistic pre-loaded data lets them test filters, reports, and workflows immediately.',
          },
          {
            heading: 'Compressing Time to Value',
            body: 'Every configuration modal placed before the core product output acts as a tollbooth. Defer non-essential settings and route users straight to one clear win within three clicks.',
          },
          {
            heading: 'Turning Silent Signups Into Conversations',
            body: 'Replace generic automated newsletters with a short founder-style check-in asking what specific workflow the buyer hoped to automate first.',
          },
        ],
      },
    },
    {
      id: 'proj-founder-content-engine',
      title: 'Scaling Founder-Led Content From 0 to 1.2M Monthly Organic Views',
      sourceLabel: 'YouTube Keynote · 6m',
      sourceUrl: 'https://www.youtube.com/watch?v=founder-content-engine',
      durationMinutes: 6,
      createdAt: '2026-12-06T10:15:00Z',
      summary:
        'A repeatable weekly content system turning one 25-minute studio recording into short-form vertical clips, X threads, and LinkedIn case studies.',
      clips: [
        {
          id: 'clip-fce-1',
          hookTitle: 'One Weekly Recording Fuels 14 Days of Distribution',
          startTime: '00:25',
          endTime: '01:12',
          viralityScore: 94,
          viralReason:
            'Clear leverage ratio (1 recording -> 14 days of content) appeals strongly to time-strapped founders and marketers.',
          captions: [
            'Stop trying to create fresh posts every morning.',
            'Record ONE 25-minute teardown per week.',
            'Slice out 4 high-retention vertical clips.',
            'Turn the core thesis into an X thread and blog.',
          ],
          socialCaption:
            'Consistency is a repurposing system, not daily willpower. #ContentMarketing #CreatorEconomy',
        },
        {
          id: 'clip-fce-2',
          hookTitle: 'The 3-Second Pattern Interrupt Framework',
          startTime: '01:55',
          endTime: '02:42',
          viralityScore: 91,
          viralReason:
            'Actionable editing rule explaining how bold kinetic captions prevent early swipe-offs on Reels and Shorts.',
          captions: [
            'Viewers decide in 1.8 seconds if they stay.',
            'Static talking-head video loses 65% of reach.',
            'Add bold contrast subtitles + punch-in cuts.',
            'Keep visual energy moving every 3 seconds.',
          ],
          socialCaption:
            'Dynamic captions + sharp hook pacing = higher average watch time. #VideoEditing #Shorts',
        },
        {
          id: 'clip-fce-3',
          hookTitle: 'Why Low-View Technical Clips Out-Earn Viral Skits',
          startTime: '03:30',
          endTime: '04:18',
          viralityScore: 88,
          viralReason:
            'Reframes vanity metrics around qualified B2B pipeline, resonating deeply with agency owners.',
          captions: [
            '4,000 views from the RIGHT buyers...',
            'Beats 400,000 views from random scrollers.',
            'Teach specific workflows, not generic motivation.',
            'Depth builds inbound trust on autopilot.',
          ],
          socialCaption:
            'Optimize for buyer intent, not empty viral reach. #B2BMarketing #PersonalBrand',
        },
        {
          id: 'clip-fce-4',
          hookTitle: 'Cross-Posting Without Sounding Copy-Pasted',
          startTime: '04:50',
          endTime: '05:38',
          viralityScore: 84,
          viralReason:
            'Shows how to adapt the same video insight cleanly for Shorts, X, and LinkedIn native formats.',
          captions: [
            'Never paste a YouTube link onto LinkedIn.',
            'Adapt the insight to the native feed format.',
            'Short punchy hook on X, story arc on LinkedIn.',
            'Same idea, native execution.',
          ],
          socialCaption:
            'Native formatting unlocks 3x higher organic distribution per platform. #SocialMediaStrategy',
        },
      ],
      xThread: [
        '1/ You do not have a content consistency problem—you have a repurposing bottleneck.\n\nHere is the exact 1-to-10 weekly flywheel we run:',
        '2/ Step 1: Film one 25-minute deep dive answering your buyers’ #1 expensive question.',
        '3/ Step 2: Extract 4 vertical short clips (30–50s) built around sharp contrarian hooks and dynamic captions.',
        '4/ Step 3: Distill the core framework into a scannable X thread, a LinkedIn story post, and a searchable blog guide.',
        '5/ One studio hour -> 2 weeks of multi-channel authority. Save this workflow.',
      ],
      linkedInPost: `Most founders quit content after week three because creating from scratch every morning is unsustainable.\n\nThe highest-performing B2B creator teams work in batches:\n\n→ 1 focused 25-minute video per week\n→ 4 vertical short clips with dynamic captions\n→ 1 tactical X thread + 1 LinkedIn breakdown\n→ 1 SEO-ready mini article\n\nSame verified expertise, formatted natively for every channel buyers already check.\n\nHow many formats do you pull from each long-form recording today?`,
      blogPost: {
        title: 'The 1-to-10 Founder Content Repurposing System',
        metaDescription:
          'How to transform a single weekly video recording into vertical short clips, X threads, LinkedIn posts, and SEO articles.',
        keyTakeaways: [
          'Batching one long-form recording per week eliminates daily blank-page friction.',
          'Dynamic kinetic captions significantly boost 3-second hook retention on vertical feeds.',
          'Adapting tone natively for X, LinkedIn, and SEO blogs multiplies organic reach.',
        ],
        sections: [
          {
            heading: 'Start With High-Signal Source Recordings',
            body: 'Instead of scripting disconnected short videos, record one authentic walkthrough solving a real customer problem. Natural conviction translates cleanly across every downstream format.',
          },
          {
            heading: 'Extract Hook-First Vertical Clips',
            body: 'Look for moments where a clear metric, contrarian opinion, or step-by-step framework appears within 45 seconds, then pair it with high-contrast subtitles.',
          },
          {
            heading: 'Publish Natively Across Text Feeds',
            body: 'Distill the identical argument into concise X thread bullets, a narrative LinkedIn post, and structured SEO headings to capture search and social intent together.',
          },
        ],
      },
    },
  ],
};
