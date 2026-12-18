import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { MOTION_EASE, MotionReveal } from './MotionGraphics';

interface FaqItem {
  question: string;
  answer: string;
}

interface FaqSectionProps {
  onContactClick: () => void;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What services does GrowBizAI Agency provide?',
    answer:
      'We build 24/7 AI Sales Chatbots, Voice AI Agents, automated WhatsApp & CRM workflows, and ready-to-use SaaS software designed to automate your business and boost sales.',
  },
  {
    question: 'How can AI automation help grow my business?',
    answer:
      'Our AI solutions respond to customers instantly, capture leads automatically, book appointments, and handle repetitive tasks—cutting your workload by up to 80% while increasing conversions.',
  },
  {
    question: 'Do I need technical or coding skills to use your tools?',
    answer:
      'Not at all. We handle the entire setup, integration, and customization for you. Once live, everything runs on autopilot with an easy-to-use dashboard.',
  },
  {
    question: 'Can the AI chatbot and voice agent speak multiple languages?',
    answer:
      'Yes! Our AI agents fluently understand and respond in English, Bangla, and multiple other global languages via both text and natural voice chat.',
  },
  {
    question: 'How fast can you set up an AI system for my business?',
    answer:
      'Most standard AI chatbots and automation workflows are deployed and ready to use within 24 to 72 hours.',
  },
  {
    question: 'Can you integrate the AI with my existing website, WhatsApp, or Facebook?',
    answer:
      'Absolutely. We seamlessly connect our AI tools with your website, WhatsApp Business, Facebook Messenger, Instagram, and existing CRM systems.',
  },
  {
    question: 'How do your subscription plans and pricing work?',
    answer:
      'We offer flexible monthly and yearly subscription plans tailored to your business size, along with custom enterprise packages. You can upgrade, downgrade, or cancel anytime.',
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      'We accept fast and secure digital payments via AirTM as well as major international payment options for hassle-free global transactions.',
  },
  {
    question: 'Is my business and customer data safe with GrowBizAI?',
    answer:
      'Yes. We follow strict data privacy and encryption standards to ensure your business information and client conversations remain 100% secure and confidential.',
  },
  {
    question: 'What kind of support do I get after subscribing?',
    answer:
      'Every plan includes dedicated technical support, regular AI updates, and performance optimization to ensure your system runs smoothly 24/7.',
  },
];

export function FaqSection({ onContactClick }: FaqSectionProps) {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const allExpanded = openIndices.length === FAQ_ITEMS.length;

  const toggleItem = (index: number) => {
    setOpenIndices((prev) =>
      prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index],
    );
  };

  const toggleAll = () => {
    if (allExpanded) {
      setOpenIndices([]);
    } else {
      setOpenIndices(FAQ_ITEMS.map((_, idx) => idx));
    }
  };

  return (
    <section id="faq" className="border-t border-slate-800/70">
      <div className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <MotionReveal className="lg:col-span-4">
            <p className="text-xs font-medium text-[#10B981] mb-2">Frequently Asked Questions</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Everything You Need to Know About{' '}
              <span className="text-metallic">GrowBizAI</span>
            </h2>
            <p className="mt-4 text-sm text-[#94A3B8] leading-relaxed">
              Clear answers on deployment timelines, multilingual AI voice and chat agents,
              supported integrations, AirTM billing, and ongoing 24/7 technical support.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onContactClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                Ask a Specific Question
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleAll}
                className="text-xs font-medium text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap"
              >
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            </div>
          </MotionReveal>

          <MotionReveal delay={0.08} className="lg:col-span-8 border border-slate-800 rounded-xl divide-y divide-slate-800/80 bg-[#091229]/60 overflow-hidden">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndices.includes(index);
              const buttonId = `faq-trigger-${index}`;
              const panelId = `faq-panel-${index}`;
              const indexLabel = String(index + 1).padStart(2, '0');

              return (
                <div key={item.question} className="transition-colors hover:bg-white/[0.015]">
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleItem(index)}
                      className="w-full flex items-start justify-between gap-4 px-6 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60"
                    >
                      <span className="flex items-baseline gap-3.5 min-w-0">
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#10B981] shrink-0">
                          {indexLabel}.
                        </span>
                        <span
                          className={`font-display text-sm sm:text-base font-semibold tracking-tight transition-colors ${
                            isOpen ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {item.question}
                        </span>
                      </span>
                      <motion.span
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ duration: 0.22, ease: MOTION_EASE }}
                        className="shrink-0 mt-1"
                        aria-hidden="true"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-colors ${
                            isOpen ? 'text-[#FBBF24]' : 'text-[#94A3B8]'
                          }`}
                        />
                      </motion.span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: MOTION_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-5 pl-[3.35rem]">
                          <p className="text-sm text-[#94A3B8] leading-relaxed">{item.answer}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}
