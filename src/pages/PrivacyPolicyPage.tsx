export function PrivacyPolicyPage() {
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[360px]">
        <div className="absolute -top-32 left-1/3 w-[440px] h-[440px] rounded-full bg-[#4F46E5]/[0.10] blur-[120px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="pb-8 border-b border-slate-800/70">
          <p className="text-xs font-medium text-cyan-300 mb-2">Legal Documentation</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Privacy <span className="text-metallic">Policy</span>
          </h1>
          <p className="mt-2 text-xs text-[#94A3B8]">
            Effective Date: December 2026 · GrowBizAI Venture Studio
          </p>
        </div>

        <div className="mt-10 glass-card rounded-xl p-6 sm:p-10 space-y-8 text-sm text-[#94A3B8] leading-relaxed">
          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              1. Scope &amp; Data Controller
            </h2>
            <p>
              GrowBizAI (“we,” “our,” or “us”) operates the GrowBizAI web platform, AI automation
              agency services, and proprietary SaaS products including MediCore HMS and FlowSync CRM.
              This Privacy Policy governs personal information collected through our public website,
              consultation forms, Client Portal, and SaaS subscriptions in alignment with the EU
              General Data Protection Regulation (GDPR) and international privacy standards.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              2. Categories of Information We Collect
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-[#94A3B8]">
              <li>
                <strong className="text-slate-200">Account &amp; Identity Data:</strong> Name, verified email address,
                organization name, and authentication identifiers provisioned via Google Firebase
                Authentication.
              </li>
              <li>
                <strong className="text-slate-200">Subscription &amp; Licensing Records:</strong> Selected SaaS products, billing
                cadence, subscription status, and renewal timestamps stored in Google Cloud Firestore.
              </li>
              <li>
                <strong className="text-slate-200">Consultation &amp; Lead Inquiries:</strong> Business contact details, project
                budgets, and operational requirements voluntarily submitted through our Lead Capture
                form.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              3. Lawful Basis &amp; Purpose of Processing
            </h2>
            <p>
              We process personal data strictly to: (a) provision and authenticate Client Portal
              workspaces; (b) respond to consultation requests under legitimate business interest or
              pre-contractual necessity; (c) enforce role-based access security and prevent
              unauthorized data modification; and (d) fulfill statutory billing and compliance
              obligations. We never sell or rent customer data to third-party data brokers.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              4. AI Processing &amp; Zero-Training Guarantee
            </h2>
            <p>
              Operational prompts, CRM records, and healthcare or legal workflow data processed
              through GrowBizAI enterprise deployments are transmitted over TLS 1.3 encryption and are
              not used to train public foundational AI models.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              5. Infrastructure, Sub-Processors &amp; Data Retention
            </h2>
            <p>
              Platform infrastructure is hosted on Cloudflare Pages (edge CDN) and Google Cloud
              Firestore (database and authentication). Account and subscription records are retained for
              the duration of your active contract and deleted within 30 days of a verified deletion
              request, unless retention is mandated by financial audit laws.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              6. Your GDPR &amp; Privacy Rights
            </h2>
            <p>
              You retain the right to access, rectify, export, restrict, or erase your personal data,
              as well as to withdraw consent at any time. Submit privacy requests to{' '}
              <a href="mailto:privacy@growbizai.io" className="text-cyan-300 hover:underline">
                privacy@growbizai.io
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
