'use client';

import { Bell, AlertTriangle, Loader2 } from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
interface PushNotificationSettingsProps {
  className?: string;
}

export function PushNotificationSettings({ className }: PushNotificationSettingsProps) {
  const { t } = useTranslation();
  const { isSupported, permission, isSubscribed, isLoading, error, subscribe, unsubscribe } =
    usePushNotifications();

  if (!isSupported) {
    return (
      <div className={`p-4 bg-white/75 backdrop-blur-xl rounded-xl border border-white/65 ${className || ''}`}>
        <div className="flex items-center gap-3 text-gray-500">
          <Bell size={20} />
          <span className="text-sm">{t('push.notSupported')}</span>
        </div>
      </div>
    );
  }

  // Permission not yet requested — show a friendly prompt
  if (permission === 'default') {
    return (
      <div className={`p-5 bg-gradient-to-r from-[#6c8aff]/10 to-[#5b7eff]/10 border border-[#8ba4ff]/20 rounded-xl ${className || ''}`}>
        <div className="flex items-start gap-4">
          <div className="p-2.5 bg-[#6c8aff]/10 rounded-xl text-[#5b7eff] shrink-0">
            <Bell size={24} />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900">{t('push.enableTitle')}</h4>
            <p className="text-sm text-gray-500 mt-1">
              {t('push.enableDescription')}
            </p>
            {error && <p className="text-sm text-red-400 mt-1">{error}</p>}
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                onClick={subscribe}
                disabled={isLoading}
                className="bg-[#6c8aff] hover:bg-[#5b7eff]"
              >
                {isLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : t('push.enable')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (permission === 'denied') {
    return (
      <div className={`p-5 bg-amber-500/10 border border-amber-500/20 rounded-xl ${className || ''}`}>
        <div className="flex items-start gap-4">
          <div className="p-2.5 bg-amber-500/10 rounded-xl text-amber-400 shrink-0">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h4 className="font-semibold text-amber-400">{t('push.blockedTitle')}</h4>
            <p className="text-sm text-amber-400/80 mt-1">
              {t('push.blockedDescription')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`p-5 bg-white/75 backdrop-blur-xl border border-white/65 rounded-xl ${className || ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl ${isSubscribed ? 'bg-[#22c55e]/10 text-[#22c55e]' : 'bg-[#f3f4f6] text-gray-500'}`}
          >
            <Bell size={20} />
          </div>
          <div>
            <h4 className="font-medium text-gray-900">{t('push.title')}</h4>
            <p className="text-sm text-gray-500 mt-1">
              {isSubscribed
                ? t('push.subscribedDescription')
                : t('push.unsubscribedDescription')}
            </p>
            {error && <p className="text-sm text-red-400 mt-1">{error}</p>}
          </div>
        </div>

        <Button
          variant={isSubscribed ? 'outline' : 'primary'}
          size="sm"
          onClick={isSubscribed ? unsubscribe : subscribe}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : isSubscribed ? (
            t('push.disable')
          ) : (
            t('push.enable')
          )}
        </Button>
      </div>
    </div>
  );
}
