'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface RequestTemplate {
  id: string;
  categoryKey: string;
  categoryId: number;
  titleKey: string;
  descriptionKey: string;
  icon: string;
}

const TEMPLATE_KEYS: RequestTemplate[] = [
  {
    id: 'apartment-cleaning',
    categoryKey: 'requests.templates.categories.cleaning',
    categoryId: 1,
    titleKey: 'requests.templates.apartmentCleaning.title',
    descriptionKey: 'requests.templates.apartmentCleaning.description',
    icon: '🧹',
  },
  {
    id: 'furniture-assembly',
    categoryKey: 'requests.templates.categories.repair',
    categoryId: 2,
    titleKey: 'requests.templates.furnitureAssembly.title',
    descriptionKey: 'requests.templates.furnitureAssembly.description',
    icon: '🔧',
  },
  {
    id: 'moving-help',
    categoryKey: 'requests.templates.categories.moving',
    categoryId: 3,
    titleKey: 'requests.templates.movingHelp.title',
    descriptionKey: 'requests.templates.movingHelp.description',
    icon: '📦',
  },
  {
    id: 'translation',
    categoryKey: 'requests.templates.categories.translation',
    categoryId: 4,
    titleKey: 'requests.templates.translation.title',
    descriptionKey: 'requests.templates.translation.description',
    icon: '📄',
  },
  {
    id: 'anmeldung',
    categoryKey: 'requests.templates.categories.documents',
    categoryId: 5,
    titleKey: 'requests.templates.anmeldung.title',
    descriptionKey: 'requests.templates.anmeldung.description',
    icon: '🏠',
  },
  {
    id: 'electrician',
    categoryKey: 'requests.templates.categories.electrical',
    categoryId: 6,
    titleKey: 'requests.templates.electrician.title',
    descriptionKey: 'requests.templates.electrician.description',
    icon: '⚡',
  },
  {
    id: 'plumber',
    categoryKey: 'requests.templates.categories.plumbing',
    categoryId: 7,
    titleKey: 'requests.templates.plumber.title',
    descriptionKey: 'requests.templates.plumber.description',
    icon: '🔧',
  },
  {
    id: 'childcare',
    categoryKey: 'requests.templates.categories.children',
    categoryId: 8,
    titleKey: 'requests.templates.childcare.title',
    descriptionKey: 'requests.templates.childcare.description',
    icon: '👶',
  },
];

// Resolved template type for external consumers
interface ResolvedRequestTemplate {
  id: string;
  category: string;
  categoryId: number;
  title: string;
  description: string;
  icon: string;
}

interface RequestTemplatesProps {
  onSelect: (template: ResolvedRequestTemplate) => void;
}

export function RequestTemplates({ onSelect }: RequestTemplatesProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const resolveTemplate = (tmpl: RequestTemplate): ResolvedRequestTemplate => ({
    id: tmpl.id,
    category: t(tmpl.categoryKey),
    categoryId: tmpl.categoryId,
    title: t(tmpl.titleKey),
    description: t(tmpl.descriptionKey),
    icon: tmpl.icon,
  });

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-[#6c8aff] hover:text-[#5b7eff] font-medium mb-3 transition-colors duration-300"
      >
        <ChevronDown size={20} className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
        {t('requests.templates.toggleButton')}
      </button>

      {isExpanded && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TEMPLATE_KEYS.map((template) => {
            const resolved = resolveTemplate(template);
            return (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  onSelect(resolved);
                  setIsExpanded(false);
                }}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-white/65 hover:border-[#6c8aff]/30 hover:bg-[#6c8aff]/10 transition-colors duration-300 text-center bg-white/72 backdrop-blur-md"
              >
                <span className="text-2xl">{template.icon}</span>
                <span className="text-sm font-medium text-gray-900 line-clamp-2">
                  {resolved.title}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { TEMPLATE_KEYS as TEMPLATES };
export type { ResolvedRequestTemplate as RequestTemplate };
