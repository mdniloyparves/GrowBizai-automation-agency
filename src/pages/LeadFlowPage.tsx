import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  LayoutDashboard,
  Menu,
  Moon,
  Rocket,
  Settings,
  Sparkles,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { LeadFlowCampaignsView } from '../components/leadflow/LeadFlowCampaignsView';
import { LeadFlowDashboardView } from '../components/leadflow/LeadFlowDashboardView';
import { LeadFlowLandingView } from '../components/leadflow/LeadFlowLandingView';
import { LeadFlowLeadsView } from '../components/leadflow/LeadFlowLeadsView';
import { LeadFlowSettingsView } from '../components/leadflow/LeadFlowSettingsView';
import { INITIAL_LEADFLOW_STATE, LEADFLOW_PLANS } from '../data/leadflowDefaults';
import { loadLeadFlowState, saveLeadFlowState } from '../services/leadflowService';
import type {
  ActivityLogEntry,
  LeadFlowCampaign,
  LeadFlowPlanId,
  LeadFlowTab,
  LeadFlowWebhooks,
  LeadFlowWorkspaceState,
  LeadRecord,
} from '../types/leadflow';

const NAV_ITEMS: Array<{ id: LeadFlowTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'landing', label: 'Landing & Pricing', icon: Rocket },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leads', label: 'Lead Finder', icon: Users },
  { id: 'campaigns', label: 'AI Studio', icon: Sparkles },
  { id: 'settings', label: 'Settings & Billing', icon: Settings },
];

export function LeadFlowPage() {
  const [workspace, setWorkspace] = useState<LeadFlowWorkspaceState>(() => loadLeadFlowState());
  const [activeTab, setActiveTab] = useState<LeadFlowTab>('landing');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>(() =>
    loadLeadFlowState().leads.filter((l) => l.status === 'New').map((l) => l.id),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sync Tailwind .dark class on <html> while LeadFlow AI is open; restore dark on unmount for GrowBizAI
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [workspace.theme]);

  useEffect(() => {
    saveLeadFlowState(workspace);
  }, [workspace]);

  const activePlan =
    LEADFLOW_PLANS.find((p) => p.id === workspace.activePlanId) ?? LEADFLOW_PLANS[0];
  const activeCampaign =
    workspace.campaigns.find((c) => c.id === workspace.activeCampaignId) ??
    workspace.campaigns[0];

  const appendActivity = (
    prev: LeadFlowWorkspaceState,
    entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>,
  ): ActivityLogEntry[] => [
    {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...prev.activities,
  ];

  const handleToggleTheme = () => {
    setWorkspace((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleSelectPlan = (planId: LeadFlowPlanId) => {
    const nextPlan = LEADFLOW_PLANS.find((p) => p.id === planId) ?? LEADFLOW_PLANS[0];
    setWorkspace((prev) => ({
      ...prev,
      activePlanId: planId,
      activities: appendActivity(prev, {
        type: 'plan',
        title: `Upgraded workspace to ${nextPlan.name} Plan ($${nextPlan.priceMonthly}/mo)`,
        detail: `Monthly limits updated to ${nextPlan.leadsLimit.toLocaleString()} leads`,
      }),
    }));
    setActiveTab('dashboard');
  };

  const handleAddLeads = (newLeads: LeadRecord[], sourceLabel: string) => {
    setWorkspace((prev) => ({
      ...prev,
      leads: [...newLeads, ...prev.leads],
      usage: {
        ...prev.usage,
        leadsUsed: prev.usage.leadsUsed + newLeads.length,
      },
      activities: appendActivity(prev, {
        type: 'import',
        title: `Added ${newLeads.length} B2B leads via ${sourceLabel}`,
        detail: `${newLeads[0]?.industry ?? 'B2B'} prospects queued for Gemini personalization`,
      }),
    }));
    setSelectedLeadIds((prev) => [...newLeads.map((l) => l.id), ...prev]);
  };

  const handleDeleteLead = (leadId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      leads: prev.leads.filter((l) => l.id !== leadId),
    }));
    setSelectedLeadIds((prev) => prev.filter((id) => id !== leadId));
  };

  const handleToggleSelectLead = (leadId: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId],
    );
  };

  const handleSelectAllVisible = (visibleIds: string[]) => {
    const allSelected = visibleIds.every((id) => selectedLeadIds.includes(id));
    if (allSelected) {
      setSelectedLeadIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedLeadIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleUpdateCampaign = (patch: Partial<LeadFlowCampaign>) => {
    setWorkspace((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === activeCampaign.id
          ? { ...c, ...patch, updatedAt: new Date().toISOString() }
          : c,
      ),
    }));
  };

  const handleSaveGeneratedEmail = (
    leadId: string,
    generated: { icebreaker: string; subject: string; body: string },
    campaignId: string,
  ) => {
    setWorkspace((prev) => {
      const target = prev.leads.find((l) => l.id === leadId);
      const wasGeneratedBefore = Boolean(target?.emailBody);
      return {
        ...prev,
        leads: prev.leads.map((l) =>
          l.id === leadId
            ? {
                ...l,
                icebreaker: generated.icebreaker,
                emailSubject: generated.subject,
                emailBody: generated.body,
                campaignId,
                status: l.status === 'Sent' ? 'Sent' : 'AI Ready',
              }
            : l,
        ),
        usage: {
          ...prev.usage,
          emailsGenerated: wasGeneratedBefore
            ? prev.usage.emailsGenerated
            : prev.usage.emailsGenerated + 1,
        },
        activities: wasGeneratedBefore
          ? prev.activities
          : appendActivity(prev, {
              type: 'ai',
              title: `Gemini personalized cold email for ${target?.name ?? 'prospect'}`,
              detail: `${target?.company ?? 'Account'} · Subject: ${generated.subject}`,
            }),
      };
    });
  };

  const handleMarkLeadsSent = (leadIds: string[], mode: 'n8n' | 'demo') => {
    const sentTime = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        leadIds.includes(l.id) ? { ...l, status: 'Sent', sentAt: sentTime } : l,
      ),
      usage: {
        ...prev.usage,
        emailsSent: prev.usage.emailsSent + leadIds.length,
      },
      activities: appendActivity(prev, {
        type: 'webhook',
        title:
          mode === 'n8n'
            ? `Triggered n8n Outreach Webhook for ${leadIds.length} lead(s)`
            : `Marked ${leadIds.length} outreach email(s) as Sent (Demo Mode)`,
        detail: `Campaign: ${activeCampaign.name}`,
      }),
    }));
  };

  const handleSaveWebhooks = (next: LeadFlowWebhooks) => {
    setWorkspace((prev) => ({
      ...prev,
      webhooks: next,
      activities: appendActivity(prev, {
        type: 'webhook',
        title: 'Updated n8n workflow webhook URLs',
        detail: 'Saved Lead Scraper and Email Outreach endpoints',
      }),
    }));
  };

  const handleResetWorkspace = () => {
    setWorkspace(INITIAL_LEADFLOW_STATE);
    setSelectedLeadIds(
      INITIAL_LEADFLOW_STATE.leads.filter((l) => l.status === 'New').map((l) => l.id),
    );
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div
      className={`${
        workspace.theme === 'dark' ? 'dark' : ''
      } min-h-screen flex bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <p className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  LeadFlow AI
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                  by GrowBizAI
                </p>
              </div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="LeadFlow AI sections">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-zinc-800">
          <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">{activePlan.name}</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {workspace.usage.leadsUsed}/{activePlan.leadsLimit}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Leads quota used this cycle
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('landing')}
              className="w-full py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/70 rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
            >
              Upgrade Tier
            </button>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to GrowBizAI
          </Link>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle workspace menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                LeadFlow AI
              </span>
              <span className="text-slate-400 dark:text-zinc-600">/</span>
              <span className="text-slate-600 dark:text-zinc-400 truncate">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={workspace.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap"
            >
              {workspace.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'campaigns' ? 'leads' : 'campaigns')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {activeTab === 'campaigns' ? 'Find Leads' : 'AI Studio'}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 dark:text-zinc-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to GrowBizAI
            </Link>
          </div>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'landing' && (
            <LeadFlowLandingView
              activePlanId={workspace.activePlanId}
              onSelectPlan={handleSelectPlan}
              onLaunchApp={() => setActiveTab('dashboard')}
            />
          )}

          {activeTab === 'dashboard' && (
            <LeadFlowDashboardView
              activePlan={activePlan}
              leads={workspace.leads}
              usage={workspace.usage}
              activities={workspace.activities}
              onUpgradeClick={() => setActiveTab('landing')}
              onGoToLeads={() => setActiveTab('leads')}
              onGoToCampaigns={() => setActiveTab('campaigns')}
            />
          )}

          {activeTab === 'leads' && (
            <LeadFlowLeadsView
              leads={workspace.leads}
              selectedLeadIds={selectedLeadIds}
              activePlan={activePlan}
              leadsUsed={workspace.usage.leadsUsed}
              scraperWebhookUrl={workspace.webhooks.n8n_scraper_webhook}
              onToggleSelectLead={handleToggleSelectLead}
              onSelectAllVisible={handleSelectAllVisible}
              onAddLeads={handleAddLeads}
              onDeleteLead={handleDeleteLead}
              onSendSelectedToStudio={() => setActiveTab('campaigns')}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'campaigns' && (
            <LeadFlowCampaignsView
              leads={workspace.leads}
              selectedLeadIds={selectedLeadIds}
              activeCampaign={activeCampaign}
              activePlan={activePlan}
              usage={workspace.usage}
              outreachWebhookUrl={workspace.webhooks.n8n_outreach_webhook}
              onToggleSelectLead={handleToggleSelectLead}
              onUpdateCampaign={handleUpdateCampaign}
              onSaveGeneratedEmail={handleSaveGeneratedEmail}
              onMarkLeadsSent={handleMarkLeadsSent}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'settings' && (
            <LeadFlowSettingsView
              webhooks={workspace.webhooks}
              activePlanId={workspace.activePlanId}
              usage={workspace.usage}
              onSaveWebhooks={handleSaveWebhooks}
              onSelectPlan={handleSelectPlan}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>
    </div>
  );
}
