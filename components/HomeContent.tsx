'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { PlumberIcon, ElectricianIcon, MovingIcon, SparklesIcon, CheckIcon } from '@/components/icons/CategoryIcons';
import { ArrowRight } from 'lucide-react';

export function HeroBadge() {
  const { t } = useTranslation();
  return <span className="text-sm font-medium text-gray-500">{t('home.hero.badge')}</span>;
}

const BATCH = 4; // CSS animation is tuned for exactly 4 phrases
const CYCLE_MS = BATCH * 4 * 1000; // 16 s per batch

export function HeroTitle() {
  const { t } = useTranslation();

  // Read all available phrases (up to 8) from i18n
  const pool = [0, 1, 2, 3, 4, 5, 6, 7]
    .map(i => t(`home.hero.titleHighlights.${i}`))
    .filter(h => h && !h.startsWith('home.hero'));
  const allPhrases = pool.length > 0 ? pool : [t('home.hero.titleHighlight')];

  // Rotate through the pool in batches of 4 every full CSS cycle
  const [batchStart, setBatchStart] = useState(0);
  useEffect(() => {
    if (allPhrases.length <= BATCH) return;
    const timer = setInterval(() => {
      setBatchStart(prev => (prev + BATCH) % allPhrases.length);
    }, CYCLE_MS);
    return () => clearInterval(timer);
  }, [allPhrases.length]);

  const phrases = Array.from(
    { length: Math.min(BATCH, allPhrases.length) },
    (_, i) => allPhrases[(batchStart + i) % allPhrases.length]
  );
  const duration = phrases.length * 4; // 16 s

  return (
    <>
      <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-none text-gray-900 text-balance">
        {t('home.hero.title')}
        <span className="sr-only"> {phrases[0]}</span>
      </h1>
      {/* Animated rotator lives OUTSIDE the h1 to avoid overflow bleeding */}
      <div
        className="hero-rotator text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mt-3 mb-8"
        aria-hidden="true"
      >
        {phrases.map((phrase, i) => (
          <span
            key={`${batchStart}-${i}`}
            className="hero-highlight text-gradient"
            style={{
              animationDuration: `${duration}s`,
              animationDelay: `${i * 4}s`,
              lineHeight: '1.2',
            }}
          >
            {phrase}
          </span>
        ))}
      </div>
    </>
  );
}

export function HeroSubtitle() {
  const { t } = useTranslation();
  return (
    <p className="text-lg md:text-xl text-gray-500 mb-12 max-w-2xl mx-auto leading-relaxed">
      {t('home.hero.subtitle')}{' '}
      {t('home.hero.subtitleLine2')}
    </p>
  );
}

export function QuickLinks() {
  const { t } = useTranslation();
  const tags = [
    { key: 'plumber', Icon: PlumberIcon },
    { key: 'electrician', Icon: ElectricianIcon },
    { key: 'moving', Icon: MovingIcon },
    { key: 'cleaning', Icon: SparklesIcon },
  ];

  return (
    <div className="flex flex-wrap justify-center gap-3 mt-10">
      {tags.map((tag) => {
        const label = t(`home.quickLinks.${tag.key}`);
        const IconComponent = tag.Icon;
        return (
          <Link
            key={tag.key}
            href={`/providers?search=${label}`}
            className="group flex items-center gap-2.5 px-5 py-3 bg-white/72 backdrop-blur-md rounded-2xl text-sm font-medium border border-white/65 hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover transition-all duration-300 hover:-translate-y-0.5"
          >
            <IconComponent size={18} className="text-gray-500 group-hover:text-[#5b7eff] transition-colors duration-300" />
            <span className="text-gray-500 group-hover:text-gray-900 transition-colors duration-300">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function HeroStats() {
  const { t } = useTranslation();
  return (
    <div className="relative z-10 grid grid-cols-3 gap-6 md:gap-12 mt-20 pt-10 border-t border-gray-200">
      {[
        { value: '500+', label: t('home.stats.providers') },
        { value: '2000+', label: t('home.stats.completedJobs') },
        { value: '4.9', label: t('home.stats.avgRating') },
      ].map((stat) => (
        <div key={stat.label} className="text-center">
          <div className="text-3xl md:text-5xl font-bold text-gray-900 tracking-tight">{stat.value}</div>
          <div className="text-sm text-gray-500 mt-2 font-medium">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}

export function SectionBadge({ translationKey }: { translationKey: string }) {
  const { t } = useTranslation();
  return <>{t(translationKey)}</>;
}

export function SectionTitle({ translationKey }: { translationKey: string }) {
  const { t } = useTranslation();
  return <>{t(translationKey)}</>;
}

export function ViewAllButton({ href, translationKey, light = false }: { href: string; translationKey: string; light?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="text-center mt-14">
      <Link href={href}>
        <Button variant="outline" size="lg" className={`group rounded-2xl transition-all duration-300 ${light ? 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-[#111827]' : 'border-gray-200 text-gray-500 hover:bg-white hover:text-gray-900'}`}>
          {t(translationKey)}
          <ArrowRight size={16} className="ml-2 group-hover:translate-x-1.5 transition-transform duration-300" />
        </Button>
      </Link>
    </div>
  );
}

export function CTASection() {
  const { t } = useTranslation();
  return (
    <div className="max-w-3xl mx-auto text-center">
      <span className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#6c8aff]/8 text-sm font-medium text-[#5b7eff] border border-gray-200 mb-8">
        <span className="w-2 h-2 bg-[#22c55e] rounded-full animate-pulse-soft" />
        {t('home.cta.badge')}
      </span>

      <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-8 tracking-tight text-balance">
        {t('home.cta.title')}
      </h2>
      <p className="text-xl text-gray-500 mb-12 leading-relaxed">
        {t('home.cta.subtitle')}
      </p>

      <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
        <Link href="/become-provider">
          <Button size="lg" className="w-full sm:w-auto rounded-2xl transition-all duration-300">
            {t('home.cta.button')}
            <ArrowRight size={20} className="ml-2" />
          </Button>
        </Link>
        <Link href="/help/providers">
          <Button variant="outline" size="lg" className="w-full sm:w-auto border-gray-200 text-gray-500 hover:bg-white hover:text-gray-900 rounded-2xl transition-all duration-300">
            {t('common.more')}
          </Button>
        </Link>
      </div>

      <div className="grid sm:grid-cols-3 gap-6 max-w-2xl mx-auto">
        {[
          { text: t('home.cta.features.free') },
          { text: t('home.cta.features.noCommission') },
          { text: t('home.cta.features.clients') },
        ].map((item) => (
          <div key={item.text} className="flex items-center justify-center gap-2.5 text-gray-600">
            <span className="w-5 h-5 rounded-full bg-[#22c55e]/10 flex items-center justify-center flex-shrink-0">
              <CheckIcon size={12} className="text-[#22c55e]" />
            </span>
            <span className="text-sm font-medium">{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
