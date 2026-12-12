import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Webhook,
  X,
} from 'lucide-react';
import { createSampleBatchLeads } from '../../data/leadflowDefaults';
import {
  isValidHttpUrl,
  parseLeadsCsv,
  sanitizeExternalUrl,
  triggerN8nScraperWebhook,
} from '../../services/leadflowService';
import type { LeadFlowPlan, LeadRecord, LeadStatus } from '../../types/leadflow';

interface LeadFlowLeadsViewProps {
  leads: LeadRecord[];
  selectedLeadIds: string[];
  activePlan: LeadFlowPlan;
  leadsUsed: number;
  scraperWebhookUrl: string;
  onToggleSelectLead: (id: string) => void;
  onSelectAllVisible: (ids: string[]) => void;
  onAddLeads: (newLeads: LeadRecord[], sourceLabel: string) => void;
  onDeleteLead: (id: string) => void;
  onSendSelectedToStudio: () => void;
  onOpenSettings: () => void;
}

export function LeadFlowLeadsView({
  leads,
  selectedLeadIds,
  activePlan,
  leadsUsed,
  scraperWebhookUrl,
  onToggleSelectLead,
  onSelectAllVisible,
  onAddLeads,
  onDeleteLead,
  onSendSelectedToStudio,
  onOpenSettings,
}: LeadFlowLeadsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [industry, setIndustry] = useState('Real Estate');
  const [jobTitle, setJobTitle] = useState('Founder');
  const [location, setLocation] = useState('USA');
  const [leadCount, setLeadCount] = useState(5);

  const [scraping, setScraping] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeadStatus>('ALL');
  const [previewLead, setPreviewLead] = useState<LeadRecord | null>(null);

  const remainingLeadQuota = Math.max(0, activePlan.leadsLimit - leadsUsed);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesStatus = statusFilter === 'ALL' || lead.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.company.toLowerCase().includes(q) ||
        lead.role.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.industry.toLowerCase().includes(q) ||
        lead.location.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, statusFilter]);

  const allVisibleSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedLeadIds.includes(l.id));

  const handleFetchViaN8n = async () => {
    setFeedback(null);
    if (remainingLeadQuota <= 0) {
      setFeedback({
        type: 'error',
        text: `Monthly quota reached (${activePlan.leadsLimit} leads on ${activePlan.name}). Upgrade your plan to import more leads.`,
      });
      return;
    }

    if (!isValidHttpUrl(scraperWebhookUrl)) {
      setFeedback({
        type: 'error',
        text: 'No valid n8n Lead Scraper Webhook URL saved yet. Configure it in Settings or click "Load Sample B2B Leads" to test immediately.',
      });
      return;
    }

    setScraping(true);
    try {
      const scraped = await triggerN8nScraperWebhook(scraperWebhookUrl, {
        industry,
        jobTitle,
        location,
        count: Math.min(leadCount, remainingLeadQuota),
      });
      if (scraped.length === 0) {
        setFeedback({
          type: 'error',
          text: 'The n8n webhook succeeded but returned 0 lead objects. Expected JSON array or { leads: [...] }.',
        });
        return;
      }
      onAddLeads(scraped, `n8n scraper (${industry} · ${location})`);
      setFeedback({
        type: 'success',
        text: `Imported ${scraped.length} B2B leads from your n8n scraper workflow.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? `${err.message} (Tip: verify CORS headers on n8n or use "Load Sample B2B Leads" below.)`
            : 'Failed to reach n8n scraper webhook.',
      });
    } finally {
      setScraping(false);
    }
  };

  const handleLoadSampleLeads = () => {
    setFeedback(null);
    if (remainingLeadQuota <= 0) {
      setFeedback({
        type: 'error',
        text: `Monthly quota reached (${activePlan.leadsLimit} leads on ${activePlan.name}). Upgrade your plan to add more leads.`,
      });
      return;
    }
    const batch = createSampleBatchLeads(
      industry,
      jobTitle,
      location,
      Math.min(leadCount, remainingLeadQuota),
    );
    onAddLeads(batch, `Sample B2B batch (${industry} · ${location})`);
    setFeedback({
      type: 'success',
      text: `Loaded ${batch.length} sample B2B leads for ${industry} (${jobTitle}) in ${location}.`,
    });
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (remainingLeadQuota <= 0) {
      setFeedback({
        type: 'error',
        text: `Monthly quota reached (${activePlan.leadsLimit} leads on ${activePlan.name}). Upgrade your plan first.`,
      });
      return;
    }

    const text = await file.text();
    const parsed = parseLeadsCsv(text);
    if (parsed.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Could not parse leads from CSV. Include header columns: Name, Role, Company, Website, Email.',
      });
      return;
    }

    const capped = parsed.slice(0, remainingLeadQuota);
    onAddLeads(capped, `CSV upload (${file.name})`);
    setFeedback({
      type: 'success',
      text:
        capped.length < parsed.length
          ? `Imported ${capped.length} of ${parsed.length} leads (capped by remaining ${activePlan.name} quota).`
          : `Imported ${capped.length} leads from ${file.name}.`,
    });
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'Name,Role,Company,Website,Email,Industry,Location',
      'Rachel Alvarez,Founder,Crestline Dental Care,https://crestlinedental.example.com,rachel@crestlinedental.example.com,Dental Clinics,Miami USA',
      'Owen Patel,VP Marketing,Kinetix E-Commerce,https://kinetixecom.example.com,owen@kinetixecom.example.com,E-commerce,Toronto CA',
      'Nadia Karim,Managing Partner,Metro Horizon Realty,https://metrohorizon.example.com,nadia@metrohorizon.example.com,Real Estate,Dhaka',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'leadflow_sample_b2b_leads.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Automated Lead Search + CSV Import */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Automated Lead Search Box */}
        <section className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Automated Lead Finder
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                Trigger your n8n scraper workflow or generate sample B2B leads instantly.
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-zinc-400">
              {remainingLeadQuota.toLocaleString()} lead credits remaining
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="lf-industry"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Target Industry
              </label>
              <input
                id="lf-industry"
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Real Estate, Dental Clinics"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="lf-title"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Job Title
              </label>
              <input
                id="lf-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="CEO, Founder"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="lf-location"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Location
              </label>
              <input
                id="lf-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="USA, UK, Dhaka"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="lf-count"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Lead Count
              </label>
              <input
                id="lf-count"
                type="number"
                min={1}
                max={25}
                value={leadCount}
                onChange={(e) => setLeadCount(Math.max(1, Math.min(25, Number(e.target.value) || 5)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleFetchViaN8n()}
              disabled={scraping}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Webhook className="w-3.5 h-3.5" />
              {scraping ? 'Fetching from n8n...' : 'Fetch Leads via n8n'}
            </button>

            <button
              type="button"
              onClick={handleLoadSampleLeads}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5" />
              Load Sample B2B Leads
            </button>

            {!isValidHttpUrl(scraperWebhookUrl) && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 underline"
              >
                Configure n8n Scraper Webhook
              </button>
            )}
          </div>
        </section>

        {/* CSV Upload Card */}
        <section className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                CSV Import
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">
              Upload a <code className="font-mono">.csv</code> file with columns:{' '}
              <span className="text-slate-800 dark:text-zinc-200">
                Name, Role, Company, Website, Email
              </span>
              .
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleCsvUpload(e)}
            className="hidden"
          />

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-zinc-100 border border-dashed border-slate-300 dark:border-zinc-700 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-zinc-800/60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-500" />
              Upload .csv Prospect List
            </button>

            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV Template
            </button>
          </div>
        </section>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Interactive Leads Table */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, company, role, email..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
              {(['ALL', 'New', 'AI Ready', 'Sent'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-zinc-400">
              {selectedLeadIds.length} selected
            </span>
            <button
              type="button"
              onClick={onSendSelectedToStudio}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Personalize in AI Studio
            </button>
          </div>
        </div>

        {filteredLeads.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Users className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">
              No matching leads found
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Adjust your search filter, upload a CSV, or click &ldquo;Load Sample B2B Leads&rdquo;.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400 bg-slate-50/70 dark:bg-zinc-950/60">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible leads"
                      checked={allVisibleSelected}
                      onChange={() => onSelectAllVisible(filteredLeads.map((l) => l.id))}
                      className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600"
                    />
                  </th>
                  <th className="py-3 px-4 font-medium">Lead</th>
                  <th className="py-3 px-4 font-medium">Company &amp; Website</th>
                  <th className="py-3 px-4 font-medium">Segment</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-sm">
                {filteredLeads.map((lead) => {
                  const checked = selectedLeadIds.includes(lead.id);
                  const safeSite = sanitizeExternalUrl(lead.website);

                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.name}`}
                          checked={checked}
                          onChange={() => onToggleSelectLead(lead.id)}
                          className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">{lead.name}</p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {lead.role} · {lead.email || 'No email'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800 dark:text-zinc-200 font-medium">
                          {lead.company}
                        </p>
                        {safeSite ? (
                          <a
                            href={safeSite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {safeSite.replace(/^https?:\/\//, '')}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-zinc-400">
                        {lead.industry} · {lead.location}
                      </td>
                      <td className="py-3 px-4">
                        {lead.status === 'Sent' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <Send className="w-3.5 h-3.5" />
                            Sent
                          </span>
                        ) : lead.status === 'AI Ready' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            AI Ready
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                            New
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewLead(lead)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview Email
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLead(lead.id)}
                            aria-label={`Delete ${lead.name}`}
                            className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md transition-colors"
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
      </section>

      {/* Preview Email Modal */}
      {previewLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-email-title"
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3
                  id="preview-email-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-white"
                >
                  {previewLead.name} · {previewLead.company}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {previewLead.role} · {previewLead.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLead(null)}
                aria-label="Close email preview"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {previewLead.emailBody ? (
                <>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                      AI Icebreaker
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg p-3 leading-relaxed">
                      {previewLead.icebreaker}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                      Subject Line
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {previewLead.emailSubject}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                      Email Body
                    </p>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg p-4 leading-relaxed">
                      {previewLead.emailBody}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <Sparkles className="w-6 h-6 text-indigo-500 mx-auto" />
                  <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                    No AI email generated for this lead yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Select this lead and run Gemini personalization in the AI Campaigns Studio.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPreviewLead(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedLeadIds.includes(previewLead.id)) {
                      onToggleSelectLead(previewLead.id);
                    }
                    setPreviewLead(null);
                    onSendSelectedToStudio();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  Edit in AI Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
