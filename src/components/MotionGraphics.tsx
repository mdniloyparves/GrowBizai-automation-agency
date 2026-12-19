import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useScroll,
  useSpring,
} from 'motion/react';
import { Activity, ArrowUpRight, Bot, Database, MessageSquare, ShieldCheck } from 'lucide-react';

export const MOTION_EASE = [0.16, 1, 0.3, 1] as const;

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 26,
};

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed top-16 left-0 right-0 h-[2px] z-30 origin-left bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#FBBF24]"
      style={{ scaleX }}
    />
  );
}

export function AmbientGridBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0.45, scale: 0.96 }}
        animate={{
          opacity: [0.45, 0.72, 0.45],
          scale: [0.96, 1.04, 0.96],
          x: [0, 18, 0],
          y: [0, -10, 0],
        }}
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-36 left-1/4 w-[560px] h-[560px] rounded-full bg-[#10B981]/[0.11] blur-[120px]"
      />
      <motion.div
        initial={{ opacity: 0.4, scale: 1 }}
        animate={{
          opacity: [0.4, 0.68, 0.4],
          scale: [1, 0.94, 1],
          x: [0, -16, 0],
          y: [0, 14, 0],
        }}
        transition={{
          duration: 17,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-24 right-[15%] w-[480px] h-[480px] rounded-full bg-[#FBBF24]/[0.09] blur-[120px]"
      />

      <svg
        className="absolute inset-x-0 top-0 w-full h-[540px] opacity-[0.22]"
        viewBox="0 0 1440 540"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
      >
        <defs>
          <linearGradient id="gb-hero-trace" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
            <stop offset="35%" stopColor="#10B981" stopOpacity="0.6" />
            <stop offset="70%" stopColor="#FBBF24" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d="M-60 150 C 280 90, 560 220, 880 140 C 1140 75, 1320 170, 1500 120"
          stroke="url(#gb-hero-trace)"
          strokeWidth="1.2"
          strokeDasharray="8 10"
          initial={{ strokeDashoffset: 0 }}
          animate={{ strokeDashoffset: -180 }}
          transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
        />
        <motion.path
          d="M-60 390 C 320 330, 620 440, 940 360 C 1190 300, 1340 390, 1500 340"
          stroke="url(#gb-hero-trace)"
          strokeWidth="1"
          strokeDasharray="5 12"
          initial={{ strokeDashoffset: 0 }}
          animate={{ strokeDashoffset: 170 }}
          transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        />
      </svg>
    </div>
  );
}

interface MotionRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

export function MotionReveal({
  children,
  className = '',
  delay = 0,
  yOffset = 12,
}: MotionRevealProps) {
  const safeOffset = Math.min(Math.max(yOffset, 0), 14);
  return (
    <motion.div
      initial={{ opacity: 1, y: safeOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0 }}
      transition={{ duration: 0.4, delay, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerGrid({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.04,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 1, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.36, ease: MOTION_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface CountUpMetricProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
}

export function CountUpMetric({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  duration = 0.95,
  className = '',
}: CountUpMetricProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0 });
  const [display, setDisplay] = useState(value.toFixed(decimals));

  useEffect(() => {
    if (!inView) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(value.toFixed(decimals));
      return;
    }

    const controls = animate(0, value, {
      duration,
      ease: MOTION_EASE,
      onUpdate: (latest) => {
        setDisplay(latest.toFixed(decimals));
      },
    });
    return () => controls.stop();
  }, [inView, value, decimals, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

interface PipelineNode {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  metricLabel: string;
  metricValue: string;
  protocol: string;
  outcome: string;
  accent: string;
  icon: 'intake' | 'agent' | 'crm' | 'sla';
}

const PIPELINE_NODES: PipelineNode[] = [
  {
    id: 'intake',
    step: '01',
    title: 'WhatsApp & Web Intake',
    subtitle: 'Meta Ads · Forms · Inbound Chat',
    metricLabel: 'Median First Reply',
    metricValue: '< 15 sec',
    protocol: 'WhatsApp Cloud API + Webhook Ingress',
    outcome: 'Captures, deduplicates, and enriches inbound prospect intent automatically 24/7.',
    accent: '#10B981',
    icon: 'intake',
  },
  {
    id: 'agent',
    step: '02',
    title: 'AI Qualification Engine',
    subtitle: 'SOP-Grounded Scoring & Triage',
    metricLabel: 'Workload Reduction',
    metricValue: '80% Automated',
    protocol: 'Deterministic Handoff + Citation Guard',
    outcome: 'Evaluates budget, language, and service fit against your verified playbooks before booking.',
    accent: '#34D399',
    icon: 'agent',
  },
  {
    id: 'crm',
    step: '03',
    title: 'CRM & Webhook Sync',
    subtitle: 'HubSpot · Salesforce · ERP Ledgers',
    metricLabel: 'Signature Integrity',
    metricValue: 'HMAC-SHA256',
    protocol: 'Bi-Directional REST & Signed Webhooks',
    outcome: 'Pushes qualified deals, ROI estimates, and invoice dispatches cleanly into live CRM stages.',
    accent: '#FBBF24',
    icon: 'crm',
  },
  {
    id: 'sla',
    step: '04',
    title: 'Revenue & SLA Telemetry',
    subtitle: 'Client Portal · Live KPI Audit',
    metricLabel: 'Platform Uptime SLA',
    metricValue: '99.9%',
    protocol: 'Isolated Multi-Tenant Provisioning',
    outcome: 'Tracks conversion attribution, AirTM/bKash license activations, and monthly ROI savings.',
    accent: '#F59E0B',
    icon: 'sla',
  },
];

function renderNodeIcon(icon: PipelineNode['icon']) {
  if (icon === 'intake') return <MessageSquare className="w-4 h-4" />;
  if (icon === 'agent') return <Bot className="w-4 h-4" />;
  if (icon === 'crm') return <Database className="w-4 h-4" />;
  return <ShieldCheck className="w-4 h-4" />;
}

export function AutomationPipelineGraphic({
  onScopeWorkflow,
}: {
  onScopeWorkflow?: () => void;
}) {
  const [activeId, setActiveId] = useState<string>('intake');
  const [autoCycle, setAutoCycle] = useState<boolean>(true);
  const activeNode = PIPELINE_NODES.find((n) => n.id === activeId) ?? PIPELINE_NODES[0];
  const activeIdx = PIPELINE_NODES.findIndex((n) => n.id === activeId);

  useEffect(() => {
    if (!autoCycle) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveId((prev) => {
        const idx = PIPELINE_NODES.findIndex((n) => n.id === prev);
        return PIPELINE_NODES[(idx + 1) % PIPELINE_NODES.length].id;
      });
    }, 3800);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  return (
    <div
      className="glass-card rounded-xl p-6 sm:p-8 mb-8 overflow-hidden"
      onMouseEnter={() => setAutoCycle(false)}
      onMouseLeave={() => setAutoCycle(true)}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#10B981]">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Interactive Automation Architecture</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-semibold text-white mt-1">
            Live Lead-to-Revenue Pipeline Motion Blueprint
          </h3>
        </div>
        <span className="text-xs text-[#94A3B8]">
          Select any stage below to inspect live automation throughput
        </span>
      </div>

      {/* Animated Vector Signal Conduit (Desktop SVG Motion Graphic) */}
      <div className="relative mt-6">
        <div className="hidden lg:block pointer-events-none absolute top-[34px] left-[12%] right-[12%] h-6">
          <svg
            className="w-full h-full overflow-visible"
            viewBox="0 0 900 24"
            fill="none"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="pipeline-conduit" x1="0" y1="0" x2="900" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.25" />
                <stop offset="50%" stopColor="#34D399" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.7" />
              </linearGradient>
            </defs>
            <path
              d="M 0 12 L 900 12"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="2"
            />
            <motion.path
              d="M 0 12 L 900 12"
              stroke="url(#pipeline-conduit)"
              strokeWidth="2"
              strokeDasharray="10 14"
              animate={{ strokeDashoffset: [-96, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
            />
            <motion.circle
              r="4.5"
              cy="12"
              fill="#10B981"
              animate={{ cx: [0, 300, 600, 900], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.circle
              r="4"
              cy="12"
              fill="#FBBF24"
              animate={{ cx: [0, 300, 600, 900], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 3.2, delay: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>
        </div>

        {/* 4 Interactive Stage Nodes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
          {PIPELINE_NODES.map((node, idx) => {
            const isActive = node.id === activeId;
            return (
              <motion.button
                key={node.id}
                type="button"
                onClick={() => {
                  setAutoCycle(false);
                  setActiveId(node.id);
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{ duration: 0.16, ease: MOTION_EASE }}
                className={`relative text-left rounded-xl p-4 border transition-colors ${
                  isActive
                    ? 'bg-[#060B19] border-transparent'
                    : 'bg-[#060B19]/65 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="pipeline-active-stage"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border border-[#10B981]/75 shadow-[0_12px_30px_-14px_rgba(16,185,129,0.5)]"
                  />
                )}

                <div className="relative flex items-center justify-between gap-2 mb-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center border transition-colors"
                    style={{
                      borderColor: isActive ? node.accent : 'rgba(51, 65, 85, 0.8)',
                      backgroundColor: isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(15, 23, 42, 0.7)',
                      color: isActive ? node.accent : '#94A3B8',
                    }}
                  >
                    {renderNodeIcon(node.icon)}
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#FBBF24]">
                    {node.step}
                  </span>
                </div>

                <p className="relative font-display text-sm font-semibold text-white">
                  {node.title}
                </p>
                <p className="relative text-xs text-[#94A3B8] mt-1">{node.subtitle}</p>

                <div className="relative mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-[#94A3B8]">{node.metricLabel}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#10B981]">
                    {node.metricValue}
                  </span>
                </div>

                {idx < activeIdx && (
                  <span className="sr-only">Completed stage</span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Animated Detail Bar */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeNode.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: MOTION_EASE }}
          className="mt-5 pt-5 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#FBBF24]">
                Stage {activeNode.step}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-medium text-white">{activeNode.protocol}</span>
            </div>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              {activeNode.outcome}
            </p>
          </div>
          {onScopeWorkflow && (
            <button
              type="button"
              onClick={onScopeWorkflow}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap shrink-0"
            >
              <span>Scope Stage {activeNode.step}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
