import { Activity, ArrowUpRight, Mail, Send, Sparkles, TrendingUp, Users } from 'lucide-react';
import type {
  ActivityLogEntry,
  LeadFlowPlan,
  LeadFlowUsage,
  LeadRecord,
} from '../../types/leadflow';

interface LeadFlowDashboardViewProps {
  activePlan: LeadFlowPlan;
  leads: LeadRecord[];
  usage: LeadFlowUsage;
  activities: ActivityLogEntry[];
  onUpgradeClick: () => void;
  onGoToLeads: () => void;
  onGoToCampaigns: () => void;
}

export function LeadFlowDashboardView({
  activePlan,
  leads,
  usage,
  activities,
  onUpgradeClick,
  onGoToLeads,
  onGoToCampaigns,
}: LeadFlowDashboardViewProps) {
  const leadsPct = Math.min(100, Math.round((usage.leadsUsed / Math.max(1, activePlan.leadsLimit)) * 100));
  const emailsUnlimited = activePlan.emailsLimit < 0;
  const emailsPct = emailsUnlimited
    ? 18
    : Math.min(100, Math.round((usage.emailsSent / Math.max(1, activePlan.emailsLimit)) * 100));

  const aiGeneratedCount = Math.max(
    usage.emailsGenerated,
    leads.filter((l) => Boolean(l.emailBody)).length,
  );
  const sentCount = Math.max(
    usage.emailsSent,
    leads.filter((l) => l.status === 'Sent').length,
  );
  const estimatedReplyRate =
    sentCount === 0
      ? '0.0%'
      : `${Math.min(28.4, 14.2 + (aiGeneratedCount / Math.max(1, leads.length)) * 6.5).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      {/* Subscription & Usage Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Active Subscription
              </span>
              <span aria-hidden="true">·</span>
              <span>Monthly Quota</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {activePlan.name} Plan{' '}
              <span className="font-mono tabular-nums text-sm font-medium text-slate-500 dark:text-zinc-400">
                ({activePlan.leadsLimit.toLocaleString()} leads limit)
              </span>
            </h2>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-2xl">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-zinc-300">Leads Used</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                  {usage.leadsUsed.toLocaleString()} / {activePlan.leadsLimit.toLocaleString()}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all"
                  style={{ width: `${leadsPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-zinc-300">Emails Sent</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                  {usage.emailsSent.toLocaleString()} /{' '}
                  {emailsUnlimited ? 'Unlimited' : activePlan.emailsLimit.toLocaleString()}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${emailsPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onUpgradeClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
            >
              Upgrade Plan
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* KPI Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Total Leads Found</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {leads.length.toLocaleString()}
          </p>
          <button
            type="button"
            onClick={onGoToLeads}
            className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Open Lead Finder →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>AI Emails Generated</span>
            <Sparkles className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {aiGeneratedCount.toLocaleString()}
          </p>
          <button
            type="button"
            onClick={onGoToCampaigns}
            className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Personalize More →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Emails Sent</span>
            <Send className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
            {sentCount.toLocaleString()}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
            Dispatched via n8n outreach
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Estimated Reply Rate</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {estimatedReplyRate}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
            Projected from personalized icebreakers
          </p>
        </div>
      </section>

      {/* Recent Activity Log */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity Log
            </h3>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-zinc-400">
            {activities.length} events
          </span>
        </div>

        {activities.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Mail className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              No activity recorded yet. Import leads or run a Gemini AI personalization batch.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {activities.slice(0, 12).map((act) => (
              <div
                key={act.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{act.title}</p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{act.detail}</p>
                </div>
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-zinc-400 shrink-0">
                  {new Date(act.timestamp).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
