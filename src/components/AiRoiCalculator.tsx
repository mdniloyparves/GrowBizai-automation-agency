import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  FileDown,
  FileSpreadsheet,
  Link2,
  Mail,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isMockMode } from '../lib/firebase';
import {
  downloadCrmExportCsv,
  fetchCrmStatus,
  fetchRoiProjectionSeries,
  syncLeadToCrms,
  type CrmStatusResponse,
  type CrmSyncResponse,
  type CrmTarget,
  type RoiProjectionMonthPoint,
} from '../services/crmSyncService';
import { saveRoiReport, submitLead } from '../services/firestoreService';
import { DISPOSABLE_EMAIL_ERROR_MESSAGE, isDisposableEmail } from '../utils/emailValidation';
import { exportRoiSummaryPdf } from '../utils/roiPdfExport';
import { MotionReveal } from './MotionGraphics';
import { RoiProjectionChart } from './RoiProjectionChart';

export interface RoiEstimateSummary {
  presetLabel: string;
  teamSize: number;
  weeklyHoursPerPerson: number;
  hourlyRate: number;
  automationPct: number;
  planId: 'saas-starter' | 'growth-suite' | 'agency-sprint';
  planLabel: string;
  planMonthlyCost: number;
  hoursSavedMonthly: number;
  netMonthlySavings: number;
  annualNetSavings: number;
}

interface WorkflowPreset {
  id: string;
  label: string;
  description: string;
  teamSize: number;
  weeklyHoursPerPerson: number;
  hourlyRate: number;
  automationPct: number;
  recommendedPlanId: PlanOption['id'];
}

interface PlanOption {
  id: 'saas-starter' | 'growth-suite' | 'agency-sprint';
  label: string;
  shortLabel: string;
  monthlyCost: number;
}

const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'sales-whatsapp',
    label: 'Sales & WhatsApp Leads',
    description: '24/7 AI lead qualification, instant WhatsApp quoting, and CRM calendar booking.',
    teamSize: 4,
    weeklyHoursPerPerson: 14,
    hourlyRate: 28,
    automationPct: 80,
    recommendedPlanId: 'saas-starter',
  },
  {
    id: 'voice-ai',
    label: 'Voice AI Reception',
    description: 'Multilingual inbound voice agents handling call triage, FAQs, and appointments.',
    teamSize: 3,
    weeklyHoursPerPerson: 18,
    hourlyRate: 25,
    automationPct: 80,
    recommendedPlanId: 'growth-suite',
  },
  {
    id: 'back-office-erp',
    label: 'Back-Office & ERP Sync',
    description: 'Automated PDF invoice parsing, compliance checks, and accounting ledger sync.',
    teamSize: 5,
    weeklyHoursPerPerson: 12,
    hourlyRate: 35,
    automationPct: 85,
    recommendedPlanId: 'agency-sprint',
  },
  {
    id: 'agency-saas',
    label: 'Multi-SaaS Operations',
    description: 'Bundling client CRM, automated reminders, billing receipts, and AI support tools.',
    teamSize: 2,
    weeklyHoursPerPerson: 15,
    hourlyRate: 40,
    automationPct: 75,
    recommendedPlanId: 'growth-suite',
  },
];

const PLAN_OPTIONS: PlanOption[] = [
  {
    id: 'saas-starter',
    label: 'SaaS Platform ($49/mo)',
    shortLabel: 'SaaS ($49/mo)',
    monthlyCost: 49,
  },
  {
    id: 'growth-suite',
    label: 'Growth Suite ($149/mo)',
    shortLabel: 'Suite ($149/mo)',
    monthlyCost: 149,
  },
  {
    id: 'agency-sprint',
    label: 'Automation Sprint ($2,400/mo)',
    shortLabel: 'Sprint ($2,400/mo)',
    monthlyCost: 2400,
  },
];

function useAnimatedNumber(target: number, durationMs = 360, decimals = 0): number {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const currentValueRef = useRef<number>(target);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const from = currentValueRef.current;
    if (prefersReducedMotion || Math.abs(target - from) < 1e-6) {
      currentValueRef.current = target;
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const raw = from + (target - from) * eased;
      const next = decimals === 0 ? Math.round(raw) : Number(raw.toFixed(decimals));

      currentValueRef.current = raw;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentValueRef.current = target;
        setDisplayValue(target);
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [target, durationMs, decimals]);

  return displayValue;
}

function formatSignedCurrency(amount: number): string {
  const absFormatted = Math.abs(Math.round(amount)).toLocaleString();
  return amount >= 0 ? `$${absFormatted}` : `-$${absFormatted}`;
}

interface AiRoiCalculatorProps {
  onApplyToConsultation: (summary: RoiEstimateSummary) => void;
}

export function AiRoiCalculator({ onApplyToConsultation }: AiRoiCalculatorProps) {
  const { profile, emailVerified } = useAuth();
  const defaultPreset = WORKFLOW_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [teamSize, setTeamSize] = useState<number>(defaultPreset.teamSize);
  const [weeklyHoursPerPerson, setWeeklyHoursPerPerson] = useState<number>(
    defaultPreset.weeklyHoursPerPerson,
  );
  const [hourlyRate, setHourlyRate] = useState<number>(defaultPreset.hourlyRate);
  const [automationPct, setAutomationPct] = useState<number>(defaultPreset.automationPct);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanOption['id']>(
    defaultPreset.recommendedPlanId,
  );

  const selectedPlan =
    PLAN_OPTIONS.find((plan) => plan.id === selectedPlanId) ?? PLAN_OPTIONS[0];
  const activePreset =
    WORKFLOW_PRESETS.find((preset) => preset.id === activePresetId) ?? WORKFLOW_PRESETS[0];

  const metrics = useMemo(() => {
    const manualMonthlyHours = Math.round(teamSize * weeklyHoursPerPerson * 4.33);
    const manualMonthlyCost = Math.round(manualMonthlyHours * hourlyRate);
    const hoursSavedMonthly = Math.round(manualMonthlyHours * (automationPct / 100));
    const hoursSavedYearly = hoursSavedMonthly * 12;
    const grossMonthlySavings = Math.round(hoursSavedMonthly * hourlyRate);
    const netMonthlySavings = grossMonthlySavings - selectedPlan.monthlyCost;
    const annualNetSavings = netMonthlySavings * 12;
    const fteReclaimed = Number((hoursSavedMonthly / 160).toFixed(1));
    const roiPercent =
      selectedPlan.monthlyCost > 0
        ? Math.round(((grossMonthlySavings - selectedPlan.monthlyCost) / selectedPlan.monthlyCost) * 100)
        : 0;
    const paybackDays =
      grossMonthlySavings > 0
        ? Math.max(1, Math.round((selectedPlan.monthlyCost / grossMonthlySavings) * 30))
        : 0;
    const postAutomationMonthlyCost = Math.max(
      0,
      manualMonthlyCost - grossMonthlySavings + selectedPlan.monthlyCost,
    );
    const retainedSharePct =
      manualMonthlyCost > 0
        ? Math.min(100, Math.max(4, Math.round((postAutomationMonthlyCost / manualMonthlyCost) * 100)))
        : 20;

    return {
      manualMonthlyHours,
      manualMonthlyCost,
      hoursSavedMonthly,
      hoursSavedYearly,
      grossMonthlySavings,
      netMonthlySavings,
      annualNetSavings,
      fteReclaimed,
      roiPercent,
      paybackDays,
      postAutomationMonthlyCost,
      retainedSharePct,
    };
  }, [teamSize, weeklyHoursPerPerson, hourlyRate, automationPct, selectedPlan.monthlyCost]);

  const animatedNetMonthly = useAnimatedNumber(metrics.netMonthlySavings, 380);
  const animatedAnnualNet = useAnimatedNumber(metrics.annualNetSavings, 400);
  const animatedRoiPercent = useAnimatedNumber(metrics.roiPercent, 360);
  const animatedHoursMonthly = useAnimatedNumber(metrics.hoursSavedMonthly, 340);
  const animatedHoursYearly = useAnimatedNumber(metrics.hoursSavedYearly, 360);
  const animatedFte = useAnimatedNumber(metrics.fteReclaimed, 340, 1);
  const animatedGrossMonthly = useAnimatedNumber(metrics.grossMonthlySavings, 360);
  const animatedManualCost = useAnimatedNumber(metrics.manualMonthlyCost, 360);
  const animatedManualHours = useAnimatedNumber(metrics.manualMonthlyHours, 340);
  const animatedPaybackDays = useAnimatedNumber(metrics.paybackDays, 320);
  const animatedPostCost = useAnimatedNumber(metrics.postAutomationMonthlyCost, 360);

  const hasMountedRef = useRef(false);
  const prevMetricsRef = useRef(metrics);
  const [highlightEpochs, setHighlightEpochs] = useState({
    net: 0,
    hours: 0,
    gross: 0,
    payback: 0,
    comparison: 0,
  });
  const [activePulse, setActivePulse] = useState({
    net: false,
    hours: false,
    gross: false,
    payback: false,
  });
  const [netDelta, setNetDelta] = useState<{ amount: number; visible: boolean } | null>(null);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevMetricsRef.current = metrics;
      return;
    }

    const prev = prevMetricsRef.current;
    const netChanged =
      prev.netMonthlySavings !== metrics.netMonthlySavings ||
      prev.annualNetSavings !== metrics.annualNetSavings ||
      prev.roiPercent !== metrics.roiPercent;
    const hoursChanged = prev.hoursSavedMonthly !== metrics.hoursSavedMonthly;
    const grossChanged =
      prev.grossMonthlySavings !== metrics.grossMonthlySavings ||
      prev.manualMonthlyCost !== metrics.manualMonthlyCost;
    const paybackChanged = prev.paybackDays !== metrics.paybackDays;
    const comparisonChanged =
      prev.postAutomationMonthlyCost !== metrics.postAutomationMonthlyCost ||
      prev.retainedSharePct !== metrics.retainedSharePct ||
      prev.manualMonthlyCost !== metrics.manualMonthlyCost;

    const deltaAmount = metrics.netMonthlySavings - prev.netMonthlySavings;
    prevMetricsRef.current = metrics;

    if (
      !netChanged &&
      !hoursChanged &&
      !grossChanged &&
      !paybackChanged &&
      !comparisonChanged
    ) {
      return;
    }

    setHighlightEpochs((epochs) => ({
      net: netChanged ? epochs.net + 1 : epochs.net,
      hours: hoursChanged ? epochs.hours + 1 : epochs.hours,
      gross: grossChanged ? epochs.gross + 1 : epochs.gross,
      payback: paybackChanged ? epochs.payback + 1 : epochs.payback,
      comparison: comparisonChanged ? epochs.comparison + 1 : epochs.comparison,
    }));

    setActivePulse({
      net: netChanged,
      hours: hoursChanged,
      gross: grossChanged,
      payback: paybackChanged,
    });

    const pulseTimer = window.setTimeout(() => {
      setActivePulse({
        net: false,
        hours: false,
        gross: false,
        payback: false,
      });
    }, 260);

    let deltaFadeTimer: number | undefined;
    if (deltaAmount !== 0) {
      setNetDelta({ amount: deltaAmount, visible: true });
      deltaFadeTimer = window.setTimeout(() => {
        setNetDelta((current) => (current ? { ...current, visible: false } : null));
      }, 1700);
    }

    return () => {
      window.clearTimeout(pulseTimer);
      if (deltaFadeTimer) {
        window.clearTimeout(deltaFadeTimer);
      }
    };
  }, [metrics]);

  const applyPreset = (preset: WorkflowPreset) => {
    setActivePresetId(preset.id);
    setTeamSize(preset.teamSize);
    setWeeklyHoursPerPerson(preset.weeklyHoursPerPerson);
    setHourlyRate(preset.hourlyRate);
    setAutomationPct(preset.automationPct);
    setSelectedPlanId(preset.recommendedPlanId);
  };

  const handleReset = () => {
    applyPreset(WORKFLOW_PRESETS[0]);
  };

  const [reportEmail, setReportEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [pdfExported, setPdfExported] = useState(false);
  const [crmStatus, setCrmStatus] = useState<CrmStatusResponse>({
    hubspot: { configured: false, mode: 'unconfigured' },
    salesforce: { configured: false, mode: 'unconfigured' },
  });
  const [selectedCrmTargets, setSelectedCrmTargets] = useState<CrmTarget[]>([
    'hubspot',
    'salesforce',
  ]);
  const [serverProjectionSeries, setServerProjectionSeries] = useState<
    RoiProjectionMonthPoint[] | null
  >(null);
  const [savingScenario, setSavingScenario] = useState(false);
  const [savedReportState, setSavedReportState] = useState<{
    id: string;
    title: string;
    signature: string;
  } | null>(null);
  const [saveReportError, setSaveReportError] = useState<string | null>(null);
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [emailResult, setEmailResult] = useState<{
    email: string;
    delivered: boolean;
    subject: string;
    textReport: string;
    leadId?: string;
    crmSync?: CrmSyncResponse | null;
    snapshotSignature: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCrmStatus().then((status) => {
      if (!active) return;
      setCrmStatus(status);
      const configuredTargets: CrmTarget[] = [];
      if (status.hubspot.configured) configuredTargets.push('hubspot');
      if (status.salesforce.configured) configuredTargets.push('salesforce');
      if (configuredTargets.length > 0) {
        setSelectedCrmTargets(configuredTargets);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetchRoiProjectionSeries({
        teamSize,
        weeklyHoursPerPerson,
        hourlyRate,
        automationPct,
        planId: selectedPlanId,
      }).then((res) => {
        if (active && res?.series) {
          setServerProjectionSeries(res.series);
        }
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [teamSize, weeklyHoursPerPerson, hourlyRate, automationPct, selectedPlanId]);

  const toggleCrmTarget = (target: CrmTarget) => {
    setSelectedCrmTargets((prev) =>
      prev.includes(target) ? prev.filter((item) => item !== target) : [...prev, target],
    );
  };

  const currentSignature = `${activePreset.id}:${selectedPlan.id}:${teamSize}:${weeklyHoursPerPerson}:${hourlyRate}:${automationPct}`;

  const handleSendEstimate = () => {
    onApplyToConsultation({
      presetLabel: activePreset.label,
      teamSize,
      weeklyHoursPerPerson,
      hourlyRate,
      automationPct,
      planId: selectedPlan.id,
      planLabel: selectedPlan.label,
      planMonthlyCost: selectedPlan.monthlyCost,
      hoursSavedMonthly: metrics.hoursSavedMonthly,
      netMonthlySavings: metrics.netMonthlySavings,
      annualNetSavings: metrics.annualNetSavings,
    });
  };

  const dispatchBreakdownToEmail = async (targetEmail: string) => {
    setEmailError(null);
    const trimmedEmail = targetEmail.trim();

    if (
      trimmedEmail.length < 5 ||
      trimmedEmail.length > 200 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setEmailError('Enter a valid business email address.');
      return;
    }

    if (isDisposableEmail(trimmedEmail)) {
      setEmailError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      return;
    }

    setSendingEmail(true);
    try {
      const [localRaw = '', domainRaw = ''] = trimmedEmail.split('@');
      const cleanedName = localRaw.replace(/[._+-]+/g, ' ').trim();
      const leadName = cleanedName.length >= 2 ? cleanedName.slice(0, 120) : 'ROI Report Request';

      const leadMessage = [
        `ROI Breakdown Requested (${activePreset.label})`,
        `Plan: ${selectedPlan.label}`,
        `Inputs: ${teamSize} staff, ${weeklyHoursPerPerson} hrs/wk, $${hourlyRate}/hr, ${automationPct}% automation`,
        `Projected Net Monthly Savings: ${formatSignedCurrency(metrics.netMonthlySavings)}/mo`,
        `Projected Net Annual Savings: ${formatSignedCurrency(metrics.annualNetSavings)}/yr`,
        `Hours Reclaimed: ${metrics.hoursSavedMonthly.toLocaleString()} hrs/mo (${metrics.fteReclaimed.toFixed(1)} FTE)`,
        `Payback Period: ${metrics.paybackDays} ${metrics.paybackDays === 1 ? 'day' : 'days'}`,
      ].join(' | ');

      const [apiResponse, savedLead, crmSyncResult] = await Promise.all([
        fetch('/api/roi-calculator/send-breakdown', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            presetLabel: activePreset.label,
            teamSize,
            weeklyHoursPerPerson,
            hourlyRate,
            automationPct,
            planId: selectedPlan.id,
          }),
        }),
        submitLead({
          name: leadName,
          email: trimmedEmail,
          company: domainRaw.slice(0, 140),
          serviceInterest: 'ROI Breakdown Report',
          budgetRange: selectedPlan.shortLabel.slice(0, 60),
          message: leadMessage.slice(0, 2000),
        }).catch(() => null),
        selectedCrmTargets.length > 0
          ? syncLeadToCrms({
              source: 'roi_calculator',
              targets: selectedCrmTargets,
              projectedNetMonthlySavings: metrics.netMonthlySavings,
              contact: {
                email: trimmedEmail,
                name: leadName,
                company: domainRaw.slice(0, 140),
                serviceInterest: `ROI Calculator · ${activePreset.label}`,
                budgetRange: selectedPlan.label,
                message: leadMessage,
              },
              roiSummary: {
                presetLabel: activePreset.label,
                teamSize,
                weeklyHoursPerPerson,
                hourlyRate,
                automationPct,
                planId: selectedPlan.id,
              },
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const payload = (await apiResponse.json().catch(() => ({}))) as {
        error?: string;
        delivered?: boolean;
        subject?: string;
        textReport?: string;
      };

      if (!apiResponse.ok) {
        throw new Error(payload.error || 'Unable to send ROI breakdown.');
      }

      setEmailResult({
        email: trimmedEmail,
        delivered: Boolean(payload.delivered),
        subject:
          payload.subject ||
          `GrowBizAI ROI Breakdown: ${formatSignedCurrency(metrics.netMonthlySavings)}/mo Net Savings`,
        textReport: payload.textReport || leadMessage,
        leadId: savedLead?.id,
        crmSync: crmSyncResult,
        snapshotSignature: currentSignature,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to prepare ROI breakdown.';
      setEmailError(msg);
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    void dispatchBreakdownToEmail(reportEmail);
  };

  const handleCopyReport = async () => {
    if (!emailResult?.textReport) return;
    try {
      await navigator.clipboard.writeText(emailResult.textReport);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPdf = () => {
    exportRoiSummaryPdf({
      presetId: activePreset.id,
      presetLabel: activePreset.label,
      presetDescription: activePreset.description,
      planLabel: selectedPlan.label,
      planShortLabel: selectedPlan.shortLabel,
      planMonthlyCost: selectedPlan.monthlyCost,
      teamSize,
      weeklyHoursPerPerson,
      hourlyRate,
      automationPct,
      manualMonthlyHours: metrics.manualMonthlyHours,
      manualMonthlyCost: metrics.manualMonthlyCost,
      hoursSavedMonthly: metrics.hoursSavedMonthly,
      hoursSavedYearly: metrics.hoursSavedYearly,
      grossMonthlySavings: metrics.grossMonthlySavings,
      netMonthlySavings: metrics.netMonthlySavings,
      annualNetSavings: metrics.annualNetSavings,
      fteReclaimed: metrics.fteReclaimed,
      roiPercent: metrics.roiPercent,
      paybackDays: metrics.paybackDays,
      postAutomationMonthlyCost: metrics.postAutomationMonthlyCost,
      retainedSharePct: metrics.retainedSharePct,
    });
    setPdfExported(true);
    window.setTimeout(() => setPdfExported(false), 2200);
  };

  const canSaveToDashboard = Boolean(
    profile && (isMockMode || emailVerified),
  );

  const handleSaveToDashboard = async () => {
    if (!profile) return;
    if (!isMockMode && !emailVerified) {
      setSaveReportError('Verify your email first to save ROI scenarios to your Client Portal.');
      return;
    }

    setSaveReportError(null);
    setSavingScenario(true);
    try {
      const resolvedTitle =
        scenarioTitle.trim() ||
        `${activePreset.label} · ${selectedPlan.shortLabel}`;
      const saved = await saveRoiReport({
        userId: profile.uid,
        userEmail: profile.email,
        title: resolvedTitle,
        presetId: activePreset.id,
        presetLabel: activePreset.label,
        planId: selectedPlan.id,
        planLabel: selectedPlan.label,
        planMonthlyCost: selectedPlan.monthlyCost,
        teamSize,
        weeklyHoursPerPerson,
        hourlyRate,
        automationPct,
        manualMonthlyHours: metrics.manualMonthlyHours,
        manualMonthlyCost: metrics.manualMonthlyCost,
        hoursSavedMonthly: metrics.hoursSavedMonthly,
        grossMonthlySavings: metrics.grossMonthlySavings,
        netMonthlySavings: metrics.netMonthlySavings,
        annualNetSavings: metrics.annualNetSavings,
        paybackDays: metrics.paybackDays,
        roiPercent: metrics.roiPercent,
      });
      setSavedReportState({
        id: saved.id,
        title: saved.title,
        signature: currentSignature,
      });
      setScenarioTitle('');
    } catch (err) {
      setSaveReportError(
        err instanceof Error ? err.message : 'Unable to save ROI scenario to your dashboard.',
      );
    } finally {
      setSavingScenario(false);
    }
  };

  return (
    <section
      id="roi-calculator"
      aria-label="Interactive AI automation ROI calculator"
      className="border-t border-slate-800/70"
    >
      <div className="max-w-7xl mx-auto px-6 py-20">
        {/* Section Heading & Workflow Presets */}
        <MotionReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#10B981] mb-2">
              <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>AI Automation ROI Calculator</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Estimate Your Monthly{' '}
              <span className="text-metallic">Time &amp; Cost Savings</span>
            </h2>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              Adjust your team workload, hourly cost, and automation target below to project real
              hours reclaimed, net monthly savings, and payback speed.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 self-start lg:self-auto min-h-[38px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Defaults
          </button>
        </MotionReveal>

        {/* Workflow Presets Row */}
        <div
          role="group"
          aria-label="Choose a workflow preset"
          className="mb-6 flex flex-wrap items-center gap-2"
        >
          {WORKFLOW_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                aria-pressed={isSelected}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  isSelected
                    ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                    : 'bg-[#091229]/70 border-slate-800 text-[#94A3B8] hover:text-white hover:border-slate-700'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Single-Elevation Calculator Surface */}
        <div className="glass-card-navy-gold rounded-xl p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left 6 Columns: Interactive Inputs */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs text-[#94A3B8] leading-relaxed mb-6">
                  {activePreset.description}
                </p>

                <div className="space-y-6">
                  {/* Slider 1: Team Size */}
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <label
                        htmlFor="roi-team-size"
                        className="text-xs font-medium text-slate-200"
                      >
                        Team Members Handling Manual Tasks
                      </label>
                      <span className="font-mono tabular-nums text-sm font-semibold text-white">
                        {teamSize} {teamSize === 1 ? 'person' : 'people'}
                      </span>
                    </div>
                    <input
                      id="roi-team-size"
                      type="range"
                      min={1}
                      max={50}
                      step={1}
                      value={teamSize}
                      onChange={(e) => setTeamSize(Number(e.target.value))}
                      className="w-full accent-[#10B981] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      <span>1</span>
                      <span>25</span>
                      <span>50</span>
                    </div>
                  </div>

                  {/* Slider 2: Weekly Hours Per Person */}
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <label
                        htmlFor="roi-weekly-hours"
                        className="text-xs font-medium text-slate-200"
                      >
                        Repetitive Manual Work / Week (Per Person)
                      </label>
                      <span className="font-mono tabular-nums text-sm font-semibold text-white">
                        {weeklyHoursPerPerson} hrs/wk
                      </span>
                    </div>
                    <input
                      id="roi-weekly-hours"
                      type="range"
                      min={2}
                      max={40}
                      step={1}
                      value={weeklyHoursPerPerson}
                      onChange={(e) => setWeeklyHoursPerPerson(Number(e.target.value))}
                      className="w-full accent-[#10B981] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      <span>2 hrs</span>
                      <span>20 hrs</span>
                      <span>40 hrs</span>
                    </div>
                  </div>

                  {/* Slider 3: Hourly Cost */}
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <label
                        htmlFor="roi-hourly-rate"
                        className="text-xs font-medium text-slate-200"
                      >
                        Fully Loaded Hourly Labor Cost
                      </label>
                      <span className="font-mono tabular-nums text-sm font-semibold text-white">
                        ${hourlyRate}/hr
                      </span>
                    </div>
                    <input
                      id="roi-hourly-rate"
                      type="range"
                      min={10}
                      max={120}
                      step={1}
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(Number(e.target.value))}
                      className="w-full accent-[#10B981] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      <span>$10/hr</span>
                      <span>$65/hr</span>
                      <span>$120/hr</span>
                    </div>
                  </div>

                  {/* Slider 4: Automation Efficiency Target */}
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <label
                        htmlFor="roi-automation-pct"
                        className="text-xs font-medium text-slate-200"
                      >
                        Estimated AI Automation Coverage
                      </label>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#10B981]">
                        {automationPct}%
                      </span>
                    </div>
                    <input
                      id="roi-automation-pct"
                      type="range"
                      min={50}
                      max={90}
                      step={5}
                      value={automationPct}
                      onChange={(e) => setAutomationPct(Number(e.target.value))}
                      className="w-full accent-[#10B981] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      <span>50% (Conservative)</span>
                      <span>70%</span>
                      <span>90% (Full Pipeline)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Plan Cost Selector */}
              <div className="pt-5 border-t border-slate-800/80">
                <p className="text-xs font-medium text-slate-200 mb-2.5">
                  Compare Against GrowBizAI Deployment Tier
                </p>
                <div
                  role="group"
                  aria-label="Select GrowBizAI plan cost for net ROI calculation"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  {PLAN_OPTIONS.map((plan) => {
                    const isSelected = selectedPlanId === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        aria-pressed={isSelected}
                        className={`px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap text-center ${
                          isSelected
                            ? 'bg-[#FBBF24]/15 border-[#FBBF24]/60 text-[#FBBF24]'
                            : 'bg-[#060B19]/70 border-slate-800 text-[#94A3B8] hover:text-white hover:border-slate-700'
                        }`}
                      >
                        {plan.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 6 Columns: Live Projected Output & Cost Comparison */}
            <div
              aria-live="polite"
              className="lg:col-span-6 pt-6 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-10 flex flex-col justify-between"
            >
              <div>
                <div className="group relative rounded-xl p-3.5 -mx-3.5 -mt-2 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.012] will-change-transform">
                  {/* Subtle glowing hover backdrop */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(ellipse_at_top_left,rgba(251,191,36,0.14),rgba(16,185,129,0.06)_55%,transparent_85%)] ring-1 ring-[#FBBF24]/25 shadow-[0_14px_34px_-14px_rgba(251,191,36,0.28)]"
                  />

                  {highlightEpochs.net > 0 && (
                    <span
                      key={`net-wash-${highlightEpochs.net}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-r from-[#FBBF24]/15 via-[#10B981]/8 to-transparent ring-1 ring-[#FBBF24]/45 animate-roi-wash"
                    />
                  )}

                  <div className="relative z-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[#10B981]">
                        Projected Net Monthly Savings
                      </span>
                      <div className="flex items-center gap-2.5 font-mono tabular-nums text-xs">
                        {netDelta && (
                          <span
                            className={`transition-opacity duration-300 ${
                              netDelta.visible ? 'opacity-100' : 'opacity-0'
                            } ${netDelta.amount >= 0 ? 'text-[#10B981]' : 'text-[#FBBF24]'}`}
                          >
                            {netDelta.amount >= 0 ? '+' : '-'}$
                            {Math.abs(netDelta.amount).toLocaleString()}/mo
                          </span>
                        )}
                        <span className="text-[#94A3B8]">
                          {metrics.roiPercent > 0
                            ? `${animatedRoiPercent.toLocaleString()}% ROI`
                            : 'Custom Scope'}
                        </span>
                      </div>
                    </div>

                    <p
                      className={`mt-3 font-mono tabular-nums text-4xl sm:text-5xl font-bold text-[#FBBF24] tracking-tight origin-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-110 ${
                        activePulse.net
                          ? 'scale-[1.03] brightness-125'
                          : 'scale-100 brightness-100'
                      }`}
                    >
                      {formatSignedCurrency(animatedNetMonthly)}
                      <span className="text-lg font-medium text-[#94A3B8] ml-1.5">/mo</span>
                    </p>

                    <p className="mt-2 text-xs text-[#94A3B8]">
                      <span className="font-mono tabular-nums font-semibold text-white">
                        {formatSignedCurrency(animatedAnnualNet)}
                      </span>{' '}
                      projected net annual savings after subtracting {selectedPlan.label}.
                    </p>
                  </div>
                </div>

                {/* 3 Key Output Figures */}
                <div className="mt-5 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div className="group relative rounded-xl p-3 -m-2 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.022]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(circle_at_30%_20%,rgba(16,185,129,0.16),rgba(16,185,129,0.04)_65%,transparent_100%)] ring-1 ring-[#10B981]/30 shadow-[0_12px_28px_-12px_rgba(16,185,129,0.34)]"
                    />
                    {highlightEpochs.hours > 0 && (
                      <span
                        key={`hours-wash-${highlightEpochs.hours}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-xl bg-[#10B981]/12 ring-1 ring-[#10B981]/40 animate-roi-wash"
                      />
                    )}
                    <div className="relative z-10">
                      <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] transition-colors duration-200 group-hover:text-slate-200">
                        <Clock
                          className="w-3.5 h-3.5 text-[#10B981] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                          aria-hidden="true"
                        />
                        <span>Hours Reclaimed</span>
                      </div>
                      <p
                        className={`mt-1.5 font-mono tabular-nums text-2xl font-bold text-white origin-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-110 ${
                          activePulse.hours
                            ? 'scale-[1.04] brightness-125'
                            : 'scale-100 brightness-100'
                        }`}
                      >
                        {animatedHoursMonthly.toLocaleString()}
                        <span className="text-xs font-normal text-[#94A3B8] ml-1">hrs/mo</span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                        {animatedHoursYearly.toLocaleString()} hrs/yr ({animatedFte.toFixed(1)} FTE)
                      </p>
                    </div>
                  </div>

                  <div className="group relative rounded-xl p-3 -m-2 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.022]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(circle_at_30%_20%,rgba(251,191,36,0.16),rgba(251,191,36,0.04)_65%,transparent_100%)] ring-1 ring-[#FBBF24]/30 shadow-[0_12px_28px_-12px_rgba(251,191,36,0.3)]"
                    />
                    {highlightEpochs.gross > 0 && (
                      <span
                        key={`gross-wash-${highlightEpochs.gross}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-xl bg-[#FBBF24]/12 ring-1 ring-[#FBBF24]/40 animate-roi-wash"
                      />
                    )}
                    <div className="relative z-10">
                      <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] transition-colors duration-200 group-hover:text-slate-200">
                        <DollarSign
                          className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                          aria-hidden="true"
                        />
                        <span>Gross Labor Saved</span>
                      </div>
                      <p
                        className={`mt-1.5 font-mono tabular-nums text-2xl font-bold text-white origin-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-110 ${
                          activePulse.gross
                            ? 'scale-[1.04] brightness-125'
                            : 'scale-100 brightness-100'
                        }`}
                      >
                        ${animatedGrossMonthly.toLocaleString()}
                        <span className="text-xs font-normal text-[#94A3B8] ml-1">/mo</span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                        vs ${animatedManualCost.toLocaleString()} current spend
                      </p>
                    </div>
                  </div>

                  <div className="group relative rounded-xl p-3 -m-2 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.022]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(circle_at_30%_20%,rgba(16,185,129,0.16),rgba(251,191,36,0.05)_65%,transparent_100%)] ring-1 ring-[#10B981]/30 shadow-[0_12px_28px_-12px_rgba(16,185,129,0.34)]"
                    />
                    {highlightEpochs.payback > 0 && (
                      <span
                        key={`payback-wash-${highlightEpochs.payback}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-xl bg-[#10B981]/12 ring-1 ring-[#10B981]/40 animate-roi-wash"
                      />
                    )}
                    <div className="relative z-10">
                      <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] transition-colors duration-200 group-hover:text-slate-200">
                        <TrendingUp
                          className="w-3.5 h-3.5 text-[#10B981] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                          aria-hidden="true"
                        />
                        <span>Payback Period</span>
                      </div>
                      <p
                        className={`mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#10B981] origin-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-110 ${
                          activePulse.payback
                            ? 'scale-[1.04] brightness-125'
                            : 'scale-100 brightness-100'
                        }`}
                      >
                        {animatedPaybackDays} {animatedPaybackDays === 1 ? 'day' : 'days'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Based on {automationPct}% workflow coverage
                      </p>
                    </div>
                  </div>
                </div>

                {/* Before vs. After Cost Comparison Bars */}
                <div className="mt-7 pt-6 border-t border-slate-800/80 space-y-2">
                  <div className="group relative rounded-lg p-2.5 -mx-2.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.01]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(ellipse_at_left,rgba(148,163,184,0.12),transparent_75%)] ring-1 ring-slate-700/60"
                    />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-[#94A3B8] transition-colors duration-200 group-hover:text-slate-200">
                          Current Monthly Manual Cost
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-200">
                          ${animatedManualCost.toLocaleString()}/mo (
                          {animatedManualHours.toLocaleString()} hrs)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                        <div className="h-full w-full rounded-full bg-slate-500/80 transition-colors duration-200 group-hover:bg-slate-400/90" />
                      </div>
                    </div>
                  </div>

                  <div className="group relative rounded-lg p-2.5 -mx-2.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.01]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] bg-[radial-gradient(ellipse_at_left,rgba(16,185,129,0.14),transparent_75%)] ring-1 ring-[#10B981]/30 shadow-[0_8px_22px_-12px_rgba(16,185,129,0.35)]"
                    />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-[#10B981] font-medium">
                          Projected Cost With GrowBizAI ({selectedPlan.shortLabel})
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#10B981]">
                          ${animatedPostCost.toLocaleString()}/mo
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full w-full rounded-full bg-[#10B981] origin-left transition-[transform,filter] duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-110"
                          style={{ transform: `scaleX(${metrics.retainedSharePct / 100})` }}
                        />
                        {highlightEpochs.comparison > 0 && (
                          <span
                            key={`bar-sheen-${highlightEpochs.comparison}`}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-roi-sheen"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Email Breakdown & CRM Sync Dispatch Form */}
              <div className="mt-7 pt-6 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                  <label
                    htmlFor="roi-business-email"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                    <span>Send ROI Breakdown &amp; Sync CRM</span>
                  </label>

                  <div
                    role="group"
                    aria-label="Select CRMs to sync ROI breakdown"
                    className="flex items-center gap-1.5"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] mr-1">
                      <Link2 className="w-3 h-3 text-[#10B981] shrink-0" aria-hidden="true" />
                      Sync:
                    </span>
                    {(['hubspot', 'salesforce'] as const).map((target) => {
                      const active = selectedCrmTargets.includes(target);
                      const isConnected = crmStatus[target].configured;
                      const label = target === 'hubspot' ? 'HubSpot' : 'Salesforce';
                      return (
                        <button
                          key={target}
                          type="button"
                          onClick={() => toggleCrmTarget(target)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                              : 'bg-[#060B19]/70 border-slate-800 text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          <span>{label}</span>
                          {isConnected && (
                            <span className="text-[10px] text-[#FBBF24]">· Live</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {emailResult ? (
                  <div className="space-y-3" role="status" aria-live="polite">
                    <div className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
                      <CheckCircle2
                        className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        {emailResult.delivered ? (
                          <p>
                            ROI breakdown sent to{' '}
                            <span className="font-semibold text-white">{emailResult.email}</span>.
                            {emailResult.leadId ? (
                              <span className="text-[#94A3B8] ml-1.5 font-mono">
                                ({emailResult.leadId})
                              </span>
                            ) : null}
                          </p>
                        ) : (
                          <p>
                            ROI breakdown saved for{' '}
                            <span className="font-semibold text-white">{emailResult.email}</span>.
                            Open it in your email app, copy the report, or export for CRM import.
                          </p>
                        )}
                        {emailResult.crmSync && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#94A3B8]">
                            {(['hubspot', 'salesforce'] as const).map((crm) => {
                              const outcome = emailResult.crmSync?.results[crm];
                              if (!outcome) return null;
                              const name = crm === 'hubspot' ? 'HubSpot' : 'Salesforce';
                              return (
                                <span
                                  key={crm}
                                  className={
                                    outcome.status === 'synced'
                                      ? 'text-[#10B981] font-medium'
                                      : outcome.status === 'error'
                                        ? 'text-rose-400'
                                        : 'text-slate-400'
                                  }
                                >
                                  {name}:{' '}
                                  {outcome.status === 'synced'
                                    ? outcome.recordId
                                      ? `Synced (${outcome.recordId})`
                                      : 'Synced'
                                    : outcome.status === 'not_configured'
                                      ? 'Ready (configure token in Secrets or export CSV)'
                                      : outcome.message}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!emailResult.delivered && (
                        <a
                          href={`mailto:${encodeURIComponent(emailResult.email)}?subject=${encodeURIComponent(emailResult.subject)}&body=${encodeURIComponent(emailResult.textReport)}`}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0 min-h-[38px]"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Open in Email App</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleCopyReport}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 min-h-[38px]"
                      >
                        {copiedReport ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                            <span>Copied Report</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Copy Report</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sf = emailResult.crmSync?.crmPayloads?.salesforce;
                          const localName = emailResult.email.split('@')[0] || 'Lead';
                          downloadCrmExportCsv(`GrowBizAI-CRM-Lead-${activePreset.id}.csv`, [
                            {
                              firstName: sf?.FirstName ?? '',
                              lastName: sf?.LastName ?? localName,
                              email: emailResult.email,
                              company: sf?.Company ?? (emailResult.email.split('@')[1] || 'Prospect'),
                              leadSource: 'GrowBizAI ROI Calculator',
                              status: 'NEW',
                              serviceInterest: activePreset.label,
                              budgetRange: selectedPlan.label,
                              roiAndNotes: emailResult.textReport.replace(/\n+/g, ' | '),
                            },
                          ]);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 min-h-[38px]"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                        <span>Export CRM CSV</span>
                      </button>
                      {emailResult.snapshotSignature !== currentSignature && (
                        <button
                          type="button"
                          disabled={sendingEmail}
                          onClick={() => void dispatchBreakdownToEmail(emailResult.email)}
                          className="inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0 min-h-[38px] disabled:opacity-50"
                        >
                          {sendingEmail ? 'Updating...' : 'Send & Sync Updated'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEmailResult(null);
                          setEmailError(null);
                        }}
                        className="px-2.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Change Email
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendEmailSubmit} noValidate className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="roi-business-email"
                        type="email"
                        required
                        maxLength={200}
                        value={reportEmail}
                        onChange={(e) => {
                          setReportEmail(e.target.value);
                          if (emailError) setEmailError(null);
                        }}
                        placeholder="alex@company.com"
                        aria-invalid={Boolean(emailError)}
                        className={`flex-1 px-3.5 py-2.5 text-sm input-obsidian rounded-lg min-h-[42px] ${
                          emailError ? 'border-rose-500/80 focus:border-rose-400' : ''
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={sendingEmail}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0 min-h-[42px] disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {sendingEmail
                            ? 'Syncing...'
                            : selectedCrmTargets.length > 0
                              ? 'Send & Sync CRM'
                              : 'Send Breakdown'}
                        </span>
                      </button>
                    </div>
                    {emailError ? (
                      <p role="alert" className="text-xs text-rose-400">
                        {emailError}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#94A3B8]">
                        Includes itemized monthly &amp; annual ROI metrics synced with your selected CRM targets.
                      </p>
                    )}
                  </form>
                )}
              </div>

              {/* Save Scenario & Action Footer */}
              <div className="mt-6 pt-6 border-t border-slate-800/80 space-y-3">
                {profile && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={scenarioTitle}
                      onChange={(e) => setScenarioTitle(e.target.value)}
                      placeholder={`Scenario name (default: ${activePreset.label})`}
                      aria-label="Custom ROI scenario title"
                      className="flex-1 px-3 py-2 text-xs input-obsidian rounded-lg min-h-[38px]"
                    />
                    <button
                      type="button"
                      disabled={savingScenario || !canSaveToDashboard}
                      onClick={() => void handleSaveToDashboard()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#10B981]/15 border border-[#10B981]/45 text-[#10B981] hover:bg-[#10B981]/25 transition-colors whitespace-nowrap shrink-0 min-h-[38px] disabled:opacity-50"
                    >
                      {savedReportState?.signature === currentSignature ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Saved to Portal</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{savingScenario ? 'Saving...' : 'Save to Dashboard'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {saveReportError && (
                  <p role="alert" className="text-xs text-rose-400">
                    {saveReportError}
                  </p>
                )}

                {savedReportState && (
                  <p className="text-xs text-[#10B981] flex flex-wrap items-center gap-2">
                    <span>Saved “{savedReportState.title}”.</span>
                    <Link
                      to="/dashboard#roi-scenarios"
                      className="font-semibold text-[#FBBF24] hover:underline"
                    >
                      Compare in Client Dashboard →
                    </Link>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSendEstimate}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap min-h-[42px]"
                  >
                    Book Audit With This Estimate
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 min-h-[42px]"
                  >
                    {pdfExported ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                        <span>PDF Downloaded</span>
                      </>
                    ) : (
                      <>
                        <FileDown className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                        <span>Export PDF</span>
                      </>
                    )}
                  </button>
                  {!profile && (
                    <Link
                      to="/login"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 min-h-[42px]"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                      <span>Sign In to Save</span>
                    </Link>
                  )}
                  <Link
                    to="/pricing"
                    className="inline-flex items-center justify-center px-4 py-3 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap shrink-0 min-h-[42px]"
                  >
                    Compare Plans
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Current vs. AI-Automated Benchmark Chart */}
          <RoiProjectionChart
            manualMonthlyCost={metrics.manualMonthlyCost}
            postAutomationMonthlyCost={metrics.postAutomationMonthlyCost}
            grossMonthlySavings={metrics.grossMonthlySavings}
            netMonthlySavings={metrics.netMonthlySavings}
            manualMonthlyHours={metrics.manualMonthlyHours}
            hoursSavedMonthly={metrics.hoursSavedMonthly}
            planMonthlyCost={selectedPlan.monthlyCost}
            automationPct={automationPct}
            paybackDays={metrics.paybackDays}
            planLabel={selectedPlan.shortLabel}
            serverSeries={serverProjectionSeries}
          />
        </div>
      </div>
    </section>
  );
}
