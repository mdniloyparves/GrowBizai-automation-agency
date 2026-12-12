import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Globe,
  Languages,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { KeywordProPricingModal } from '../components/KeywordProPricingModal';
import {
  KEYWORD_COUNTRIES,
  KEYWORD_LANGUAGES,
  KEYWORD_PRO_PLANS,
  QUICK_SEED_SUGGESTIONS,
  STARTER_CONTENT_IDEA,
  downloadKeywordsAsCsv,
  downloadKeywordsAsExcel,
  getDifficultyBand,
  getIntentBadgeClass,
  loadKeywordProState,
  saveKeywordProState,
  type AirtmOrderRecord,
  type ContentIdeaReport,
  type KeywordFolder,
  type KeywordProState,
  type KeywordRecord,
  type KeywordType,
  type SavedKeywordEntry,
  type SearchIntent,
} from '../data/keywordProDefaults';

type WorkspaceTab = 'research' | 'content-ideas' | 'folders';
type TypeFilter = 'ALL' | KeywordType;
type IntentFilter = 'ALL' | SearchIntent;
type SortKey = 'volume-desc' | 'kd-asc' | 'cpc-desc';

export function KeywordProPage() {
  const [state, setState] = useState<KeywordProState>(() => loadKeywordProState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('research');

  // Explorer inputs
  const [seedInput, setSeedInput] = useState<string>(state.lastSeedKeyword);
  const [country, setCountry] = useState<string>(state.lastCountry);
  const [language, setLanguage] = useState<string>(state.lastLanguage);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  // Table filters & sorting
  const [tableQuery, setTableQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [intentFilter, setIntentFilter] = useState<IntentFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('volume-desc');

  // Folders & bookmarking
  const [activeFolderId, setActiveFolderId] = useState<string>(
    () => state.folders[0]?.id ?? 'folder-q1-agency',
  );
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);

  // Competitor & Content Ideas tab
  const [selectedKeywordForBrief, setSelectedKeywordForBrief] = useState<KeywordRecord>(
    () => state.currentResults[1] ?? state.currentResults[0],
  );
  const [briefReport, setBriefReport] = useState<ContentIdeaReport>(STARTER_CONTENT_IDEA);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Pricing & Airtm modal
  const [pricingOpen, setPricingOpen] = useState(false);

  useEffect(() => {
    saveKeywordProState(state);
  }, [state]);

  const activePlan =
    KEYWORD_PRO_PLANS.find((p) => p.id === state.activePlanId) ?? KEYWORD_PRO_PLANS[0];

  const activeFolder =
    state.folders.find((f) => f.id === activeFolderId) ?? state.folders[0] ?? null;

  const bookmarkedKeywordSet = useMemo(() => {
    if (!activeFolder) return new Set<string>();
    return new Set(activeFolder.keywords.map((k) => k.keyword.toLowerCase()));
  }, [activeFolder]);

  const totalBookmarkedCount = useMemo(
    () => state.folders.reduce((sum, f) => sum + f.keywords.length, 0),
    [state.folders],
  );

  const filteredResults = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    const rows = state.currentResults.filter((row) => {
      if (typeFilter !== 'ALL' && row.keywordType !== typeFilter) return false;
      if (intentFilter !== 'ALL' && row.intent !== intentFilter) return false;
      if (q && !row.keyword.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...rows].sort((a, b) => {
      if (sortBy === 'kd-asc') return a.kdPercent - b.kdPercent;
      if (sortBy === 'cpc-desc') return b.cpcUsd - a.cpcUsd;
      return b.monthlyVolume - a.monthlyVolume;
    });
  }, [state.currentResults, tableQuery, typeFilter, intentFilter, sortBy]);

  const summaryStats = useMemo(() => {
    const list = state.currentResults;
    if (list.length === 0) {
      return { count: 0, avgVolume: 0, avgKd: 0, easyCount: 0 };
    }
    const totalVol = list.reduce((acc, k) => acc + k.monthlyVolume, 0);
    const totalKd = list.reduce((acc, k) => acc + k.kdPercent, 0);
    const easyCount = list.filter((k) => k.kdPercent < 30).length;
    return {
      count: list.length,
      avgVolume: Math.round(totalVol / list.length),
      avgKd: Math.round(totalKd / list.length),
      easyCount,
    };
  }, [state.currentResults]);

  const runKeywordResearch = async (
    targetSeed: string,
    targetCountry = country,
    targetLanguage = language,
  ) => {
    const cleanedSeed = targetSeed.trim();
    if (cleanedSeed.length < 2) {
      setResearchError('Enter a seed keyword (at least 2 characters) to analyze.');
      return;
    }

    if (state.searchesThisMonth >= activePlan.monthlySearchLimit) {
      setResearchError(
        `Monthly limit reached (${activePlan.monthlySearchLimit} searches on ${activePlan.name}). Upgrade your plan via Airtm Checkout to unlock higher limits.`,
      );
      setPricingOpen(true);
      return;
    }

    setResearchError(null);
    setResearchLoading(true);
    setActiveTab('research');

    try {
      const response = await fetch('/api/keyword-pro/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seedKeyword: cleanedSeed,
          country: targetCountry,
          language: targetLanguage,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        seedKeyword?: string;
        country?: string;
        language?: string;
        seedOverview?: string;
        keywords?: KeywordRecord[];
      };

      if (!response.ok) {
        throw new Error(payload.error || 'Failed to generate keyword research.');
      }

      const keywords = Array.isArray(payload.keywords) ? payload.keywords : [];
      if (keywords.length === 0) {
        throw new Error('No keyword ideas returned for that query. Try a broader seed term.');
      }

      setState((prev) => ({
        ...prev,
        searchesThisMonth: prev.searchesThisMonth + 1,
        lastSeedKeyword: cleanedSeed,
        lastCountry: targetCountry,
        lastLanguage: targetLanguage,
        seedOverview: payload.seedOverview || prev.seedOverview,
        currentResults: keywords,
        recentSearches: [
          {
            seedKeyword: cleanedSeed,
            country: targetCountry,
            language: targetLanguage,
            resultCount: keywords.length,
            timestamp: new Date().toISOString(),
          },
          ...prev.recentSearches.filter(
            (r) =>
              !(
                r.seedKeyword.toLowerCase() === cleanedSeed.toLowerCase() &&
                r.country === targetCountry
              ),
          ),
        ].slice(0, 8),
      }));

      setSelectedKeywordForBrief(keywords[0]);
      setTableQuery('');
      setTypeFilter('ALL');
      setIntentFilter('ALL');
    } catch (err) {
      setResearchError(
        err instanceof Error ? err.message : 'Unable to run AI keyword research right now.',
      );
    } finally {
      setResearchLoading(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runKeywordResearch(seedInput, country, language);
  };

  const generateContentIdeasForKeyword = async (kwRow: KeywordRecord) => {
    setSelectedKeywordForBrief(kwRow);
    setActiveTab('content-ideas');

    if (state.outlinesThisMonth >= activePlan.monthlyOutlineLimit) {
      setBriefError(
        `Monthly AI outline limit reached (${activePlan.monthlyOutlineLimit} briefs on ${activePlan.name}). Upgrade via Airtm Checkout to continue.`,
      );
      setPricingOpen(true);
      return;
    }

    setBriefError(null);
    setBriefLoading(true);

    try {
      const response = await fetch('/api/keyword-pro/content-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: kwRow.keyword,
          country: state.lastCountry,
          language: state.lastLanguage,
          intent: kwRow.intent,
        }),
      });

      const payload = (await response.json()) as ContentIdeaReport & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to generate competitor & SEO outline.');
      }

      setBriefReport(payload);
      setState((prev) => ({
        ...prev,
        outlinesThisMonth: prev.outlinesThisMonth + 1,
      }));
    } catch (err) {
      setBriefError(
        err instanceof Error ? err.message : 'Failed to generate competitor content ideas.',
      );
    } finally {
      setBriefLoading(false);
    }
  };

  const toggleBookmarkKeyword = (row: KeywordRecord) => {
    if (!activeFolder) return;
    const exists = activeFolder.keywords.some(
      (k) => k.keyword.toLowerCase() === row.keyword.toLowerCase(),
    );

    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((folder) => {
        if (folder.id !== activeFolder.id) return folder;
        if (exists) {
          return {
            ...folder,
            keywords: folder.keywords.filter(
              (k) => k.keyword.toLowerCase() !== row.keyword.toLowerCase(),
            ),
          };
        }
        const entry: SavedKeywordEntry = {
          ...row,
          savedAt: new Date().toISOString(),
          seedKeyword: prev.lastSeedKeyword,
          country: prev.lastCountry,
          language: prev.lastLanguage,
        };
        return {
          ...folder,
          keywords: [entry, ...folder.keywords],
        };
      }),
    }));
  };

  const handleCreateFolder = (e: FormEvent) => {
    e.preventDefault();
    setFolderError(null);
    const trimmed = newFolderName.trim();
    if (trimmed.length < 2) {
      setFolderError('Folder name must be at least 2 characters.');
      return;
    }
    if (state.folders.length >= activePlan.folderLimit) {
      setFolderError(
        `Your ${activePlan.name} plan allows up to ${activePlan.folderLimit} folders. Upgrade via Airtm for more folders.`,
      );
      return;
    }
    const created: KeywordFolder = {
      id: `folder-${Date.now()}`,
      name: trimmed.slice(0, 60),
      description:
        newFolderDesc.trim().slice(0, 160) || `Saved keyword targets for ${trimmed}`,
      createdAt: new Date().toISOString(),
      keywords: [],
    };
    setState((prev) => ({
      ...prev,
      folders: [created, ...prev.folders],
    }));
    setActiveFolderId(created.id);
    setNewFolderName('');
    setNewFolderDesc('');
  };

  const handleDeleteFolder = (folderId: string) => {
    if (state.folders.length <= 1) {
      setFolderError('At least one project folder must remain active.');
      return;
    }
    const nextFolders = state.folders.filter((f) => f.id !== folderId);
    setState((prev) => ({
      ...prev,
      folders: nextFolders,
    }));
    if (activeFolderId === folderId && nextFolders[0]) {
      setActiveFolderId(nextFolders[0].id);
    }
  };

  const handleRemoveFromFolder = (folderId: string, keywordText: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id === folderId
          ? {
              ...f,
              keywords: f.keywords.filter(
                (k) => k.keyword.toLowerCase() !== keywordText.toLowerCase(),
              ),
            }
          : f,
      ),
    }));
  };

  const handleActivatePlan = (order: AirtmOrderRecord) => {
    setState((prev) => ({
      ...prev,
      activePlanId: order.planId,
      airtmOrders: [order, ...prev.airtmOrders],
    }));
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCopyOutlineMarkdown = () => {
    const md = [
      `# ${briefReport.outline.h1}`,
      ``,
      `**Target Keyword:** ${briefReport.keyword}`,
      `**Meta Title:** ${briefReport.outline.metaTitle}`,
      `**Meta Description:** ${briefReport.outline.metaDescription}`,
      `**Target Word Count:** ${briefReport.outline.targetWordCount} words`,
      `**Secondary Keywords:** ${briefReport.outline.secondaryKeywords.join(', ')}`,
      ``,
      ...briefReport.outline.sections.flatMap((sec) => [
        `## ${sec.heading}`,
        ...sec.subheadings.map((sub) => `### ${sub}`),
        ...sec.keyPoints.map((pt) => `- ${pt}`),
        ``,
      ]),
    ].join('\n');
    void handleCopyText('outline-md', md);
  };

  const sanitizeFilename = (raw: string) =>
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'keywords';

  return (
    <div className="min-h-screen bg-[#060B19] text-slate-100 flex flex-col">
      {/* Top SaaS Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060B19]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#FBBF24] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Products</span>
            </Link>
            <span className="text-slate-700" aria-hidden="true">
              /
            </span>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 flex items-center justify-center shrink-0">
                <Search className="w-4 h-4 text-[#10B981]" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
                  GrowBiz Keyword Pro
                </h1>
                <p className="text-[11px] text-[#94A3B8] hidden md:block">
                  AI SEO Research, Difficulty Scoring &amp; Content Brief Suite
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden lg:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#091229] border border-slate-800 text-xs">
              <span className="font-semibold text-[#10B981]">{activePlan.name}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {state.searchesThisMonth}/
                {activePlan.monthlySearchLimit >= 99999 ? '∞' : activePlan.monthlySearchLimit}{' '}
                searches
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {totalBookmarkedCount} saved
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPricingOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>View Plans &amp; Airtm Checkout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 1. Keyword Explorer Search Bar */}
        <section className="rounded-xl bg-[#091229] border border-slate-800 p-5 space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5">
              <label
                htmlFor="kw-seed-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5"
              >
                Seed Keyword or Topic
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="kw-seed-input"
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="e.g., ai automation agency, crm software..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm input-obsidian rounded-lg"
                />
              </div>
            </div>

            <div className="sm:col-span-6 lg:col-span-3">
              <label
                htmlFor="kw-country-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5"
              >
                Target Country
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-[#10B981] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="kw-country-select"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm input-obsidian rounded-lg"
                >
                  {KEYWORD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-6 lg:col-span-2">
              <label
                htmlFor="kw-lang-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5"
              >
                Language
              </label>
              <div className="relative">
                <Languages className="w-4 h-4 text-[#FBBF24] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="kw-lang-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm input-obsidian rounded-lg"
                >
                  {KEYWORD_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={researchLoading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold btn-primary-glow disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {researchLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Analyze
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#94A3B8]">Quick Explore:</span>
            {QUICK_SEED_SUGGESTIONS.map((term) => (
              <button
                key={term}
                type="button"
                disabled={researchLoading}
                onClick={() => {
                  setSeedInput(term);
                  void runKeywordResearch(term, country, language);
                }}
                className="px-2.5 py-1 text-xs rounded-md bg-[#060B19] border border-slate-800 text-slate-300 hover:border-[#10B981]/60 hover:text-white transition-colors"
              >
                {term}
              </button>
            ))}
          </div>

          {researchError && (
            <p
              role="alert"
              className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
            >
              {researchError}
            </p>
          )}
        </section>

        {/* Workspace Tab Navigation & KPI Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#091229] border border-slate-800 rounded-xl"
            role="tablist"
            aria-label="GrowBiz Keyword Pro views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'research'}
              onClick={() => setActiveTab('research')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'research'
                  ? 'btn-primary-glow'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Keyword Explorer ({state.currentResults.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'content-ideas'}
              onClick={() => setActiveTab('content-ideas')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'content-ideas'
                  ? 'btn-primary-glow'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Competitor &amp; Content Ideas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'folders'}
              onClick={() => setActiveTab('folders')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'folders'
                  ? 'btn-primary-glow'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              Saved Folders ({totalBookmarkedCount})
            </button>
          </div>

          {/* Summary KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="px-3.5 py-2 rounded-lg bg-[#091229] border border-slate-800">
              <span className="text-[#94A3B8] block text-[11px]">Active Market</span>
              <span className="font-semibold text-white">
                {state.lastCountry} · {state.lastLanguage}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#091229] border border-slate-800">
              <span className="text-[#94A3B8] block text-[11px]">Keywords Found</span>
              <span className="font-mono tabular-nums font-bold text-[#FBBF24] text-sm">
                {summaryStats.count}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#091229] border border-slate-800">
              <span className="text-[#94A3B8] block text-[11px]">Avg Monthly Vol</span>
              <span className="font-mono tabular-nums font-bold text-white text-sm">
                {summaryStats.avgVolume.toLocaleString()}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#091229] border border-slate-800">
              <span className="text-[#94A3B8] block text-[11px]">Easy Wins (KD &lt; 30)</span>
              <span className="font-mono tabular-nums font-bold text-emerald-400 text-sm">
                {summaryStats.easyCount} keywords
              </span>
            </div>
          </div>
        </div>

        {/* TAB 1: KEYWORD RESEARCH DATA TABLE */}
        {activeTab === 'research' && (
          <section className="rounded-xl bg-[#091229] border border-slate-800 overflow-hidden">
            {/* Overview & Filter Controls */}
            <div className="p-5 border-b border-slate-800 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold text-white">
                      Results for &ldquo;{state.lastSeedKeyword}&rdquo;
                    </h2>
                    <span className="text-xs px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] font-medium">
                      {state.lastCountry} · {state.lastLanguage}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1 max-w-3xl leading-relaxed">
                    {state.seedOverview}
                  </p>
                </div>

                {/* Export & Bookmark Folder Target */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#060B19] border border-slate-800 text-xs">
                    <span className="text-[#94A3B8]">Save to:</span>
                    <select
                      aria-label="Active bookmark folder"
                      value={activeFolder?.id ?? ''}
                      onChange={(e) => setActiveFolderId(e.target.value)}
                      className="bg-transparent text-white font-medium focus:outline-none"
                    >
                      {state.folders.map((folder) => (
                        <option key={folder.id} value={folder.id} className="bg-[#060B19]">
                          {folder.name} ({folder.keywords.length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadKeywordsAsCsv(
                        filteredResults,
                        `growbiz-keywords-${sanitizeFilename(state.lastSeedKeyword)}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKeywordsAsExcel(
                        filteredResults,
                        `growbiz-keywords-${sanitizeFilename(state.lastSeedKeyword)}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export Excel
                  </button>
                </div>
              </div>

              {/* Filters Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  {(['ALL', 'Related', 'Long-Tail', 'Question'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                        typeFilter === t
                          ? 'bg-[#10B981]/15 border-[#10B981] text-white'
                          : 'bg-[#060B19] border-slate-800 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {t === 'ALL' ? 'All Types' : t === 'Question' ? 'Questions' : t}
                    </button>
                  ))}

                  <select
                    aria-label="Filter by search intent"
                    value={intentFilter}
                    onChange={(e) => setIntentFilter(e.target.value as IntentFilter)}
                    className="px-3 py-1.5 text-xs input-obsidian rounded-md"
                  >
                    <option value="ALL">All Intents</option>
                    <option value="Informational">Informational</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Transactional">Transactional</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-52">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={tableQuery}
                      onChange={(e) => setTableQuery(e.target.value)}
                      placeholder="Filter keyword table..."
                      aria-label="Filter keyword table"
                      className="w-full pl-8 pr-3 py-1.5 text-xs input-obsidian rounded-md"
                    />
                  </div>
                  <select
                    aria-label="Sort keyword table"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="px-3 py-1.5 text-xs input-obsidian rounded-md"
                  >
                    <option value="volume-desc">Sort: Highest Volume</option>
                    <option value="kd-asc">Sort: Easiest KD %</option>
                    <option value="cpc-desc">Sort: Highest CPC ($)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#060B19]/75 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    <th className="py-3 pl-5 pr-2 w-10">Save</th>
                    <th className="py-3 px-3">Keyword</th>
                    <th className="py-3 px-3 text-right">Monthly Volume</th>
                    <th className="py-3 px-3">KD % (Difficulty)</th>
                    <th className="py-3 px-3 text-right">CPC ($)</th>
                    <th className="py-3 px-3">Search Intent</th>
                    <th className="py-3 pl-3 pr-5 text-right">Content Ideas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {researchLoading ? (
                    Array.from({ length: 8 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td colSpan={7} className="py-3.5 px-5">
                          <div className="h-5 bg-slate-800/70 rounded w-full" />
                        </td>
                      </tr>
                    ))
                  ) : filteredResults.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center">
                        <p className="text-sm text-[#94A3B8]">
                          No keywords matched your current filters.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setTableQuery('');
                            setTypeFilter('ALL');
                            setIntentFilter('ALL');
                          }}
                          className="mt-3 px-3.5 py-1.5 text-xs font-medium btn-secondary-glass rounded-lg"
                        >
                          Reset Filters
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredResults.map((row) => {
                      const kd = getDifficultyBand(row.kdPercent);
                      const isSaved = bookmarkedKeywordSet.has(row.keyword.toLowerCase());

                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-white/[0.025] transition-colors group"
                        >
                          <td className="py-3 pl-5 pr-2 align-middle">
                            <button
                              type="button"
                              onClick={() => toggleBookmarkKeyword(row)}
                              title={
                                isSaved
                                  ? `Remove from ${activeFolder?.name ?? 'folder'}`
                                  : `Bookmark to ${activeFolder?.name ?? 'folder'}`
                              }
                              aria-label={
                                isSaved
                                  ? `Remove ${row.keyword} from folder`
                                  : `Bookmark ${row.keyword}`
                              }
                              className={`p-1.5 rounded-md transition-colors ${
                                isSaved
                                  ? 'text-[#FBBF24] bg-[#FBBF24]/15'
                                  : 'text-slate-500 hover:text-[#FBBF24] hover:bg-white/5'
                              }`}
                            >
                              {isSaved ? (
                                <BookmarkCheck className="w-4 h-4" />
                              ) : (
                                <Bookmark className="w-4 h-4" />
                              )}
                            </button>
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <div className="font-medium text-white">{row.keyword}</div>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-[#94A3B8]">
                              <span className="px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 font-medium">
                                {row.keywordType}
                              </span>
                              <span>{row.serpFeature}</span>
                              {row.trend === 'Rising' && (
                                <span className="text-emerald-400 font-medium">↑ Rising</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-3 align-middle text-right font-mono tabular-nums font-semibold text-white">
                            {row.monthlyVolume.toLocaleString()}
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${kd.badgeClass}`}
                            >
                              <span className="font-mono tabular-nums font-bold">
                                {row.kdPercent}%
                              </span>
                              <span>·</span>
                              <span>{kd.label}</span>
                            </span>
                          </td>

                          <td className="py-3 px-3 align-middle text-right font-mono tabular-nums text-slate-200">
                            ${row.cpcUsd.toFixed(2)}
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${getIntentBadgeClass(row.intent)}`}
                            >
                              {row.intent}
                            </span>
                          </td>

                          <td className="py-3 pl-3 pr-5 align-middle text-right">
                            <button
                              type="button"
                              onClick={() => void generateContentIdeasForKeyword(row)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] hover:bg-[#10B981] hover:text-[#060B19] transition-colors whitespace-nowrap"
                            >
                              <Lightbulb className="w-3.5 h-3.5" />
                              Content Ideas
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: COMPETITOR & CONTENT IDEAS */}
        {activeTab === 'content-ideas' && (
          <section className="space-y-6">
            {/* Keyword selector banner */}
            <div className="rounded-xl bg-[#091229] border border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                  AI SERP Competitor &amp; Content Strategist
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  Brief for: <span className="text-[#FBBF24]">&ldquo;{briefReport.keyword}&rdquo;</span>
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Pick any keyword from your current search results to generate top-ranking blog
                  titles, competitor content gaps, and a full H1/H2/H3 SEO outline.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <select
                  aria-label="Select keyword for content ideas"
                  value={selectedKeywordForBrief?.id ?? ''}
                  onChange={(e) => {
                    const found = state.currentResults.find((k) => k.id === e.target.value);
                    if (found) {
                      void generateContentIdeasForKeyword(found);
                    }
                  }}
                  className="px-3 py-2 text-xs input-obsidian rounded-lg max-w-xs"
                >
                  {state.currentResults.map((kw) => (
                    <option key={kw.id} value={kw.id}>
                      {kw.keyword} (Vol: {kw.monthlyVolume.toLocaleString()} · KD {kw.kdPercent}%)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={briefLoading}
                  onClick={() =>
                    selectedKeywordForBrief &&
                    void generateContentIdeasForKeyword(selectedKeywordForBrief)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {briefLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Generating Brief...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate AI Brief
                    </>
                  )}
                </button>
              </div>
            </div>

            {briefError && (
              <p
                role="alert"
                className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
              >
                {briefError}
              </p>
            )}

            {briefLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
                <div className="lg:col-span-5 h-96 rounded-xl bg-[#091229] border border-slate-800" />
                <div className="lg:col-span-7 h-96 rounded-xl bg-[#091229] border border-slate-800" />
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Blog Titles + Competitors */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="rounded-xl bg-[#091229] border border-slate-800 p-5 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-white">
                        Suggested High-CTR Blog Titles
                      </h3>
                      <span className="text-[11px] font-mono text-[#10B981]">
                        {briefReport.blogTitles.length} ideas
                      </span>
                    </div>

                    <div className="space-y-3">
                      {briefReport.blogTitles.map((item, idx) => {
                        const key = `title-${idx}`;
                        return (
                          <div
                            key={item.title}
                            className="p-3.5 rounded-lg bg-[#060B19] border border-slate-800/90 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FBBF24]/15 text-[#FBBF24]">
                                {item.targetFormat}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(key, item.title)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white"
                              >
                                {copiedKey === key ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#10B981]" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="text-sm font-semibold text-white leading-snug">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#94A3B8] leading-relaxed">{item.angle}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#091229] border border-slate-800 p-5 space-y-3.5">
                    <h3 className="font-display text-sm font-bold text-white">
                      Competitor SERP Benchmark &amp; Content Gaps
                    </h3>
                    <div className="space-y-3">
                      {briefReport.competitorInsights.map((comp) => (
                        <div
                          key={comp.domainType + comp.headlineAngle}
                          className="p-3.5 rounded-lg bg-[#060B19] border border-slate-800/90 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#10B981]">
                              {comp.domainType}
                            </span>
                            <span className="font-mono tabular-nums text-slate-400">
                              ~{comp.estimatedWordCount.toLocaleString()} words
                            </span>
                          </div>
                          <p className="text-xs text-slate-200">{comp.headlineAngle}</p>
                          <p className="text-xs text-[#FCD34D]">
                            <strong>Gap to Exploit:</strong> {comp.contentGap}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Full SEO Content Outline */}
                <div className="lg:col-span-7 rounded-xl bg-[#091229] border border-slate-800 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                        Structured SEO Content Outline
                      </span>
                      <h3 className="font-display text-lg font-bold text-white mt-0.5">
                        {briefReport.outline.h1}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyOutlineMarkdown}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
                    >
                      {copiedKey === 'outline-md' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          Copied Markdown
                        </>
                      ) : (
                        <>
                          <FileText className="w-3.5 h-3.5" />
                          Copy Outline (Markdown)
                        </>
                      )}
                    </button>
                  </div>

                  {/* Metadata Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="sm:col-span-2 p-3 rounded-lg bg-[#060B19] border border-slate-800">
                      <span className="text-[#94A3B8] block text-[11px]">SEO Meta Title</span>
                      <span className="font-medium text-white mt-0.5 block">
                        {briefReport.outline.metaTitle}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#060B19] border border-slate-800">
                      <span className="text-[#94A3B8] block text-[11px]">Target Length</span>
                      <span className="font-mono tabular-nums font-bold text-[#10B981] text-sm mt-0.5 block">
                        {briefReport.outline.targetWordCount.toLocaleString()} words
                      </span>
                    </div>
                    <div className="sm:col-span-3 p-3 rounded-lg bg-[#060B19] border border-slate-800">
                      <span className="text-[#94A3B8] block text-[11px]">Meta Description</span>
                      <span className="text-slate-200 mt-0.5 block leading-relaxed">
                        {briefReport.outline.metaDescription}
                      </span>
                    </div>
                  </div>

                  {/* Secondary Keywords */}
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] block mb-2">
                      Semantic &amp; Secondary Keywords to Include
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {briefReport.outline.secondaryKeywords.map((secKw) => (
                        <span
                          key={secKw}
                          className="px-2.5 py-1 rounded-md bg-[#060B19] border border-slate-700 text-xs text-slate-200"
                        >
                          {secKw}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* H2 / H3 Outline Sections */}
                  <div className="space-y-4">
                    {briefReport.outline.sections.map((section) => (
                      <div
                        key={section.heading}
                        className="p-4 rounded-lg bg-[#060B19] border border-slate-800/90 space-y-2.5"
                      >
                        <h4 className="font-display text-sm font-bold text-white">
                          H2: {section.heading}
                        </h4>
                        {section.subheadings.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {section.subheadings.map((sub) => (
                              <span
                                key={sub}
                                className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-medium"
                              >
                                H3: {sub}
                              </span>
                            ))}
                          </div>
                        )}
                        <ul className="space-y-1.5 text-xs text-[#94A3B8]">
                          {section.keyPoints.map((pt) => (
                            <li key={pt} className="flex items-start gap-2">
                              <span className="text-[#FBBF24] mt-0.5">•</span>
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: SAVED FOLDERS & EXPORTS */}
        {activeTab === 'folders' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Folder Sidebar */}
            <div className="lg:col-span-4 space-y-5">
              <div className="rounded-xl bg-[#091229] border border-slate-800 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-bold text-white">
                    Project Folders ({state.folders.length}/
                    {activePlan.folderLimit >= 999 ? '∞' : activePlan.folderLimit})
                  </h2>
                </div>

                <div className="space-y-2">
                  {state.folders.map((folder) => {
                    const isActive = activeFolder?.id === folder.id;
                    return (
                      <div
                        key={folder.id}
                        className={`flex items-center justify-between gap-2 p-3 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-[#10B981]/10 border-[#10B981]/50'
                            : 'bg-[#060B19] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveFolderId(folder.id)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="text-sm font-semibold text-white truncate">
                            {folder.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#94A3B8]">
                            {folder.keywords.length} saved keywords
                          </div>
                        </button>
                        {state.folders.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteFolder(folder.id)}
                            aria-label={`Delete folder ${folder.name}`}
                            className="p-1.5 text-slate-500 hover:text-rose-400 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleCreateFolder}
                  className="pt-4 border-t border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Create New Project Folder</span>
                  </div>
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name (e.g., Bangladesh SaaS)"
                    className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
                  />
                  <input
                    type="text"
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                    placeholder="Short campaign note (optional)"
                    className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
                  />
                  {folderError && (
                    <p role="alert" className="text-xs text-rose-400">
                      {folderError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Project Folder
                  </button>
                </form>
              </div>

              {/* Airtm Subscription Summary */}
              <div className="rounded-xl bg-[#091229] border border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Active Subscription</span>
                  <span className="px-2 py-0.5 rounded bg-[#FBBF24]/15 text-[#FBBF24] text-xs font-semibold">
                    {activePlan.name} (${activePlan.monthlyPrice}/mo)
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Airtm billing email:{' '}
                  <span className="font-mono text-white">mdniloyparves76@gmail.com</span>
                </p>
                {state.airtmOrders.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#10B981] block">
                      Recent Airtm Activations
                    </span>
                    {state.airtmOrders.slice(0, 3).map((ord) => (
                      <div
                        key={ord.id}
                        className="text-[11px] text-slate-300 flex items-center justify-between font-mono"
                      >
                        <span>
                          {ord.planName} ({ord.transactionRef})
                        </span>
                        <span className="text-[#FBBF24]">${ord.amountUsd}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPricingOpen(true)}
                  className="w-full py-2 text-xs font-semibold btn-gold-glow rounded-lg"
                >
                  Upgrade / Pay with Airtm
                </button>
              </div>
            </div>

            {/* Active Folder Keywords Table */}
            <div className="lg:col-span-8 rounded-xl bg-[#091229] border border-slate-800 overflow-hidden">
              {activeFolder && (
                <>
                  <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {activeFolder.name}
                      </h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">{activeFolder.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={activeFolder.keywords.length === 0}
                        onClick={() =>
                          downloadKeywordsAsCsv(
                            activeFolder.keywords,
                            `folder-${sanitizeFilename(activeFolder.name)}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary-glass disabled:opacity-40 rounded-lg"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        disabled={activeFolder.keywords.length === 0}
                        onClick={() =>
                          downloadKeywordsAsExcel(
                            activeFolder.keywords,
                            `folder-${sanitizeFilename(activeFolder.name)}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-gold-glow disabled:opacity-40 rounded-lg"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Export Excel
                      </button>
                    </div>
                  </div>

                  {activeFolder.keywords.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <p className="text-sm text-[#94A3B8]">
                        No keywords saved in &ldquo;{activeFolder.name}&rdquo; yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('research')}
                        className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
                      >
                        Explore &amp; Bookmark Keywords
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 bg-[#060B19]/75 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                            <th className="py-3 px-4">Keyword</th>
                            <th className="py-3 px-3 text-right">Volume</th>
                            <th className="py-3 px-3">KD %</th>
                            <th className="py-3 px-3 text-right">CPC</th>
                            <th className="py-3 px-3">Intent</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 text-sm">
                          {activeFolder.keywords.map((entry) => {
                            const kd = getDifficultyBand(entry.kdPercent);
                            return (
                              <tr key={entry.keyword} className="hover:bg-white/[0.02]">
                                <td className="py-3 px-4">
                                  <div className="font-medium text-white">{entry.keyword}</div>
                                  <div className="text-[11px] text-[#94A3B8]">
                                    {entry.country} · {entry.language}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums text-white">
                                  {entry.monthlyVolume.toLocaleString()}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium ${kd.badgeClass}`}
                                  >
                                    <span className="font-mono tabular-nums">
                                      {entry.kdPercent}%
                                    </span>
                                    <span>·</span>
                                    <span>{kd.label}</span>
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                                  ${entry.cpcUsd.toFixed(2)}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium ${getIntentBadgeClass(entry.intent)}`}
                                  >
                                    {entry.intent}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void generateContentIdeasForKeyword(entry)}
                                      className="text-xs text-[#10B981] hover:text-[#FBBF24] font-medium"
                                    >
                                      Brief
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveFromFolder(activeFolder.id, entry.keyword)
                                      }
                                      aria-label={`Remove ${entry.keyword}`}
                                      className="p-1 text-slate-500 hover:text-rose-400"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </main>

      <KeywordProPricingModal
        isOpen={pricingOpen}
        onClose={() => setPricingOpen(false)}
        activePlanId={state.activePlanId}
        onActivatePlan={handleActivatePlan}
      />
    </div>
  );
}
