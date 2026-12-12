export function TermsPage() {
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[360px]">
        <div className="absolute -top-32 right-1/3 w-[440px] h-[440px] rounded-full bg-[#7C3AED]/[0.10] blur-[120px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="pb-8 border-b border-slate-800/70">
          <p className="text-xs font-medium text-cyan-300 mb-2">Legal Documentation</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Terms &amp; <span className="text-metallic">Conditions</span>
          </h1>
          <p className="mt-2 text-xs text-[#94A3B8]">
            Last Updated: December 2026 · GrowBizAI Venture Studio
          </p>
        </div>

        <div className="mt-10 glass-card rounded-xl p-6 sm:p-10 space-y-8 text-sm text-[#94A3B8] leading-relaxed">
          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing GrowBizAI, requesting an AI consultation, or subscribing to any GrowBizAI
              SaaS platform (including MediCore HMS, FlowSync CRM, or LexVault AI), you agree to be
              bound by these Terms &amp; Conditions on behalf of yourself or the organization you
              represent.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              2. SaaS Licensing, Free Trials &amp; Billing
            </h2>
            <p>
              Eligible SaaS plans include a 14-day free trial period. Following trial expiration or
              manual workspace activation, subscriptions renew on a Monthly or Annual cycle in USD at
              the rate published on the Pricing page at the time of activation. Clients may cancel a
              subscription directly from the Client Portal prior to the next renewal date to avoid
              subsequent charges.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              3. Refund &amp; Retainer Cancellation Policy
            </h2>
            <p>
              SaaS subscription fees are refundable within 7 calendar days of initial paid activation
              if critical platform uptime falls below our 99.9% SLA. Custom AI Automation Agency
              retainers and sprint engagements are billed per milestone or monthly allocation; work
              already delivered in an active sprint is non-refundable, and recurring retainers may be
              paused with 14 days written notice.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              4. Acceptable Use &amp; AI Compliance
            </h2>
            <p>
              Users may not use GrowBizAI platforms or automation pipelines to transmit unlawful spam,
              violate WhatsApp Business or carrier messaging policies, bypass tenant security rules,
              or scrape restricted endpoints. Healthcare clients using MediCore HMS remain responsible
              for obtaining appropriate patient consent under local clinical regulations.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              5. Intellectual Property &amp; Custom Deliverables
            </h2>
            <p>
              GrowBizAI retains all intellectual property rights in its core SaaS products and
              proprietary frameworks. Upon full payment for Custom Agency Retainer projects, clients
              receive full commercial ownership of custom integration scripts and bespoke workflow
              configurations built exclusively for their organization.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              6. Limitation of Liability &amp; Contact
            </h2>
            <p>
              To the maximum extent permitted by law, GrowBizAI’s aggregate liability for any claim
              arising from SaaS or agency services is limited to the fees paid by the client in the
              preceding three (3) months. Questions regarding these terms may be sent to{' '}
              <a href="mailto:legal@growbizai.io" className="text-cyan-300 hover:underline">
                legal@growbizai.io
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
