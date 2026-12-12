import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const SERVICES = [
  {
    number: '01',
    category: 'Revenue Operations',
    title: 'WhatsApp Business & CRM Pipeline Automation',
    summary:
      'Connect inbound Meta ads, website forms, and WhatsApp Business numbers directly to HubSpot, Pipedrive, Zoho, or custom Firestore ledgers with zero manual data entry.',
    timeline: '14–21 Days Delivery',
    deliverables: [
      'Instant WhatsApp & web lead capture (< 15s response)',
      'Bi-directional CRM deal stage & contact synchronization',
      'Automated quote generation, reminders & calendar booking',
    ],
  },
  {
    number: '02',
    category: 'Conversational AI',
    title: 'Domain-Grounded AI Support & Booking Agents',
    summary:
      'Deploy deterministic conversational assistants trained strictly on your verified SOPs, price sheets, and service catalogs with rule-based human escalation.',
    timeline: '14–30 Days Delivery',
    deliverables: [
      'Zero-hallucination citation retrieval from approved docs',
      'Multi-language web widget & WhatsApp Cloud API support',
      'Live appointment scheduling & order status lookups',
    ],
  },
  {
    number: '03',
    category: 'Back-Office Systems',
    title: 'Custom AI Workflows & Document Orchestration',
    summary:
      'Eliminate repetitive spreadsheet reconciliation, PDF invoice parsing, lab report routing, and compliance reviews using resilient server-side webhook pipelines.',
    timeline: '21–30 Days Delivery',
    deliverables: [
      'Automated PDF/invoice extraction with structured validation',
      'Scheduled ERP, billing & Slack operational alerts',
      'Auditable execution logs & failure retry safeguards',
    ],
  },
  {
    number: '04',
    category: 'Venture Engineering',
    title: 'Custom Vertical SaaS MVP & Portal Builds',
    summary:
      'Architect and launch commercial multi-tenant SaaS applications on React, TypeScript, Cloudflare, and Google Firebase with role-based access and subscription billing.',
    timeline: '30–45 Days Delivery',
    deliverables: [
      'Isolated multi-branch tenant data model & security rules',
      'Client portal, admin dashboard & usage telemetry',
      'Production CI/CD deployment with 99.9% uptime target',
    ],
  },
];

export function ServicePage() {
  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[420px]"
      >
        <div className="absolute -top-32 left-1/4 w-[480px] h-[480px] rounded-full bg-[#10B981]/[0.10] blur-[120px]" />
        <div className="absolute -top-24 right-1/4 w-[400px] h-[400px] rounded-full bg-[#FBBF24]/[0.08] blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-16 space-y-16">
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-slate-800/70">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#10B981] mb-2">AI Automation Agency</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Production AI &amp; <span className="text-metallic">Automation Services</span>
            </h1>
            <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
              We replace fragmented manual workflows and slow response queues with auditable,
              API-first AI systems engineered around your existing sales, clinical, and operations
              stack.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/pricing"
              className="px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
            >
              View Retainer Plans
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
            >
              Scope a Project
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        <section>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {SERVICES.map((service) => (
              <article
                key={service.number}
                className="glass-card-navy-gold rounded-xl p-7 flex flex-col justify-between h-full"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-3">
                    <span className="font-mono tabular-nums font-semibold text-[#FBBF24]">
                      {service.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{service.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#10B981] font-medium">{service.timeline}</span>
                  </div>

                  <h2 className="font-display text-xl font-semibold text-white">
                    {service.title}
                  </h2>
                  <p className="mt-2.5 text-sm text-[#94A3B8] leading-relaxed">
                    {service.summary}
                  </p>

                  <ul className="mt-5 pt-5 border-t border-slate-800/70 space-y-2.5 text-xs text-slate-300">
                    {service.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-[#FBBF24]/15 flex items-center justify-between gap-4">
                  <Link
                    to="/pricing"
                    className="text-xs font-medium text-[#10B981] hover:text-[#FBBF24] transition-colors whitespace-nowrap"
                  >
                    Compare Retainer Tiers →
                  </Link>
                  <Link
                    to="/contact"
                    className="px-4 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
                  >
                    Request Service Scope
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="pt-12 border-t border-slate-800/70">
          <div className="glass-card rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-xl font-semibold text-white">
                Looking for Ready-to-Deploy Vertical Software Instead?
              </h2>
              <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                Explore our commercial SaaS lineup—including MediCore HMS, FlowSync CRM, and
                LexVault AI—available with instant 14-day trials.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/products"
                className="px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                Explore Products
              </Link>
              <Link
                to="/contact"
                className="px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
              >
                Book Free Architecture Audit
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
