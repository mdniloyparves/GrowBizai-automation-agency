import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  FileSearch,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

type DemoTab = 'clauses' | 'renewals' | 'compliance';
type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
type AuditStatus = 'PASS' | 'REVIEW';

interface SampleClause {
  id: string;
  section: string;
  title: string;
  risk: RiskLevel;
  excerpt: string;
  recommendation: string;
}

interface SampleContract {
  id: string;
  title: string;
  type: string;
  acvUsd: number;
  noticeDaysLeft: number;
  renewalDate: string;
  autoRenewTerm: string;
  clauses: SampleClause[];
}

interface RenewalAlertItem {
  id: string;
  vendor: string;
  contractType: string;
  acvUsd: number;
  daysLeft: number;
  noticeCutoff: string;
  upliftClause: string;
}

interface ComplianceControl {
  id: string;
  framework: 'SOC2 Type II' | 'GDPR Art. 28' | 'HIPAA BAA';
  control: string;
  citation: string;
  status: AuditStatus;
  evidence: string;
}

const SAMPLE_CONTRACTS: SampleContract[] = [
  {
    id: 'acme-msa',
    title: 'Acme Cloud Infrastructure MSA v2.4',
    type: 'Vendor MSA',
    acvUsd: 84000,
    noticeDaysLeft: 14,
    renewalDate: 'Jan 21, 2027',
    autoRenewTerm: '12 months (+7% uplift)',
    clauses: [
      {
        id: 'c1',
        section: 'Page 4 · §7.2',
        title: 'Uncapped IP & Data Indemnification',
        risk: 'HIGH',
        excerpt:
          'Customer shall indemnify Vendor without monetary cap for all third-party claims arising from ingested training datasets.',
        recommendation:
          'Cap aggregate indemnity at 12 months of paid fees ($84,000) and exclude vendor platform defects.',
      },
      {
        id: 'c2',
        section: 'Page 9 · §11.4',
        title: '60-Day Auto-Renewal & 7% Price Escalator',
        risk: 'MEDIUM',
        excerpt:
          'Agreement renews automatically for successive 12-month terms with a 7% uplift unless written non-renewal is delivered 60 days prior.',
        recommendation:
          'Shorten notice window to 30 days and cap annual renewal uplift at 3% CPI.',
      },
      {
        id: 'c3',
        section: 'Page 12 · §14.1',
        title: 'Zero-Retention AES-256 Storage Guarantee',
        risk: 'LOW',
        excerpt:
          'All uploaded legal documents are encrypted at rest (AES-256) and excluded from foundation model training.',
        recommendation:
          'Compliant with GrowBizAI security baseline. Archive signed attestation in SOC2 vault.',
      },
    ],
  },
  {
    id: 'medhealth-baa',
    title: 'MedHealth Diagnostic HIPAA BAA',
    type: 'Healthcare BAA',
    acvUsd: 42000,
    noticeDaysLeft: 38,
    renewalDate: 'Feb 14, 2027',
    autoRenewTerm: '12 months (flat rate)',
    clauses: [
      {
        id: 'm1',
        section: 'Page 3 · §4.3',
        title: '72-Hour Breach Notification Window',
        risk: 'MEDIUM',
        excerpt:
          'Business Associate will notify Covered Entity of confirmed PHI security incidents within 72 hours of discovery.',
        recommendation:
          'Tighten breach notification SLA from 72 hours to 24 hours to align with hospital compliance policy.',
      },
      {
        id: 'm2',
        section: 'Page 6 · §8.1',
        title: 'Sub-processor Prior Written Consent',
        risk: 'LOW',
        excerpt:
          'No downstream sub-processor may access ePHI without prior written approval and executed flow-down BAA.',
        recommendation: 'Verified against approved healthcare vendor checklist.',
      },
    ],
  },
  {
    id: 'nordic-nda',
    title: 'Nordic Fleet Mutual Enterprise NDA',
    type: 'Enterprise NDA',
    acvUsd: 18500,
    noticeDaysLeft: 82,
    renewalDate: 'Mar 30, 2027',
    autoRenewTerm: '24-month confidentiality survival',
    clauses: [
      {
        id: 'n1',
        section: 'Page 2 · §3.5',
        title: 'Residuals Clause Scope',
        risk: 'HIGH',
        excerpt:
          'Receiving Party may use general ideas, concepts, and know-how retained in unaided memory of personnel.',
        recommendation:
          'Strike residuals carve-out for proprietary AI prompt architectures and pricing models.',
      },
      {
        id: 'n2',
        section: 'Page 5 · §9.2',
        title: 'EU/EEA Governing Law & Venue',
        risk: 'LOW',
        excerpt:
          'Governed by Swedish law with GDPR Standard Contractual Clauses incorporated by reference.',
        recommendation: 'Meets GDPR cross-border transfer requirements.',
      },
    ],
  },
];

const RENEWAL_ALERTS: RenewalAlertItem[] = [
  {
    id: 'r1',
    vendor: 'Acme Cloud Infrastructure',
    contractType: 'Vendor MSA',
    acvUsd: 84000,
    daysLeft: 14,
    noticeCutoff: 'Dec 21, 2026',
    upliftClause: 'Auto-renews +7% unless opted out',
  },
  {
    id: 'r2',
    vendor: 'MedHealth Diagnostic',
    contractType: 'Healthcare BAA',
    acvUsd: 42000,
    daysLeft: 38,
    noticeCutoff: 'Jan 14, 2027',
    upliftClause: 'Flat renewal · BAA attestation due',
  },
  {
    id: 'r3',
    vendor: 'Nordic Fleet Leasing',
    contractType: 'Enterprise NDA & DPA',
    acvUsd: 18500,
    daysLeft: 82,
    noticeCutoff: 'Feb 27, 2027',
    upliftClause: '90-day compliance review milestone',
  },
];

const INITIAL_COMPLIANCE_CONTROLS: ComplianceControl[] = [
  {
    id: 'a1',
    framework: 'SOC2 Type II',
    control: 'Zero-Retention Encryption (AES-256 / TLS 1.3)',
    citation: 'CC6.1 · Acme MSA §14.1',
    status: 'PASS',
    evidence: 'Verified zero model-training retention and customer-managed key isolation.',
  },
  {
    id: 'a2',
    framework: 'GDPR Art. 28',
    control: 'Sub-processor Registry & 30-Day Objection Right',
    citation: 'DPA Schedule 3 · Nordic NDA §9.2',
    status: 'PASS',
    evidence: 'EU Standard Contractual Clauses executed with sub-processor webhook alerts.',
  },
  {
    id: 'a3',
    framework: 'HIPAA BAA',
    control: 'Breach Notification SLA (<= 48 Hours)',
    citation: '45 CFR §164.410 · MedHealth §4.3',
    status: 'REVIEW',
    evidence: 'Current draft specifies 72 hours; flagged for 24-hour redline before countersign.',
  },
  {
    id: 'a4',
    framework: 'SOC2 Type II',
    control: 'Annual Vendor Penetration Test & Audit Log Retention',
    citation: 'CC7.2 · Vendor Security Annex',
    status: 'PASS',
    evidence: 'Immutable Firestore/Cloudflare audit trail verified with 365-day log retention.',
  },
];

interface LexVaultInteractiveDemoProps {
  compact?: boolean;
}

export function LexVaultInteractiveDemo({ compact = false }: LexVaultInteractiveDemoProps) {
  const [activeTab, setActiveTab] = useState<DemoTab>('clauses');
  const [selectedContractId, setSelectedContractId] = useState<string>(SAMPLE_CONTRACTS[0].id);
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [redlinedIds, setRedlinedIds] = useState<string[]>([]);
  const [acknowledgedAlerts, setAcknowledgedAlerts] = useState<string[]>([]);
  const [controls, setControls] = useState<ComplianceControl[]>(INITIAL_COMPLIANCE_CONTROLS);
  const [scanPulse, setScanPulse] = useState(false);

  const contract = useMemo(
    () => SAMPLE_CONTRACTS.find((c) => c.id === selectedContractId) ?? SAMPLE_CONTRACTS[0],
    [selectedContractId],
  );

  const filteredClauses = useMemo(
    () =>
      contract.clauses.filter((cl) => (riskFilter === 'ALL' ? true : cl.risk === riskFilter)),
    [contract, riskFilter],
  );

  const highRiskCount = contract.clauses.filter((c) => c.risk === 'HIGH').length;
  const passCount = controls.filter((c) => c.status === 'PASS').length;
  const auditScore = Math.round((passCount / controls.length) * 100);

  const handleRescan = () => {
    setScanPulse(true);
    window.setTimeout(() => setScanPulse(false), 550);
  };

  const toggleRedline = (clauseId: string) => {
    setRedlinedIds((prev) =>
      prev.includes(clauseId) ? prev.filter((id) => id !== clauseId) : [...prev, clauseId],
    );
  };

  const toggleAlertAck = (alertId: string) => {
    setAcknowledgedAlerts((prev) =>
      prev.includes(alertId) ? prev.filter((id) => id !== alertId) : [...prev, alertId],
    );
  };

  const toggleControlStatus = (controlId: string) => {
    setControls((prev) =>
      prev.map((item) =>
        item.id === controlId
          ? { ...item, status: item.status === 'PASS' ? 'REVIEW' : 'PASS' }
          : item,
      ),
    );
  };

  return (
    <div className="rounded-xl border border-[#FBBF24]/25 bg-[#060B19] overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-[#091229]/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center">
            <Lock className="w-3.5 h-3.5 text-[#10B981]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">LexVault AI · Interactive Compliance Sandbox</p>
            <p className="text-[11px] text-[#94A3B8]">
              Zero-retention workspace · Citation-backed clause &amp; audit engine
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRescan}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-secondary-glass rounded-lg"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#10B981] ${scanPulse ? 'animate-spin' : ''}`} />
          {scanPulse ? 'Scanning Clauses...' : 'Re-run AI Scan'}
        </button>
      </div>

      {/* Interactive Mode Tabs */}
      <div className="px-4 pt-3 border-b border-slate-800/80 flex flex-wrap items-center gap-2 bg-[#060B19]">
        {(
          [
            { id: 'clauses', label: 'Clause Risk Extraction', icon: FileSearch },
            { id: 'renewals', label: '90-Day Renewal Alerts', icon: CalendarClock },
            { id: 'compliance', label: 'SOC2 / GDPR Audit Checks', icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#10B981] text-[#10B981]'
                  : 'border-transparent text-[#94A3B8] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className={`p-4 space-y-4 ${compact ? 'max-h-[340px] overflow-y-auto' : ''}`}>
        {activeTab === 'clauses' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {SAMPLE_CONTRACTS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedContractId(c.id)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                      c.id === contract.id
                        ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981] font-semibold'
                        : 'bg-[#091229]/70 border-slate-800 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {c.type}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setRiskFilter(lvl)}
                    className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                      riskFilter === lvl
                        ? 'border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#FBBF24]'
                        : 'border-slate-800 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {lvl === 'ALL' ? 'All Risks' : lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#091229]/80 border border-slate-800/80 text-xs">
              <span className="font-medium text-white">{contract.title}</span>
              <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                <span className="text-[#FBBF24]">ACV ${contract.acvUsd.toLocaleString()}</span>
                <span className={highRiskCount > 0 ? 'text-rose-400' : 'text-[#10B981]'}>
                  {highRiskCount} High-Risk Flag{highRiskCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {filteredClauses.map((clause) => {
                const isRedlined = redlinedIds.includes(clause.id);
                return (
                  <div
                    key={clause.id}
                    className="p-3.5 rounded-lg bg-[#091229]/70 border border-slate-800/80 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#FBBF24]">{clause.section}</span>
                        <span className="text-xs font-semibold text-white">{clause.title}</span>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          clause.risk === 'HIGH'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                            : clause.risk === 'MEDIUM'
                              ? 'bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/35'
                              : 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                        }`}
                      >
                        {clause.risk} RISK
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 italic border-l-2 border-slate-700 pl-2.5">
                      “{clause.excerpt}”
                    </p>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-[#10B981]">{clause.recommendation}</p>
                      <button
                        type="button"
                        onClick={() => toggleRedline(clause.id)}
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                          isRedlined
                            ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                            : 'border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        {isRedlined ? 'Redline Queued' : 'Queue Redline'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'renewals' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Active 90-day vendor notice monitor</span>
              <span className="font-mono tabular-nums text-[#FBBF24]">
                $144,500 ACV tracked
              </span>
            </div>

            {RENEWAL_ALERTS.map((item) => {
              const acked = acknowledgedAlerts.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-lg bg-[#091229]/75 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 ${
                          item.daysLeft <= 20 ? 'text-[#FBBF24]' : 'text-[#10B981]'
                        }`}
                      />
                      <span className="text-xs font-semibold text-white">{item.vendor}</span>
                      <span className="text-[11px] text-[#94A3B8]">· {item.contractType}</span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Cutoff: <span className="text-slate-200 font-mono">{item.noticeCutoff}</span> ·{' '}
                      {item.upliftClause}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-xs font-bold text-[#FBBF24]">{item.daysLeft}d left</p>
                      <p className="text-[11px] text-[#94A3B8]">${item.acvUsd.toLocaleString()}/yr</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAlertAck(item.id)}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors ${
                        acked
                          ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                          : 'border-[#FBBF24]/40 text-[#FBBF24] hover:bg-[#FBBF24]/10'
                      }`}
                    >
                      {acked ? 'Owner Notified' : 'Send 90-Day Alert'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'compliance' && (
          <div className="space-y-3">
            <div className="px-3.5 py-2.5 rounded-lg bg-[#091229]/85 border border-[#10B981]/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span className="text-xs font-semibold text-white">
                  SOC2 Type II &amp; GDPR Readiness Score
                </span>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold text-[#10B981]">
                {auditScore}% ({passCount}/{controls.length} Controls Passing)
              </span>
            </div>

            {controls.map((ctrl) => (
              <div
                key={ctrl.id}
                className="p-3.5 rounded-lg bg-[#091229]/75 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-[#FBBF24]">
                      {ctrl.framework}
                    </span>
                    <span className="text-xs font-semibold text-white">{ctrl.control}</span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    <span className="font-mono text-slate-300">{ctrl.citation}</span> — {ctrl.evidence}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleControlStatus(ctrl.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors ${
                    ctrl.status === 'PASS'
                      ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                      : 'bg-[#FBBF24]/15 border-[#FBBF24]/45 text-[#FBBF24]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {ctrl.status === 'PASS' ? 'Verified Pass' : 'Flagged for Review'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
