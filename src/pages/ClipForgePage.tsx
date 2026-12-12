import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Film,
  Lock,
  Menu,
  Palette,
  PlusCircle,
  Rocket,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { ClipForgeBillingView } from '../components/clipforge/ClipForgeBillingView';
import { ClipForgeBrandKitView } from '../components/clipforge/ClipForgeBrandKitView';
import { ClipForgeLandingView } from '../components/clipforge/ClipForgeLandingView';
import { ClipForgeLibraryView } from '../components/clipforge/ClipForgeLibraryView';
import { ClipForgeNewProjectView } from '../components/clipforge/ClipForgeNewProjectView';
import { ClipForgeRepurposerView } from '../components/clipforge/ClipForgeRepurposerView';
import { CLIPFORGE_PLANS } from '../data/clipforgeDefaults';
import { loadClipForgeState, saveClipForgeState } from '../services/clipforgeService';
import type {
  ClipForgeBillingCycle,
  ClipForgeBrandKit,
  ClipForgePlan,
  ClipForgeProject,
  ClipForgeTab,
  ClipForgeWorkspaceState,
} from '../types/clipforge';

const NAV_ITEMS: Array<{ id: ClipForgeTab; label: string; icon: typeof Rocket }> = [
  { id: 'landing', label: 'Overview & Pricing', icon: Rocket },
  { id: 'new-project', label: 'New Project', icon: PlusCircle },
  { id: 'library', label: 'My Clips Library', icon: Film },
  { id: 'repurposer', label: 'Content Repurposer', icon: FileText },
  { id: 'brand-kit', label: 'Brand Kit', icon: Palette },
  { id: 'billing', label: 'Billing / Subscription', icon: CreditCard },
];

export function ClipForgePage() {
  const [workspace, setWorkspace] = useState<ClipForgeWorkspaceState>(() =>
    loadClipForgeState(),
  );
  const [activeTab, setActiveTab] = useState<ClipForgeTab>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preloadSampleTrigger, setPreloadSampleTrigger] = useState(0);
  const [repurposerProjectId, setRepurposerProjectId] = useState<string>(
    () => loadClipForgeState().projects[0]?.id ?? '',
  );

  const [checkoutModalPlan, setCheckoutModalPlan] = useState<ClipForgePlan | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const [paywallPrompt, setPaywallPrompt] = useState<{
    featureLabel: string;
    requiredPlan: 'pro' | 'agency';
  } | null>(null);

  useEffect(() => {
    saveClipForgeState(workspace);
  }, [workspace]);

  const activePlan =
    CLIPFORGE_PLANS.find((p) => p.id === workspace.activePlanId) ?? CLIPFORGE_PLANS[0];

  const remainingMinutes = Math.max(0, activePlan.monthlyMinutes - workspace.minutesUsed);
  const usagePct = Math.min(
    100,
    Math.round((workspace.minutesUsed / activePlan.monthlyMinutes) * 100),
  );
  const totalClipsGenerated = workspace.projects.reduce(
    (sum, proj) => sum + proj.clips.length,
    0,
  );
  const estimatedHoursSaved = ((totalClipsGenerated * 35) / 60).toFixed(1);

  const handleOpenNewProject = (loadSample = false) => {
    setActiveTab('new-project');
    setMobileMenuOpen(false);
    if (loadSample) {
      setPreloadSampleTrigger((prev) => prev + 1);
    }
  };

  const handleProjectCreated = (project: ClipForgeProject) => {
    setWorkspace((prev) => ({
      ...prev,
      minutesUsed: prev.minutesUsed + project.durationMinutes,
      projects: [project, ...prev.projects],
    }));
    setRepurposerProjectId(project.id);
  };

  const handleDeleteProject = (projectId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
    }));
  };

  const handleChangeCycle = (billingCycle: ClipForgeBillingCycle) => {
    setWorkspace((prev) => ({ ...prev, billingCycle }));
  };

  const handleOpenCheckout = (plan: ClipForgePlan) => {
    setCheckoutModalPlan(plan);
    setCheckoutSuccess(false);
  };

  const handleConfirmCheckout = () => {
    if (!checkoutModalPlan) return;
    setWorkspace((prev) => ({
      ...prev,
      activePlanId: checkoutModalPlan.id,
    }));
    setCheckoutSuccess(true);
  };

  const handleTriggerPaywall = (
    featureLabel: string,
    requiredPlan: 'pro' | 'agency' = 'pro',
  ) => {
    setPaywallPrompt({ featureLabel, requiredPlan });
  };

  const handleSaveBrandKit = (brandKit: ClipForgeBrandKit) => {
    setWorkspace((prev) => ({ ...prev, brandKit }));
  };

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] flex items-center justify-center text-white shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <span className="font-display text-base font-bold text-white tracking-tight whitespace-nowrap">
              ClipForge AI
            </span>
          </div>
        </div>

        <nav className="space-y-1" aria-label="ClipForge AI workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#7C3AED]/20 text-white border border-[#7C3AED]/50'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#06B6D4]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-800">
        {/* Compact Sidebar Credit Tracker */}
        <div className="p-3 rounded-xl bg-[#111827] border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{activePlan.name}</span>
            <span className="font-mono tabular-nums text-[#06B6D4]">
              {remainingMinutes}/{activePlan.monthlyMinutes}m
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#0B0F19] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4]"
              style={{ width: `${usagePct}%` }}
            />
          </div>
          {activePlan.id === 'free' && (
            <button
              type="button"
              onClick={() => handleOpenCheckout(CLIPFORGE_PLANS[1])}
              className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors"
            >
              Upgrade to Pro
            </button>
          )}
        </div>

        <Link
          to="/products"
          className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to GrowBizAI</span>
        </Link>
      </div>
    </div>
  );

  const recommendedPaywallPlan =
    CLIPFORGE_PLANS.find((p) => p.id === (paywallPrompt?.requiredPlan ?? 'pro')) ??
    CLIPFORGE_PLANS[1];

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-200 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#0B0F19] sticky top-0 h-screen">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B0F19] border-r border-slate-800 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Usage & KPI Bar */}
        <header className="sticky top-0 z-30 bg-[#0B0F19]/95 backdrop-blur border-b border-slate-800 px-4 sm:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg bg-[#111827] border border-slate-800 text-slate-300 hover:text-white"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div>
                <p className="text-xs text-slate-400">
                  ClipForge AI /{' '}
                  <span className="text-white font-medium">
                    {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs">
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="text-slate-400">Minutes Left:</span>
                <span className="font-semibold text-[#06B6D4]">
                  {remainingMinutes}/{activePlan.monthlyMinutes} mins
                </span>
              </div>
              <span aria-hidden="true" className="hidden sm:inline text-slate-700">
                |
              </span>
              <div className="hidden sm:flex items-center gap-2 font-mono tabular-nums">
                <span className="text-slate-400">Clips:</span>
                <span className="font-semibold text-white">{totalClipsGenerated}</span>
              </div>
              <span aria-hidden="true" className="hidden md:inline text-slate-700">
                |
              </span>
              <div className="hidden md:flex items-center gap-2 font-mono tabular-nums">
                <span className="text-slate-400">Time Saved:</span>
                <span className="font-semibold text-white">{estimatedHoursSaved} hrs</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="px-3 py-1.5 rounded-lg bg-[#111827] border border-[#7C3AED]/50 text-white font-medium hover:border-[#06B6D4] transition-colors whitespace-nowrap"
              >
                {activePlan.name}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'landing' && (
              <ClipForgeLandingView
                activePlanId={workspace.activePlanId}
                billingCycle={workspace.billingCycle}
                brandKit={workspace.brandKit}
                onChangeCycle={handleChangeCycle}
                onSelectPlan={handleOpenCheckout}
                onOpenNewProject={handleOpenNewProject}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'new-project' && (
              <ClipForgeNewProjectView
                activePlan={activePlan}
                minutesUsed={workspace.minutesUsed}
                brandKit={workspace.brandKit}
                preloadSampleTrigger={preloadSampleTrigger}
                onProjectCreated={handleProjectCreated}
                onOpenRepurposerForProject={(projId) => {
                  setRepurposerProjectId(projId);
                  setActiveTab('repurposer');
                }}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'library' && (
              <ClipForgeLibraryView
                projects={workspace.projects}
                activePlan={activePlan}
                brandKit={workspace.brandKit}
                onDeleteProject={handleDeleteProject}
                onOpenRepurposerForProject={(projId) => {
                  setRepurposerProjectId(projId);
                  setActiveTab('repurposer');
                }}
                onCreateNewProject={() => handleOpenNewProject(false)}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'repurposer' && (
              <ClipForgeRepurposerView
                projects={workspace.projects}
                selectedProjectId={repurposerProjectId}
                onSelectProject={setRepurposerProjectId}
                activePlan={activePlan}
                onTriggerPaywall={handleTriggerPaywall}
                onCreateNewProject={() => handleOpenNewProject(false)}
              />
            )}

            {activeTab === 'brand-kit' && (
              <ClipForgeBrandKitView
                brandKit={workspace.brandKit}
                activePlan={activePlan}
                onSaveBrandKit={handleSaveBrandKit}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'billing' && (
              <ClipForgeBillingView
                activePlan={activePlan}
                activePlanId={workspace.activePlanId}
                billingCycle={workspace.billingCycle}
                minutesUsed={workspace.minutesUsed}
                totalClipsCount={totalClipsGenerated}
                onChangeCycle={handleChangeCycle}
                onSelectPlan={handleOpenCheckout}
              />
            )}
          </div>
        </main>
      </div>

      {/* Upgrade Plan Checkout Modal Simulation */}
      {checkoutModalPlan && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111827] border border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#06B6D4]">ClipForge AI Checkout</p>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  {checkoutSuccess ? 'Subscription Updated' : `Upgrade to ${checkoutModalPlan.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutModalPlan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close upgrade modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkoutSuccess ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#0B0F19] border border-[#06B6D4]/40 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#06B6D4] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-slate-200">
                    <p className="font-semibold text-white">
                      {checkoutModalPlan.name} is now active!
                    </p>
                    <p>
                      Your monthly quota is now {checkoutModalPlan.monthlyMinutes.toLocaleString()}{' '}
                      minutes with {checkoutModalPlan.maxExportResolution.toUpperCase()} exports.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutModalPlan(null)}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white"
                >
                  Continue in Studio
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#0B0F19] border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Selected Tier</span>
                    <span className="font-semibold text-white">{checkoutModalPlan.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Billing Cycle</span>
                    <span className="capitalize text-white">{workspace.billingCycle}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Monthly Quota</span>
                    <span className="font-mono text-[#06B6D4]">
                      {checkoutModalPlan.monthlyMinutes.toLocaleString()} mins/mo
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-sm font-bold text-white">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums">
                      $
                      {workspace.billingCycle === 'yearly'
                        ? checkoutModalPlan.yearlyPrice
                        : checkoutModalPlan.monthlyPrice}
                      /mo
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCheckoutModalPlan(null)}
                    className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCheckout}
                    className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110"
                  >
                    Confirm Upgrade
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Paywall Enforcement Modal ("Upgrade to Pro to Unlock") */}
      {paywallPrompt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111827] border border-[#7C3AED]/60 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/50 flex items-center justify-center text-[#A78BFA]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#06B6D4]">Plan Limit Reached</p>
                  <h3 className="font-display text-lg font-bold text-white">
                    Upgrade to {recommendedPaywallPlan.name} to Unlock
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaywallPrompt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close paywall modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              <span className="font-semibold text-white">{paywallPrompt.featureLabel}</span> is
              available on the{' '}
              <span className="text-[#06B6D4] font-semibold">{recommendedPaywallPlan.name}</span>{' '}
              plan ($
              {workspace.billingCycle === 'yearly'
                ? recommendedPaywallPlan.yearlyPrice
                : recommendedPaywallPlan.monthlyPrice}
              /mo).
            </p>

            <div className="p-3.5 rounded-xl bg-[#0B0F19] border border-slate-800 space-y-1.5 text-xs text-slate-300">
              {recommendedPaywallPlan.features.slice(0, 4).map((feat) => (
                <div key={feat} className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPaywallPrompt(null)}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white"
              >
                Stay on {activePlan.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaywallPrompt(null);
                  handleOpenCheckout(recommendedPaywallPlan);
                }}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white hover:brightness-110"
              >
                Upgrade Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
