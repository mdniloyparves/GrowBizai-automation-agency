import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart2,
  Calculator,
  Check,
  FileDown,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { RoiReportRecord } from '../types/domain';
import { exportRoiSummaryPdf } from '../utils/roiPdfExport';

interface SavedRoiComparisonSectionProps {
  reports: RoiReportRecord[];
  loading: boolean;
  onUpdate: (reportId: string, updates: { title?: string; notes?: string }) => Promise<void>;
  onDelete: (reportId: string) => Promise<void>;
}

function formatSignedUsd(amount: number): string {
  const abs = Math.abs(Math.round(amount)).toLocaleString('en-US');
  return amount >= 0 ? `$${abs}` : `-$${abs}`;
}

export function SavedRoiComparisonSection({
  reports,
  loading,
  onUpdate,
  onDelete,
}: SavedRoiComparisonSectionProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds((prev) => {
      const validIds = new Set(reports.map((r) => r.id));
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length >= 2) return kept.slice(0, 3);
      if (reports.length >= 2 && kept.length === 0) {
        return reports.slice(0, Math.min(3, reports.length)).map((r) => r.id);
      }
      return kept;
    });
  }, [reports]);

  const toggleCompare = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const comparedReports = useMemo(
    () => reports.filter((r) => selectedIds.includes(r.id)),
    [reports, selectedIds],
  );

  const maxMonthlyNet = useMemo(
    () => Math.max(1, ...comparedReports.map((r) => Math.max(0, r.netMonthlySavings))),
    [comparedReports],
  );
  const maxAnnualNet = useMemo(
    () => Math.max(1, ...comparedReports.map((r) => Math.max(0, r.annualNetSavings))),
    [comparedReports],
  );
  const minPayback = useMemo(() => {
    const positive = comparedReports.map((r) => r.paybackDays).filter((d) => d > 0);
    return positive.length > 0 ? Math.min(...positive) : null;
  }, [comparedReports]);

  const startEditing = (report: RoiReportRecord) => {
    setEditingId(report.id);
    setEditTitle(report.title);
    setEditNotes(report.notes ?? '');
  };

  const saveEditing = async (reportId: string) => {
    if (editTitle.trim().length < 2) return;
    setSavingId(reportId);
    try {
      await onUpdate(reportId, { title: editTitle.trim(), notes: editNotes.trim() });
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (reportId: string) => {
    setDeletingId(reportId);
    try {
      await onDelete(reportId);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportPdf = (report: RoiReportRecord) => {
    const postAutomationMonthlyCost = Math.max(
      0,
      report.manualMonthlyCost - report.grossMonthlySavings + report.planMonthlyCost,
    );
    const retainedSharePct =
      report.manualMonthlyCost > 0
        ? Math.min(
            100,
            Math.max(4, Math.round((postAutomationMonthlyCost / report.manualMonthlyCost) * 100)),
          )
        : 20;

    exportRoiSummaryPdf({
      presetId: report.presetId,
      presetLabel: report.presetLabel,
      presetDescription: report.notes || `${report.title} (${report.presetLabel})`,
      planLabel: report.planLabel,
      planShortLabel: report.planLabel,
      planMonthlyCost: report.planMonthlyCost,
      teamSize: report.teamSize,
      weeklyHoursPerPerson: report.weeklyHoursPerPerson,
      hourlyRate: report.hourlyRate,
      automationPct: report.automationPct,
      manualMonthlyHours: report.manualMonthlyHours,
      manualMonthlyCost: report.manualMonthlyCost,
      hoursSavedMonthly: report.hoursSavedMonthly,
      hoursSavedYearly: report.hoursSavedMonthly * 12,
      grossMonthlySavings: report.grossMonthlySavings,
      netMonthlySavings: report.netMonthlySavings,
      annualNetSavings: report.annualNetSavings,
      fteReclaimed: Number((report.hoursSavedMonthly / 160).toFixed(1)),
      roiPercent: report.roiPercent,
      paybackDays: report.paybackDays,
      postAutomationMonthlyCost,
      retainedSharePct,
    });
  };

  return (
    <section id="roi-scenarios" className="space-y-5 pt-4 border-t border-slate-800/70">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#10B981]">Saved ROI Forecasts</p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white mt-0.5">
            ROI Scenarios &amp; Side-by-Side Comparison
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            Select up to 3 saved scenarios from the ROI Calculator to benchmark payback speed and annual net savings.
          </p>
        </div>

        <Link
          to="/#roi-calculator"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap shrink-0"
        >
          <Calculator className="w-3.5 h-3.5 text-[#FBBF24]" />
          New ROI Forecast
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 glass-card rounded-xl animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center">
          <h3 className="font-display text-base font-semibold text-white">
            No Saved ROI Scenarios Yet
          </h3>
          <p className="mt-2 text-xs sm:text-sm text-[#94A3B8] max-w-md mx-auto">
            Model your team’s automation hours in the interactive ROI Calculator on the homepage and
            click Save to Dashboard to compare multiple deployment tiers side by side.
          </p>
          <Link
            to="/#roi-calculator"
            className="inline-flex items-center gap-1.5 mt-5 px-4 py-2.5 text-xs font-semibold btn-primary-glow rounded-lg"
          >
            Open ROI Calculator
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Saved Scenarios List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {reports.map((report) => {
              const isSelected = selectedIds.includes(report.id);
              const isEditing = editingId === report.id;

              return (
                <article
                  key={report.id}
                  className={`rounded-xl p-5 border transition-colors ${
                    isSelected
                      ? 'bg-[#091229] border-[#10B981]/60 shadow-[0_0_24px_-12px_rgba(16,185,129,0.35)]'
                      : 'glass-card border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            maxLength={120}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            aria-label="Edit ROI scenario title"
                            className="w-full px-3 py-1.5 text-xs input-obsidian rounded-lg"
                          />
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Optional stakeholder or implementation notes..."
                            aria-label="Edit ROI scenario notes"
                            className="w-full px-3 py-1.5 text-xs input-obsidian rounded-lg"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingId === report.id || editTitle.trim().length < 2}
                              onClick={() => void saveEditing(report.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold btn-primary-glow rounded-md disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium text-[#94A3B8] hover:text-white"
                            >
                              <X className="w-3 h-3" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-display text-base font-semibold text-white truncate">
                            {report.title}
                          </h3>
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            {report.presetLabel} · {report.planLabel} ·{' '}
                            <span className="font-mono">
                              {report.createdAt.toLocaleDateString('en-US', { dateStyle: 'medium' })}
                            </span>
                          </p>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCompare(report.id)}
                      aria-pressed={isSelected}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                          : 'border-slate-700 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {isSelected ? 'Comparing' : 'Compare'}
                    </button>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-800/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-[11px] text-[#94A3B8]">Net / Mo</p>
                      <p className="font-mono tabular-nums font-bold text-[#FBBF24] mt-0.5">
                        {formatSignedUsd(report.netMonthlySavings)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#94A3B8]">Annual Net</p>
                      <p className="font-mono tabular-nums font-semibold text-white mt-0.5">
                        {formatSignedUsd(report.annualNetSavings)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#94A3B8]">Hours / Mo</p>
                      <p className="font-mono tabular-nums font-semibold text-[#10B981] mt-0.5">
                        {report.hoursSavedMonthly.toLocaleString()} hrs
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#94A3B8]">Payback / ROI</p>
                      <p className="font-mono tabular-nums text-slate-200 mt-0.5">
                        {report.paybackDays}d · {report.roiPercent}%
                      </p>
                    </div>
                  </div>

                  {!isEditing && report.notes && (
                    <p className="mt-3 text-xs text-slate-300 bg-[#060B19]/60 border border-slate-800/80 rounded-lg px-3 py-2">
                      {report.notes}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px] text-slate-400">
                      {report.teamSize} staff · {report.weeklyHoursPerPerson}h/wk · ${report.hourlyRate}/hr · {report.automationPct}% AI
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportPdf(report)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium btn-secondary-glass rounded-md"
                      >
                        <FileDown className="w-3 h-3 text-[#FBBF24]" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditing(report)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium btn-secondary-glass rounded-md"
                      >
                        <Pencil className="w-3 h-3" />
                        Rename
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === report.id}
                        onClick={() => void handleDelete(report.id)}
                        aria-label={`Delete ${report.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#94A3B8] hover:text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Side-by-Side Comparison Matrix */}
          {comparedReports.length >= 2 && (
            <div className="glass-card-navy-gold rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-[#FBBF24]" />
                  <h3 className="font-display text-base font-semibold text-white">
                    Scenario Benchmark ({comparedReports.length} Selected)
                  </h3>
                </div>
                <span className="text-xs text-[#94A3B8]">
                  Normalized against highest projected net return
                </span>
              </div>

              {/* Visual Bar Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#10B981]">Monthly Net Savings</p>
                  {comparedReports.map((r) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((Math.max(0, r.netMonthlySavings) / maxMonthlyNet) * 100),
                    );
                    const isBest = r.netMonthlySavings === maxMonthlyNet && maxMonthlyNet > 0;
                    return (
                      <div key={`m-${r.id}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-200 truncate pr-2">{r.title}</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              isBest ? 'text-[#FBBF24]' : 'text-white'
                            }`}
                          >
                            {formatSignedUsd(r.netMonthlySavings)}/mo
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isBest ? 'bg-[#FBBF24]' : 'bg-[#10B981]'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#FBBF24]">Annualized Net Impact</p>
                  {comparedReports.map((r) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((Math.max(0, r.annualNetSavings) / maxAnnualNet) * 100),
                    );
                    const isBest = r.annualNetSavings === maxAnnualNet && maxAnnualNet > 0;
                    return (
                      <div key={`y-${r.id}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-200 truncate pr-2">{r.title}</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              isBest ? 'text-[#FBBF24]' : 'text-white'
                            }`}
                          >
                            {formatSignedUsd(r.annualNetSavings)}/yr
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isBest ? 'bg-[#FBBF24]' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Comparison Table */}
              <div className="overflow-x-auto border-t border-slate-800/80 pt-4">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[#94A3B8]">
                      <th className="py-2.5 pr-4 font-medium">Metric</th>
                      {comparedReports.map((r) => (
                        <th key={r.id} className="py-2.5 px-3 font-semibold text-white">
                          {r.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    <tr>
                      <td className="py-2.5 pr-4 text-[#94A3B8]">Deployment Tier</td>
                      {comparedReports.map((r) => (
                        <td key={r.id} className="py-2.5 px-3 text-slate-200">
                          {r.planLabel}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#94A3B8]">Net Monthly Savings</td>
                      {comparedReports.map((r) => (
                        <td
                          key={r.id}
                          className={`py-2.5 px-3 font-mono tabular-nums font-bold ${
                            r.netMonthlySavings === maxMonthlyNet ? 'text-[#FBBF24]' : 'text-white'
                          }`}
                        >
                          {formatSignedUsd(r.netMonthlySavings)}/mo
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#94A3B8]">Hours Reclaimed / Mo</td>
                      {comparedReports.map((r) => (
                        <td
                          key={r.id}
                          className="py-2.5 px-3 font-mono tabular-nums text-[#10B981]"
                        >
                          {r.hoursSavedMonthly.toLocaleString()} hrs
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#94A3B8]">Payback Speed</td>
                      {comparedReports.map((r) => (
                        <td
                          key={r.id}
                          className={`py-2.5 px-3 font-mono tabular-nums ${
                            minPayback !== null && r.paybackDays === minPayback
                              ? 'text-[#10B981] font-semibold'
                              : 'text-slate-200'
                          }`}
                        >
                          {r.paybackDays} {r.paybackDays === 1 ? 'day' : 'days'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-[#94A3B8]">Projected ROI</td>
                      {comparedReports.map((r) => (
                        <td key={r.id} className="py-2.5 px-3 font-mono tabular-nums text-white">
                          {r.roiPercent.toLocaleString()}%
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
