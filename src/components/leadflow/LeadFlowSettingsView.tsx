import { useState, type FormEvent } from 'react';
import { Check, CheckCircle2, CreditCard, RotateCcw, Webhook } from 'lucide-react';
import { LEADFLOW_PLANS } from '../../data/leadflowDefaults';
import { isValidHttpUrl, testN8nWebhookConnection } from '../../services/leadflowService';
import type { LeadFlowPlanId, LeadFlowUsage, LeadFlowWebhooks } from '../../types/leadflow';

interface LeadFlowSettingsViewProps {
  webhooks: LeadFlowWebhooks;
  activePlanId: LeadFlowPlanId;
  usage: LeadFlowUsage;
  onSaveWebhooks: (next: LeadFlowWebhooks) => void;
  onSelectPlan: (planId: LeadFlowPlanId) => void;
  onResetWorkspace: () => void;
}

export function LeadFlowSettingsView({
  webhooks,
  activePlanId,
  usage,
  onSaveWebhooks,
  onSelectPlan,
  onResetWorkspace,
}: LeadFlowSettingsViewProps) {
  const [scraperUrl, setScraperUrl] = useState(webhooks.n8n_scraper_webhook);
  const [outreachUrl, setOutreachUrl] = useState(webhooks.n8n_outreach_webhook);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [testState, setTestState] = useState<{
    target: 'scraper' | 'outreach' | null;
    loading: boolean;
    result: { ok: boolean; text: string } | null;
  }>({ target: null, loading: false, result: null });

  const activePlan =
    LEADFLOW_PLANS.find((p) => p.id === activePlanId) ?? LEADFLOW_PLANS[0];

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setSavedBanner(null);
    setTestState({ target: null, loading: false, result: null });

    if (scraperUrl.trim() && !isValidHttpUrl(scraperUrl)) {
      setTestState({
        target: 'scraper',
        loading: false,
        result: { ok: false, text: 'Scraper Webhook URL must start with http:// or https://.' },
      });
      return;
    }
    if (outreachUrl.trim() && !isValidHttpUrl(outreachUrl)) {
      setTestState({
        target: 'outreach',
        loading: false,
        result: { ok: false, text: 'Outreach Webhook URL must start with http:// or https://.' },
      });
      return;
    }

    onSaveWebhooks({
      n8n_scraper_webhook: scraperUrl.trim(),
      n8n_outreach_webhook: outreachUrl.trim(),
    });
    setSavedBanner('Webhook configuration saved to browser storage.');
  };

  const handleTest = async (target: 'scraper' | 'outreach') => {
    const url = target === 'scraper' ? scraperUrl : outreachUrl;
    setSavedBanner(null);
    setTestState({ target, loading: true, result: null });
    try {
      const res = await testN8nWebhookConnection(url, target);
      setTestState({
        target,
        loading: false,
        result: {
          ok: true,
          text: `${target === 'scraper' ? 'Scraper' : 'Outreach'} webhook reachable · HTTP ${res.status} (${res.latencyMs}ms).`,
        },
      });
    } catch (err) {
      setTestState({
        target,
        loading: false,
        result: {
          ok: false,
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach webhook URL.',
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* n8n Webhook Integrations */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6">
        <div className="flex items-center gap-2 mb-1">
          <Webhook className="w-4 h-4 text-indigo-500" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            n8n Workflow Integrations
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-zinc-400 mb-6">
          Connect your self-hosted or cloud n8n webhook triggers for automated lead scraping and
          cold email dispatch.
        </p>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label
              htmlFor="n8n-scraper-url"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              n8n Lead Scraper Webhook URL (n8n_scraper_webhook)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="n8n-scraper-url"
                type="url"
                value={scraperUrl}
                onChange={(e) => setScraperUrl(e.target.value)}
                placeholder="https://your-n8n.example.com/webhook/leadflow-scraper"
                className="flex-1 px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                disabled={testState.loading}
                onClick={() => void handleTest('scraper')}
                className="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-lg whitespace-nowrap shrink-0"
              >
                {testState.loading && testState.target === 'scraper'
                  ? 'Testing...'
                  : 'Test Connection'}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="n8n-outreach-url"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              n8n Email Outreach Webhook URL (n8n_outreach_webhook)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="n8n-outreach-url"
                type="url"
                value={outreachUrl}
                onChange={(e) => setOutreachUrl(e.target.value)}
                placeholder="https://your-n8n.example.com/webhook/leadflow-outreach"
                className="flex-1 px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                disabled={testState.loading}
                onClick={() => void handleTest('outreach')}
                className="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-lg whitespace-nowrap shrink-0"
              >
                {testState.loading && testState.target === 'outreach'
                  ? 'Testing...'
                  : 'Test Connection'}
              </button>
            </div>
          </div>

          {testState.result && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                testState.result.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
              }`}
            >
              {testState.result.text}
            </div>
          )}

          {savedBanner && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-rose-500 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Sample Workspace Data
            </button>

            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
            >
              Save Webhook URLs
            </button>
          </div>
        </form>
      </section>

      {/* Plan Management */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-500" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Subscription &amp; Billing Tier
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
              Active Tier: <strong className="text-indigo-600 dark:text-indigo-400">{activePlan.name}</strong> ·{' '}
              <span className="font-mono tabular-nums">
                {usage.leadsUsed}/{activePlan.leadsLimit} leads used
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {LEADFLOW_PLANS.map((plan) => {
            const isCurrent = plan.id === activePlanId;
            return (
              <div
                key={plan.id}
                className={`rounded-xl p-5 border flex flex-col justify-between ${
                  isCurrent
                    ? 'border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                    {isCurrent && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    ${plan.priceMonthly}
                    <span className="text-xs font-normal text-slate-500 dark:text-zinc-400">
                      /mo
                    </span>
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-zinc-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => onSelectPlan(plan.id)}
                  className={`mt-5 w-full py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 cursor-default'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : `Switch to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
