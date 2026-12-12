import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  AudioWaveform,
  Bot,
  CheckCircle2,
  CreditCard,
  FileAudio,
  LayoutDashboard,
  Lock,
  Menu,
  Phone,
  PhoneCall,
  Rocket,
  Sparkles,
  X,
} from 'lucide-react';
import { VoxFlowBillingView } from '../components/voxflow/VoxFlowBillingView';
import { VoxFlowBuilderView } from '../components/voxflow/VoxFlowBuilderView';
import { VoxFlowLandingView } from '../components/voxflow/VoxFlowLandingView';
import { VoxFlowLogsView } from '../components/voxflow/VoxFlowLogsView';
import { VoxFlowNumbersView } from '../components/voxflow/VoxFlowNumbersView';
import { VoxFlowOverviewView } from '../components/voxflow/VoxFlowOverviewView';
import { VoxFlowSimulatorView } from '../components/voxflow/VoxFlowSimulatorView';
import { VOXFLOW_PLANS } from '../data/voxflowDefaults';
import { loadVoxFlowState, saveVoxFlowState } from '../services/voxflowService';
import type {
  VoxFlowAgent,
  VoxFlowBillingCycle,
  VoxFlowCallLog,
  VoxFlowPhoneNumber,
  VoxFlowPlan,
  VoxFlowTab,
  VoxFlowWorkspaceState,
} from '../types/voxflow';

const NAV_ITEMS: Array<{ id: VoxFlowTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'landing', label: 'Overview & Pricing', icon: Rocket },
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'builder', label: 'Voice Agents Builder', icon: Bot },
  { id: 'simulator', label: 'Live Call Simulator', icon: PhoneCall },
  { id: 'logs', label: 'Call Logs & Recordings', icon: FileAudio },
  { id: 'numbers', label: 'Phone Numbers', icon: Phone },
  { id: 'billing', label: 'Billing / Usage', icon: CreditCard },
];

export function VoxFlowPage() {
  const [workspace, setWorkspace] = useState<VoxFlowWorkspaceState>(() =>
    loadVoxFlowState(),
  );
  const [activeTab, setActiveTab] = useState<VoxFlowTab>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simulatorAgentId, setSimulatorAgentId] = useState<string>(
    () => loadVoxFlowState().agents[0]?.id ?? '',
  );

  const [checkoutPlan, setCheckoutPlan] = useState<VoxFlowPlan | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const [paywallPrompt, setPaywallPrompt] = useState<{
    featureLabel: string;
    requiredPlan: 'growth' | 'enterprise';
  } | null>(null);

  useEffect(() => {
    saveVoxFlowState(workspace);
  }, [workspace]);

  const activePlan =
    VOXFLOW_PLANS.find((p) => p.id === workspace.activePlanId) ?? VOXFLOW_PLANS[0];
  const remainingMinutes = Math.max(0, activePlan.includedMinutes - workspace.minutesUsed);
  const usagePct = Math.min(
    100,
    Math.round((workspace.minutesUsed / activePlan.includedMinutes) * 100),
  );

  const handleChangeCycle = (billingCycle: VoxFlowBillingCycle) => {
    setWorkspace((prev) => ({ ...prev, billingCycle }));
  };

  const handleOpenCheckout = (plan: VoxFlowPlan) => {
    setCheckoutPlan(plan);
    setCheckoutSuccess(false);
  };

  const handleConfirmCheckout = () => {
    if (!checkoutPlan) return;
    setWorkspace((prev) => ({
      ...prev,
      activePlanId: checkoutPlan.id,
    }));
    setCheckoutSuccess(true);
  };

  const handleTriggerPaywall = (
    featureLabel: string,
    requiredPlan: 'growth' | 'enterprise' = 'growth',
  ) => {
    setPaywallPrompt({ featureLabel, requiredPlan });
  };

  const handleSaveAgent = (updated: VoxFlowAgent) => {
    setWorkspace((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === updated.id ? updated : a)),
    }));
  };

  const handleCreateAgent = (created: VoxFlowAgent) => {
    setWorkspace((prev) => ({
      ...prev,
      agents: [...prev.agents, created],
    }));
  };

  const handleCallCompleted = (log: VoxFlowCallLog, minutesCharged: number) => {
    setWorkspace((prev) => ({
      ...prev,
      minutesUsed: prev.minutesUsed + minutesCharged,
      callLogs: [log, ...prev.callLogs],
    }));
  };

  const handleAssignNumberAgent = (numberId: string, agentId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      phoneNumbers: prev.phoneNumbers.map((num) =>
        num.id === numberId ? { ...num, assignedAgentId: agentId } : num,
      ),
    }));
  };

  const handleProvisionNumber = (newNumber: VoxFlowPhoneNumber) => {
    setWorkspace((prev) => ({
      ...prev,
      phoneNumbers: [...prev.phoneNumbers, newNumber],
    }));
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="w-8 h-8 rounded-lg bg-[#6366F1] flex items-center justify-center text-white shrink-0">
            <AudioWaveform className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold text-white tracking-tight whitespace-nowrap">
            VoxFlow AI
          </span>
        </div>

        <nav className="space-y-1" aria-label="VoxFlow AI workspace navigation">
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
                    ? 'bg-[#6366F1]/20 text-white border border-[#6366F1]/50'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#10B981]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-800">
        {/* Live Minute Balance Tracker */}
        <div className="p-3 rounded-xl bg-[#111827] border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">{activePlan.name}</span>
            <span className="font-mono tabular-nums text-[#10B981]">
              {remainingMinutes}/{activePlan.includedMinutes}m
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#090D16] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#6366F1] to-[#10B981]"
              style={{ width: `${usagePct}%` }}
            />
          </div>
          {activePlan.id === 'starter' && (
            <button
              type="button"
              onClick={() => handleOpenCheckout(VOXFLOW_PLANS[1])}
              className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors"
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
    VOXFLOW_PLANS.find((p) => p.id === (paywallPrompt?.requiredPlan ?? 'growth')) ??
    VOXFLOW_PLANS[1];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-200 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#090D16] sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#090D16] border-r border-slate-800 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#090D16]/95 backdrop-blur border-b border-slate-800 px-4 sm:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg bg-[#111827] border border-slate-800 text-slate-300 hover:text-white"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <p className="text-xs text-slate-400">
                VoxFlow AI /{' '}
                <span className="text-white font-medium">
                  {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="text-slate-400">Voice Minutes:</span>
                <span className="font-semibold text-[#10B981]">
                  {remainingMinutes}/{activePlan.includedMinutes} mins left
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('simulator')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#090D16] font-semibold transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Simulate Call</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'landing' && (
              <VoxFlowLandingView
                activePlanId={workspace.activePlanId}
                billingCycle={workspace.billingCycle}
                agents={workspace.agents}
                onChangeCycle={handleChangeCycle}
                onSelectPlan={handleOpenCheckout}
                onOpenSimulator={(agentId) => {
                  if (agentId) setSimulatorAgentId(agentId);
                  setActiveTab('simulator');
                }}
                onOpenBuilder={() => setActiveTab('builder')}
              />
            )}

            {activeTab === 'overview' && (
              <VoxFlowOverviewView
                activePlan={activePlan}
                minutesUsed={workspace.minutesUsed}
                agents={workspace.agents}
                callLogs={workspace.callLogs}
                onStartCallWithAgent={(agentId) => {
                  setSimulatorAgentId(agentId);
                  setActiveTab('simulator');
                }}
                onOpenBuilder={() => setActiveTab('builder')}
                onOpenLogs={() => setActiveTab('logs')}
              />
            )}

            {activeTab === 'builder' && (
              <VoxFlowBuilderView
                agents={workspace.agents}
                activePlan={activePlan}
                onSaveAgent={handleSaveAgent}
                onCreateAgent={handleCreateAgent}
                onLaunchSimulator={(agentId) => {
                  setSimulatorAgentId(agentId);
                  setActiveTab('simulator');
                }}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'simulator' && (
              <VoxFlowSimulatorView
                agents={workspace.agents}
                initialAgentId={simulatorAgentId}
                onCallCompleted={handleCallCompleted}
              />
            )}

            {activeTab === 'logs' && (
              <VoxFlowLogsView callLogs={workspace.callLogs} />
            )}

            {activeTab === 'numbers' && (
              <VoxFlowNumbersView
                phoneNumbers={workspace.phoneNumbers}
                agents={workspace.agents}
                activePlan={activePlan}
                onAssignAgent={handleAssignNumberAgent}
                onProvisionNumber={handleProvisionNumber}
                onTriggerPaywall={handleTriggerPaywall}
              />
            )}

            {activeTab === 'billing' && (
              <VoxFlowBillingView
                activePlan={activePlan}
                activePlanId={workspace.activePlanId}
                billingCycle={workspace.billingCycle}
                minutesUsed={workspace.minutesUsed}
                onChangeCycle={handleChangeCycle}
                onSelectPlan={handleOpenCheckout}
              />
            )}
          </div>
        </main>
      </div>

      {/* Subscribe / Upgrade Plan Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111827] border border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#10B981]">VoxFlow AI Billing</p>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  {checkoutSuccess ? 'Plan Activated' : `Subscribe to ${checkoutPlan.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkoutSuccess ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#090D16] border border-[#10B981]/40 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-200 space-y-1">
                    <p className="font-semibold text-white">
                      {checkoutPlan.name} plan is now active.
                    </p>
                    <p>
                      You now have {checkoutPlan.includedMinutes.toLocaleString()} monthly voice
                      minutes ({checkoutPlan.extraMinuteRate}) and up to{' '}
                      {checkoutPlan.concurrentCalls} concurrent calls.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white"
                >
                  Return to Workspace
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#090D16] border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Selected Tier</span>
                    <span className="font-semibold text-white">{checkoutPlan.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Included Minutes</span>
                    <span className="font-mono text-[#10B981]">
                      {checkoutPlan.includedMinutes.toLocaleString()} mins/mo
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Overage Rate</span>
                    <span className="font-mono text-slate-200">{checkoutPlan.extraMinuteRate}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-sm font-bold text-white">
                    <span>Monthly Total ({workspace.billingCycle})</span>
                    <span className="font-mono tabular-nums">
                      $
                      {workspace.billingCycle === 'yearly'
                        ? checkoutPlan.yearlyPrice
                        : checkoutPlan.monthlyPrice}
                      /mo
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCheckoutPlan(null)}
                    className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#090D16] border border-slate-700 text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCheckout}
                    className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white"
                  >
                    Confirm Subscription
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Paywall Enforcement Modal ("Upgrade to Growth / Enterprise") */}
      {paywallPrompt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111827] border border-[#6366F1]/60 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#6366F1]/20 border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#10B981]">Plan Limit Reached</p>
                  <h3 className="font-display text-lg font-bold text-white">
                    Upgrade to {recommendedPaywallPlan.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaywallPrompt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close paywall"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              <span className="font-semibold text-white">{paywallPrompt.featureLabel}</span> is
              unlocked on the{' '}
              <span className="text-[#10B981] font-semibold">{recommendedPaywallPlan.name}</span>{' '}
              plan ($
              {workspace.billingCycle === 'yearly'
                ? recommendedPaywallPlan.yearlyPrice
                : recommendedPaywallPlan.monthlyPrice}
              /mo).
            </p>

            <div className="p-3.5 rounded-xl bg-[#090D16] border border-slate-800 space-y-1.5 text-xs text-slate-300">
              {recommendedPaywallPlan.features.slice(0, 4).map((feat) => (
                <div key={feat} className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPaywallPrompt(null)}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#090D16] border border-slate-700 text-slate-300 hover:text-white"
              >
                Stay on {activePlan.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaywallPrompt(null);
                  handleOpenCheckout(recommendedPaywallPlan);
                }}
                className="flex-1 py-2.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white"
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
