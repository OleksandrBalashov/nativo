'use client'

import { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Flame, Trophy, Star, Target, ChevronRight, Zap, Award } from 'lucide-react'

const LEVEL_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  newcomer: { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200' },
  rising: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-200' },
  master: { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-200' },
  expert: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-200' },
  legend: { bg: 'bg-gradient-to-r from-amber-50 to-yellow-50', text: 'text-amber-700', border: 'border-amber-300' },
}

export function ProviderGamification() {
  const { t } = useTranslation()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/gamification')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setData(d) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading || !data) return null

  const { gamification: g, achievements, levelInfo } = data
  const colors = LEVEL_COLORS[g.level] || LEVEL_COLORS.newcomer
  const xpProgress = levelInfo.nextThreshold
    ? Math.round((g.xp / levelInfo.nextThreshold) * 100)
    : 100
  const questProgress = g.monthly_quest_target
    ? Math.round((g.monthly_quest_progress / g.monthly_quest_target) * 100)
    : 0

  return (
    <div className="space-y-4">
      {/* Level & XP Card */}
      <div className={`rounded-2xl border ${colors.border} ${colors.bg} p-5`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy size={18} className={colors.text} />
            <span className="text-sm font-semibold text-gray-900">{t('gamification.level')}</span>
          </div>
          <span className={`text-sm font-bold ${colors.text} px-3 py-1 rounded-full border ${colors.border} bg-white/50`}>
            {t(`gamification.levels.${g.level}`)}
          </span>
        </div>

        {/* XP Progress */}
        <div className="mb-2">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>{g.xp} {t('gamification.xp')}</span>
            {levelInfo.nextLevel && (
              <span>{levelInfo.xpForNext} {t('gamification.xp')} → {t(`gamification.levels.${levelInfo.nextLevel}`)}</span>
            )}
          </div>
          <div className="w-full bg-gray-200/60 rounded-full h-2">
            <div
              className="h-2 rounded-full bg-[#6c8aff] transition-all duration-500"
              style={{ width: `${Math.min(100, xpProgress)}%` }}
            />
          </div>
        </div>

        {/* Streak */}
        <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-200/50">
          <div className="flex items-center gap-1.5">
            <Flame size={16} className={g.response_streak >= 7 ? 'text-orange-500' : 'text-gray-400'} />
            <span className="text-sm font-medium text-gray-700">
              {g.response_streak} {t('gamification.days')}
            </span>
          </div>
          <span className="text-xs text-gray-400">{t('gamification.streakTitle')}</span>
          {g.response_streak >= 7 && (
            <span className="ml-auto text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-medium">
              🔥
            </span>
          )}
        </div>
      </div>

      {/* Monthly Quest */}
      <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <Target size={16} className="text-[#6c8aff]" />
          <span className="text-sm font-semibold text-gray-900">{t('gamification.quest')}</span>
        </div>
        <p className="text-xs text-gray-500 mb-2">
          {t('gamification.questTarget').replace('{target}', String(g.monthly_quest_target))}
        </p>
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-gray-100 rounded-full h-2.5">
            <div
              className="h-2.5 rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${Math.min(100, questProgress)}%` }}
            />
          </div>
          <span className="text-xs font-medium text-gray-600">
            {g.monthly_quest_progress}/{g.monthly_quest_target}
          </span>
        </div>
        {questProgress >= 100 && (
          <p className="text-xs text-emerald-600 font-medium mt-2">
            {t('gamification.questComplete')}
          </p>
        )}
      </div>

      {/* Achievements */}
      {achievements.all.length > 0 && (
        <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <Award size={16} className="text-amber-500" />
            <span className="text-sm font-semibold text-gray-900">{t('gamification.achievements')}</span>
            <span className="ml-auto text-xs text-gray-400">
              {achievements.earned.length}/{achievements.all.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {achievements.all.map((a: any) => {
              const isEarned = achievements.earned.some((e: any) => e.achievement_id === a.id)
              return (
                <div
                  key={a.id}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg transition-all ${
                    isEarned
                      ? 'bg-amber-50 border border-amber-200 scale-100'
                      : 'bg-gray-50 border border-gray-100 opacity-30 grayscale'
                  }`}
                  title={a.slug}
                >
                  {a.icon}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
