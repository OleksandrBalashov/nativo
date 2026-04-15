'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatRelativeTime, formatPriceRange, categoryIcons, getCategoryName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { FireIcon, LocationIcon, CurrencyIcon, MessageIcon } from '@/components/icons/CategoryIcons';
import { Zap, ShieldCheck, ArrowRight } from 'lucide-react';
import type { RequestWithRelations } from '@/types';

interface RequestCardProps {
  request: RequestWithRelations;
  showRespond?: boolean;
}

const LANG_LABELS: Record<string, string> = {
  uk: 'Українська', ru: 'Русский', tr: 'Türkçe', ar: 'العربية',
  pl: 'Polski', ro: 'Română', de: 'Deutsch', en: 'English',
};

const statusStyles: Record<string, string> = {
  open: 'bg-[#22c55e]/10 text-[#4ade80] border-[#22c55e]/15',
  in_progress: 'bg-[#6c8aff]/10 text-[#5b7eff] border-[#6c8aff]/15',
  completed: 'bg-[#f3f4f6] text-gray-500 border-gray-200',
  cancelled: 'bg-red-500/10 text-red-400 border-red-500/15',
};

export function RequestCard({ request, showRespond = true }: RequestCardProps) {
  const { t, language } = useTranslation();
  const categoryIcon = request.categories?.slug ? categoryIcons[request.categories.slug] : '📋';
  const statusLabel = t(`requests.status.${request.status}`) || request.status;
  const statusStyle = statusStyles[request.status] || statusStyles.open;
  const isUrgent = (request as any).is_urgent;
  const isQuick = (request as any).is_quick;
  const requireVerified = (request as any).require_verified;

  return (
    <div role="article" className={`group relative overflow-hidden rounded-2xl bg-white/75 backdrop-blur-xl border transition-all duration-500 ease-out hover:bg-white/88 hover:border-white/80 hover:shadow-glass-hover hover:-translate-y-1 ${isUrgent ? 'border-orange-500/30' : 'border-white/65'}`}>
      {/* Status indicator line */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${isUrgent ? 'bg-orange-500/50' : request.status === 'open' ? 'bg-[#22c55e]/50' : request.status === 'in_progress' ? 'bg-[#6c8aff]/50' : 'bg-white/[0.04]'}`} />

      <div className="p-5">
        {/* Badges row */}
        <div className="flex flex-wrap gap-2 mb-3">
          {isUrgent && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/15 text-xs font-semibold">
              <FireIcon size={14} className="text-orange-400" />
              {t('requests.card.urgent')}
            </div>
          )}
          {isQuick && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6c8aff]/10 text-[#5b7eff] border border-[#6c8aff]/15 text-xs font-semibold">
              <Zap size={12} />
              {t('quickRequest.badge')}
            </div>
          )}
          {requireVerified && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22c55e]/10 text-[#4ade80] text-xs font-semibold border border-[#22c55e]/15">
              <ShieldCheck size={12} />
              {t('verified.badge')}
            </div>
          )}
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <Link href={`/requests/${request.id}`} className="flex-1 min-w-0 group/link">
            <h3 className="font-semibold text-gray-900 group-hover/link:text-[#5b7eff] transition-colors duration-300 line-clamp-1" title={request.title}>
              {request.title}
            </h3>
          </Link>
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${statusStyle}`}>
            {request.status === 'open' && <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 animate-pulse" />}
            {statusLabel}
          </span>
        </div>

        {/* Category & Location */}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f3f4f6] text-sm text-gray-500">
            <span>{categoryIcon}</span>
            <span>{getCategoryName(request.categories, language) || t('requests.card.defaultCategory')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f3f4f6] text-sm text-gray-500">
            <LocationIcon size={16} className="text-gray-500" />
            <span>{request.city}</span>
          </span>
        </div>

        {/* Preferred languages */}
        {(request as any).preferred_languages?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {((request as any).preferred_languages as string[]).map((lang) => (
              <span key={lang} className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#6c8aff]/8 text-[#5b7eff] text-xs border border-[#6c8aff]/15">
                {LANG_LABELS[lang] || lang}
              </span>
            ))}
          </div>
        )}

        {/* Description */}
        <p className="mt-3 text-sm text-gray-500 line-clamp-2 leading-relaxed">
          {request.description}
        </p>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/50">
          <div className="flex items-center gap-4">
            {/* Budget */}
            {(request.budget_from || request.budget_to) && (
              <div className="flex items-center gap-1.5">
                <CurrencyIcon size={18} className="text-[#5b7eff]" />
                <span className="font-medium text-gray-900">
                  {formatPriceRange(request.budget_from ?? undefined, request.budget_to ?? undefined, undefined, t)}
                </span>
              </div>
            )}

            {/* Responses */}
            <div className="flex items-center gap-1.5 text-gray-500">
              <MessageIcon size={18} className="text-gray-500" />
              <span className="text-sm">{t('requests.card.responseCount', { count: request.responses_count })}</span>
            </div>
          </div>

          {/* Time */}
          <span className="text-xs text-gray-500 bg-[#f3f4f6] px-2 py-1 rounded-full">
            {formatRelativeTime(request.created_at)}
          </span>
        </div>

        {/* Respond Button */}
        {showRespond && request.status === 'open' && (
          <div className="mt-4">
            <Link
              href={`/requests/${request.id}`}
              className="group/btn flex items-center justify-center gap-2 w-full py-3 bg-[#6c8aff]/10 text-[#5b7eff] rounded-2xl hover:bg-[#6c8aff] hover:text-white transition-all duration-300 text-sm font-semibold"
            >
              <span>{t('requests.card.respond')}</span>
              <ArrowRight size={16} className="group-hover/btn:translate-x-1 transition-transform duration-300" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
