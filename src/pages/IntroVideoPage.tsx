import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GrowBizIntroVideo } from '../components/GrowBizIntroVideo';

export function IntroVideoPage() {
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-[#10B981]/[0.09] blur-[120px]" />
        <div className="absolute top-12 right-1/4 w-[440px] h-[440px] rounded-full bg-[#FBBF24]/[0.07] blur-[120px]" />
      </div>

      <div className="max-w-6xl mx-auto px-6 py-12 lg:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#10B981] mb-2">
              GrowBizAI · 60-Second All-16-Product Showcase Film
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Replace Manual Work with{' '}
              <span className="text-metallic">16 Intelligent AI SaaS Systems</span>
            </h1>
            <p className="mt-2.5 text-sm text-[#94A3B8] leading-relaxed">
              Watch our 60-second showcase covering all 16 GrowBizAI SaaS platforms—from MediCore
              HMS, FlowSync CRM, LexVault AI, and OmniBot to ClipForge AI, VoxFlow AI, EduFlow,
              CoachPulse, GrowBiz ERP, and GrowBiz Keyword Pro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
            >
              Explore SaaS Products
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/#consultation"
              className="px-5 py-2.5 text-xs sm:text-sm font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
            >
              Book an AI Consultation
            </Link>
          </div>
        </div>

        <GrowBizIntroVideo showChapterBar />
      </div>
    </div>
  );
}
