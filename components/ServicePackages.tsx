'use client'

import { Check, Package } from 'lucide-react'
import { T } from '@/components/T'

interface ServicePackage {
  id: string
  tier: 'basic' | 'standard' | 'premium'
  title: string
  description: string | null
  price: number
  currency: string
  delivery_time: string | null
  features: string[]
}

interface ServicePackagesProps {
  packages: ServicePackage[]
  onContact?: (tier: string) => void
}

const TIER_CONFIG = {
  basic: {
    label: 'Basic',
    color: 'text-gray-700',
    bg: 'bg-gray-50',
    border: 'border-gray-200',
    badge: 'bg-gray-100 text-gray-600',
    ring: '',
  },
  standard: {
    label: 'Standard',
    color: 'text-[#5b7eff]',
    bg: 'bg-[#6c8aff]/5',
    border: 'border-[#6c8aff]/30',
    badge: 'bg-[#6c8aff]/10 text-[#5b7eff]',
    ring: 'ring-1 ring-[#6c8aff]/20',
  },
  premium: {
    label: 'Premium',
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-300/50',
    badge: 'bg-amber-100 text-amber-600',
    ring: 'ring-1 ring-amber-200/50',
  },
}

export function ServicePackages({ packages, onContact }: ServicePackagesProps) {
  if (!packages || packages.length === 0) return null

  const sorted = [...packages].sort((a, b) => {
    const order = { basic: 0, standard: 1, premium: 2 }
    return order[a.tier] - order[b.tier]
  })

  return (
    <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-6 hover:bg-white/88 hover:shadow-glass-hover hover:border-white/80 transition-colors">
      <div className="flex items-center gap-2 mb-5">
        <Package size={20} className="text-[#5b7eff]" />
        <h2 className="text-xl font-semibold text-[#111827]">
          <T k="packages.title" />
        </h2>
      </div>

      <div className={`grid gap-4 ${sorted.length === 1 ? 'grid-cols-1 max-w-sm' : sorted.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {sorted.map((pkg) => {
          const config = TIER_CONFIG[pkg.tier]
          const isPopular = pkg.tier === 'standard'

          return (
            <div
              key={pkg.id}
              className={`relative rounded-2xl border-2 p-5 transition-all duration-300 ${config.border} ${config.ring} ${isPopular ? 'scale-[1.02]' : ''}`}
            >
              {isPopular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 text-xs font-semibold bg-[#6c8aff] text-white rounded-full">
                  <T k="packages.popular" />
                </span>
              )}

              <div className="mb-4">
                <span className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full mb-2 ${config.badge}`}>
                  {config.label}
                </span>
                <h3 className="font-semibold text-[#111827] text-base">{pkg.title}</h3>
                {pkg.description && (
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">{pkg.description}</p>
                )}
              </div>

              <div className="mb-4">
                <span className="text-2xl font-bold text-[#111827]">
                  {Number(pkg.price).toLocaleString('de-DE')}
                </span>
                <span className="text-sm text-gray-500 ml-1">{pkg.currency}</span>
              </div>

              {pkg.delivery_time && (
                <p className="text-xs text-gray-500 mb-3">
                  <T k="packages.deliveryTime" />: {pkg.delivery_time}
                </p>
              )}

              {pkg.features.length > 0 && (
                <ul className="space-y-2 mb-4">
                  {pkg.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                      <Check size={16} className="text-[#22c55e] flex-shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              )}

              {onContact && (
                <button
                  onClick={() => onContact(pkg.tier)}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-300 ${
                    isPopular
                      ? 'bg-gradient-to-r from-[#6c8aff] to-[#5b7eff] text-white hover:shadow-md'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <T k="packages.choose" />
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
