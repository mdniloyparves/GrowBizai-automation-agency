import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Mail, ShieldCheck } from 'lucide-react';
import { submitLead } from '../services/firestoreService';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [serviceInterest, setServiceInterest] = useState('WhatsApp & CRM Automation');
  const [budgetRange, setBudgetRange] = useState('Custom Project ($3,000 - $10,000)');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    message?: string;
  }>({});

  const clearFieldError = (field: 'name' | 'email' | 'message') => {
    if (error) setError(null);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    const nextErrors: { name?: string; email?: string; message?: string } = {};
    if (trimmedName.length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid business email address.';
    }
    if (trimmedMessage.length < 5) {
      nextErrors.message = 'Please describe your workflow or project goals (min 5 characters).';
    }

    if (nextErrors.name || nextErrors.email || nextErrors.message) {
      setFieldErrors(nextErrors);
      setError(
        nextErrors.name ||
          nextErrors.email ||
          nextErrors.message ||
          'Please complete all required fields.',
      );
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const created = await submitLead({
        name: trimmedName,
        email: trimmedEmail,
        company: company.trim(),
        serviceInterest,
        budgetRange,
        message: trimmedMessage,
      });
      setSubmittedId(created.id);
      setName('');
      setEmail('');
      setCompany('');
      setMessage('');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'Unable to submit your consultation request right now. Please try again or email growbizaiautomation@gmail.com.';
      setError(friendlyMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden h-[420px]"
      >
        <div className="absolute -top-32 left-1/4 w-[480px] h-[480px] rounded-full bg-[#10B981]/[0.10] blur-[120px]" />
        <div className="absolute -top-24 right-1/4 w-[400px] h-[400px] rounded-full bg-[#FBBF24]/[0.08] blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="max-w-2xl pb-12 border-b border-slate-800/70">
          <p className="text-xs font-medium text-[#10B981] mb-2">Direct Engineering Inquiry</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Contact <span className="text-metallic">GrowBizAI Studio</span>
          </h1>
          <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
            Share your operational bottleneck, AI automation scope, or multi-branch SaaS licensing
            request. Our lead systems architect responds within one business day.
          </p>
        </div>

        <div className="pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="glass-card-navy-gold rounded-xl p-7 space-y-6">
              <div>
                <p className="text-xs font-medium text-[#FBBF24] mb-2">Studio Channels</p>
                <h2 className="font-display text-xl font-semibold text-white">
                  Speak Directly With Engineering
                </h2>
                <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                  Every inquiry is reviewed directly by our architecture team—never routed through
                  automated sales drip queues.
                </p>
              </div>

              <div className="space-y-4 pt-5 border-t border-slate-800/70 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#FBBF24] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-white">Email</p>
                    <a
                      href="mailto:growbizaiautomation@gmail.com"
                      className="text-xs text-[#10B981] hover:text-[#FBBF24] transition-colors"
                    >
                      growbizaiautomation@gmail.com
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#FBBF24] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-white">Response SLA</p>
                    <p className="text-xs text-[#94A3B8]">
                      Within 1 business day with technical scope and timeline
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#FBBF24] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-white">Deployment Stack</p>
                    <p className="text-xs text-[#94A3B8]">
                      Cloudflare Workers, Google Firebase &amp; WhatsApp Business API
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-800/70 flex flex-wrap gap-3">
                <Link
                  to="/products"
                  className="px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                >
                  Browse Products
                </Link>
                <Link
                  to="/service"
                  className="px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                >
                  Explore Services
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 glass-card rounded-xl p-6 sm:p-8">
            {submittedId ? (
              <div className="py-6 space-y-4" role="status" aria-live="polite">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Consultation Request Received
                    </h2>
                    <p className="text-sm text-[#94A3B8] mt-1 leading-relaxed">
                      Your message has been logged for review by our engineering directors.
                      Reference ID:{' '}
                      <span className="font-mono text-xs text-[#FBBF24]">{submittedId}</span>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedId(null)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={120}
                      aria-invalid={Boolean(fieldErrors.name)}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Alex Morgan"
                      className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                        fieldErrors.name ? 'border-rose-500/80 focus:border-rose-400' : ''
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Business Email *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={200}
                      aria-invalid={Boolean(fieldErrors.email)}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="alex@company.com"
                      className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                        fieldErrors.email ? 'border-rose-500/80 focus:border-rose-400' : ''
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="contact-company" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Company / Organization
                    </label>
                    <input
                      id="contact-company"
                      type="text"
                      maxLength={140}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Acme Health Ltd."
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-service" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Primary Interest
                    </label>
                    <select
                      id="contact-service"
                      value={serviceInterest}
                      onChange={(e) => setServiceInterest(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    >
                      <option value="WhatsApp & CRM Automation">WhatsApp &amp; CRM Automation</option>
                      <option value="AI Chatbots & Support Agents">AI Chatbots &amp; Support Agents</option>
                      <option value="Personal AI Assistant SaaS">Personal AI Assistant SaaS</option>
                      <option value="LexVault AI / Compliance SaaS">LexVault AI / Compliance SaaS</option>
                      <option value="Custom AI Workflows">Custom AI Workflows</option>
                      <option value="MediCore HMS / SaaS Licensing">MediCore HMS / SaaS Licensing</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-budget" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Estimated Budget
                    </label>
                    <select
                      id="contact-budget"
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                    >
                      <option value="Personal AI Assistant ($49/mo, 14-day free trial)">
                        Personal AI Assistant ($49/mo · 14-Day Free Trial Included)
                      </option>
                      <option value="SaaS Plan ($19 - $199/mo)">SaaS Plan ($19 - $199/mo)</option>
                      <option value="Automation Sprint ($2,400/mo)">
                        Automation Sprint ($2,400/mo)
                      </option>
                      <option value="Venture AI Retainer ($4,800/mo)">
                        Venture AI Retainer ($4,800/mo)
                      </option>
                      <option value="Custom Project ($3,000 - $10,000)">
                        Custom Project ($3,000 - $10,000)
                      </option>
                      <option value="Enterprise Scope ($10,000+)">
                        Enterprise Scope ($10,000+)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Project Scope &amp; Goals *
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    maxLength={2000}
                    aria-invalid={Boolean(fieldErrors.message)}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      clearFieldError('message');
                    }}
                    placeholder="Describe the manual processes you want to automate or the SaaS product deployment you need..."
                    className={`w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg ${
                      fieldErrors.message ? 'border-rose-500/80 focus:border-rose-400' : ''
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.message}</p>
                  )}
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/60 rounded-lg p-3"
                  >
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 text-sm font-semibold btn-gold-glow disabled:opacity-50 rounded-lg"
                  >
                    {submitting ? 'Sending Message...' : 'Send Inquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
