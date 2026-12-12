import { Link } from 'react-router-dom';
import { SafeImage } from '../components/SafeImage';

const PROCESS_STEPS = [
  {
    step: '01. Operational Audit & Bottleneck Mapping',
    detail:
      'We shadow your existing sales, clinical, or back-office workflows to quantify manual labor hours, response delays, and integration gaps before writing a single line of code.',
  },
  {
    step: '02. Zero-Trust Architecture & Data Modeling',
    detail:
      'Every automation and SaaS tenant is designed around strict schema validation, role-based access rules in Firestore, and minimal-latency edge execution on Cloudflare.',
  },
  {
    step: '03. Production Build & Channel Integration',
    detail:
      'Our engineers deploy WhatsApp Business APIs, RAG knowledge pipelines, and custom React portals with deterministic error handling and human-in-the-loop escalation.',
  },
  {
    step: '04. Observability & Continuous Iteration',
    detail:
      'Post-launch, we monitor conversion metrics, token efficiency, and workflow reliability—shipping weekly refinements as your volume scales.',
  },
];

const TECH_STACK = [
  { name: 'Cloudflare Pages & Workers', domain: 'Global edge hosting & low-latency APIs' },
  { name: 'Google Firebase & Firestore', domain: 'Real-time NoSQL persistence & Auth RBAC' },
  { name: 'TypeScript & React', domain: 'Strictly typed SaaS interfaces & portals' },
  { name: 'Gemini AI & Structured Agents', domain: 'Grounded reasoning, extraction & routing' },
  { name: 'WhatsApp Business Cloud API', domain: 'Verified conversational lead pipelines' },
  { name: 'CRM & ERP Webhooks', domain: 'HubSpot, Pipedrive, Zoho & custom REST sync' },
];

export function AboutPage() {
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[420px]">
        <div className="absolute -top-32 left-1/4 w-[480px] h-[480px] rounded-full bg-[#10B981]/[0.10] blur-[120px]" />
        <div className="absolute -top-24 right-1/4 w-[400px] h-[400px] rounded-full bg-[#FBBF24]/[0.08] blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-16 space-y-20">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#10B981] mb-3">About GrowBizAI</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              An AI Engineering Agency and SaaS Venture Studio Built for{' '}
              <span className="text-metallic">Operational Clarity</span>
            </h1>
            <p className="mt-4 text-base text-[#94A3B8] leading-relaxed">
              GrowBizAI combines custom enterprise AI automation with repeatable vertical SaaS
              products. Instead of building fragile prototype scripts, we ship durable systems that
              cut operational overhead and run cleanly at scale.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-slate-800/70">
              <div>
                <h2 className="font-display text-base font-semibold text-white">Our Mission</h2>
                <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                  Make deterministic AI automation and vertical SaaS accessible to clinics, agencies,
                  and growing B2B operators worldwide without enterprise lock-in.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-white">Our Vision</h2>
                <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                  A lean venture studio launching category-leading operational software—starting with
                  MediCore HMS and FlowSync CRM—backed by real agency field insights.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-xl overflow-hidden glass-card">
              <SafeImage
                src="/src/assets/images/about_venture_lab_1796569723706.jpg"
                alt="GrowBizAI senior engineering team collaborating"
                fallbackLabel="GrowBizAI Venture Studio"
                className="w-full h-full lg:h-full object-cover"
              />
            </div>
          </div>
        </section>

        <section className="pt-16 border-t border-slate-800/70">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#10B981] mb-2">Delivery Methodology</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              How We Take AI and SaaS Systems from{' '}
              <span className="text-metallic">Scope to Production</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PROCESS_STEPS.map((item) => (
              <div
                key={item.step}
                className="glass-card glass-card-hover rounded-xl p-7"
              >
                <h3 className="font-display text-lg font-semibold text-white">{item.step}</h3>
                <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-16 border-t border-slate-800/70">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-medium text-[#10B981] mb-2">Infrastructure Stack</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Core <span className="text-metallic">Engineering Expertise</span>
              </h2>
            </div>
            <Link
              to="/contact"
              className="px-5 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
            >
              Schedule Technical Discovery
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {TECH_STACK.map((tech) => (
              <div
                key={tech.name}
                className="glass-card glass-card-hover rounded-xl p-6"
              >
                <h3 className="font-display text-base font-semibold text-white">{tech.name}</h3>
                <p className="mt-1.5 text-sm text-[#94A3B8]">{tech.domain}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
