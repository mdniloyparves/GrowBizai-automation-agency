import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Webhook,
} from 'lucide-react';
import {
  generateLeadEmailViaServer,
  isValidHttpUrl,
  triggerN8nOutreachWebhook,
} from '../../services/leadflowService';
import type {
  LeadFlowCampaign,
  LeadFlowPlan,
  LeadFlowUsage,
  LeadRecord,
} from '../../types/leadflow';

interface LeadFlowCampaignsViewProps {
  leads: LeadRecord[];
  selectedLeadIds: string[];
  activeCampaign: LeadFlowCampaign;
  activePlan: LeadFlowPlan;
  usage: LeadFlowUsage;
  outreachWebhookUrl: string;
  onToggleSelectLead: (id: string) => void;
  onUpdateCampaign: (patch: Partial<LeadFlowCampaign>) => void;
  onSaveGeneratedEmail: (
    leadId: string,
    generated: { icebreaker: string; subject: string; body: string },
    campaignId: string,
  ) => void;
  onMarkLeadsSent: (leadIds: string[], mode: 'n8n' | 'demo') => void;
  onOpenSettings: () => void;
}

export function LeadFlowCampaignsView({
  leads,
  selectedLeadIds,
  activeCampaign,
  activePlan,
  usage,
  outreachWebhookUrl,
  onToggleSelectLead,
  onUpdateCampaign,
  onSaveGeneratedEmail,
  onMarkLeadsSent,
  onOpenSettings,
}: LeadFlowCampaignsViewProps) {
  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedLeads = leads.filter((l) => selectedLeadIds.includes(l.id));
  const reviewableLeads = leads.filter((l) => Boolean(l.emailBody));
  const readyToSendLeads = reviewableLeads.filter((l) => l.status !== 'Sent');

  const emailLimit = activePlan.emailsLimit;
  const remainingEmailQuota =
    emailLimit < 0 ? Number.POSITIVE_INFINITY : Math.max(0, emailLimit - usage.emailsGenerated);

  const handleGenerateBatch = async () => {
    setFeedback(null);
    if (!activeCampaign.offerPitch.trim()) {
      setFeedback({
        type: 'error',
        text: 'Step 1: Enter your Agency / Product Offer Pitch before generating emails.',
      });
      return;
    }
    if (selectedLeads.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Select at least one lead in Step 2 below to generate personalized outreach.',
      });
      return;
    }
    if (remainingEmailQuota < selectedLeads.length) {
      setFeedback({
        type: 'error',
        text: `Your ${activePlan.name} plan has ${remainingEmailQuota} AI email generations left this month. Upgrade your plan or select fewer leads.`,
      });
      return;
    }

    setGenerating(true);
    let successCount = 0;

    try {
      for (let i = 0; i < selectedLeads.length; i += 1) {
        const lead = selectedLeads[i];
        setProgressText(`Gemini 2.5 Flash crafting ${i + 1} of ${selectedLeads.length}: ${lead.name}...`);
        const generated = await generateLeadEmailViaServer({
          offerPitch: activeCampaign.offerPitch,
          tone: activeCampaign.tone,
          lead,
        });
        onSaveGeneratedEmail(lead.id, generated, activeCampaign.id);
        successCount += 1;
      }

      setFeedback({
        type: 'success',
        text: `Generated ${successCount} hyper-personalized cold emails with Google Gemini.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed during Gemini email generation.',
      });
    } finally {
      setGenerating(false);
      setProgressText(null);
    }
  };

  const handleRegenerateOne = async (lead: LeadRecord) => {
    setFeedback(null);
    setGenerating(true);
    setProgressText(`Regenerating copy for ${lead.name}...`);
    try {
      const generated = await generateLeadEmailViaServer({
        offerPitch: activeCampaign.offerPitch,
        tone: activeCampaign.tone,
        lead,
      });
      onSaveGeneratedEmail(lead.id, generated, activeCampaign.id);
      setFeedback({
        type: 'success',
        text: `Updated personalized email for ${lead.name} (${lead.company}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to regenerate email.',
      });
    } finally {
      setGenerating(false);
      setProgressText(null);
    }
  };

  const handleSendViaN8n = async () => {
    setFeedback(null);
    if (readyToSendLeads.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No AI-ready unsent leads available. Generate personalized emails first.',
      });
      return;
    }

    if (!isValidHttpUrl(outreachWebhookUrl)) {
      setFeedback({
        type: 'error',
        text: 'No valid n8n Email Outreach Webhook URL configured. Save your webhook in Settings or use "Mark Sent (Demo Mode)" to test locally.',
      });
      return;
    }

    setSending(true);
    try {
      const result = await triggerN8nOutreachWebhook(outreachWebhookUrl, {
        campaignName: activeCampaign.name,
        offerPitch: activeCampaign.offerPitch,
        leads: readyToSendLeads.map((l) => ({
          id: l.id,
          name: l.name,
          role: l.role,
          company: l.company,
          email: l.email,
          website: l.website,
          icebreaker: l.icebreaker ?? '',
          subject: l.emailSubject ?? '',
          body: l.emailBody ?? '',
        })),
      });

      onMarkLeadsSent(
        readyToSendLeads.map((l) => l.id),
        'n8n',
      );
      setFeedback({
        type: 'success',
        text: `Dispatched ${readyToSendLeads.length} personalized emails to n8n Outreach Webhook (HTTP ${result.status}) and marked them Sent.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send outreach batch to n8n.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Step 1: Offer Setup */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Step 1 · Offer Setup
            </p>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              Define Your Agency or Product Value Proposition
            </h2>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-zinc-400">
            {emailLimit < 0
              ? 'Unlimited AI emails'
              : `${remainingEmailQuota.toLocaleString()} AI generations left`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="lf-campaign-name"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Campaign Name
            </label>
            <input
              id="lf-campaign-name"
              type="text"
              value={activeCampaign.name}
              onChange={(e) => onUpdateCampaign({ name: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="lf-campaign-tone"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Copywriting Tone
            </label>
            <select
              id="lf-campaign-tone"
              value={activeCampaign.tone}
              onChange={(e) => onUpdateCampaign({ tone: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Direct & Consultative">Direct &amp; Consultative</option>
              <option value="Founder-to-Founder Casual">Founder-to-Founder Casual</option>
              <option value="ROI & Metrics Focused">ROI &amp; Metrics Focused</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="lf-offer-pitch"
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
          >
            Agency / Product Pitch *
          </label>
          <textarea
            id="lf-offer-pitch"
            rows={3}
            value={activeCampaign.offerPitch}
            onChange={(e) => onUpdateCampaign({ offerPitch: e.target.value })}
            placeholder="We build 24/7 AI customer support chatbots for real estate agencies to double their booked appointments..."
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </section>

      {/* Step 2: Gemini AI Generation */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Step 2 · Gemini AI Generation
            </p>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              Select Leads &amp; Generate Personalized Icebreakers
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateBatch()}
            disabled={generating || selectedLeads.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Generate Personalized Emails with Gemini ({selectedLeads.length})
          </button>
        </div>

        {progressText && (
          <div className="px-4 py-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{progressText}</span>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-lg border text-xs ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-1">
          {leads.map((lead) => {
            const checked = selectedLeadIds.includes(lead.id);
            return (
              <label
                key={lead.id}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  checked
                    ? 'border-indigo-500/70 bg-indigo-50/60 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleSelectLead(lead.id)}
                  className="mt-1 rounded border-slate-300 dark:border-zinc-700 accent-indigo-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {lead.name}
                    </p>
                    <span
                      className={`text-[10px] font-semibold shrink-0 ${
                        lead.status === 'Sent'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : lead.status === 'AI Ready'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {lead.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                    {lead.role} · {lead.company}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Step 3: Review & Launch */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-zinc-800">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Step 3 · Review &amp; Launch
            </p>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              Edit Copy Inline &amp; Dispatch via n8n
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isValidHttpUrl(outreachWebhookUrl) && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 underline"
              >
                Save n8n Outreach Webhook
              </button>
            )}
            {readyToSendLeads.length > 0 && !isValidHttpUrl(outreachWebhookUrl) && (
              <button
                type="button"
                onClick={() => {
                  onMarkLeadsSent(
                    readyToSendLeads.map((l) => l.id),
                    'demo',
                  );
                  setFeedback({
                    type: 'success',
                    text: `Marked ${readyToSendLeads.length} emails as Sent in Demo Mode.`,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-lg whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Mark Sent (Demo Mode)
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSendViaN8n()}
              disabled={sending || readyToSendLeads.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Webhook className="w-3.5 h-3.5" />
              {sending
                ? 'Sending Payload...'
                : `Send via n8n Outreach (${readyToSendLeads.length})`}
            </button>
          </div>
        </div>

        {reviewableLeads.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Send className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              Select leads in Step 2 and click &ldquo;Generate Personalized Emails with Gemini&rdquo;
              to review and edit emails inline.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {reviewableLeads.map((lead) => (
              <article
                key={lead.id}
                className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {lead.name}
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-zinc-400">
                        {lead.role} · {lead.company}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
                      {lead.email}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold ${
                        lead.status === 'Sent'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      {lead.status === 'Sent' ? 'Sent' : 'AI Ready'}
                    </span>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => void handleRegenerateOne(lead)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 rounded-md"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Regenerate
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                      2-Sentence Custom Icebreaker
                    </label>
                    <textarea
                      rows={2}
                      value={lead.icebreaker ?? ''}
                      onChange={(e) =>
                        onSaveGeneratedEmail(
                          lead.id,
                          {
                            icebreaker: e.target.value,
                            subject: lead.emailSubject ?? '',
                            body: lead.emailBody ?? '',
                          },
                          activeCampaign.id,
                        )
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={lead.emailSubject ?? ''}
                      onChange={(e) =>
                        onSaveGeneratedEmail(
                          lead.id,
                          {
                            icebreaker: lead.icebreaker ?? '',
                            subject: e.target.value,
                            body: lead.emailBody ?? '',
                          },
                          activeCampaign.id,
                        )
                      }
                      className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">
                      Email Body
                    </label>
                    <textarea
                      rows={6}
                      value={lead.emailBody ?? ''}
                      onChange={(e) =>
                        onSaveGeneratedEmail(
                          lead.id,
                          {
                            icebreaker: lead.icebreaker ?? '',
                            subject: lead.emailSubject ?? '',
                            body: e.target.value,
                          },
                          activeCampaign.id,
                        )
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
