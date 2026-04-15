'use client';

import { useState, useEffect } from 'react';
import { Check, Copy, Share2, Link2, Mail } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface ShareButtonsProps {
  url: string;
  title: string;
  description?: string;
}

export function ShareButtons({ url, title, description }: ShareButtonsProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && 'share' in navigator);
  }, []);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedDescription = encodeURIComponent(description || '');

  const shareLinks = {
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
    whatsapp: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
    viber: `viber://forward?text=${encodedTitle}%20${encodedUrl}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodedDescription}%0A%0A${encodedUrl}`,
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = (platform: keyof typeof shareLinks) => {
    const link = shareLinks[platform];
    if (platform === 'email') {
      window.location.href = link;
    } else {
      window.open(link, '_blank', 'width=600,height=400');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: description, url });
      } catch {}
    }
  };

  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-3">{t('share.title')}</p>

      <div className="flex flex-wrap gap-2.5">
        {/* Telegram */}
        <button
          onClick={() => handleShare('telegram')}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#2AABEE]/10 hover:bg-[#2AABEE] text-[#2AABEE] hover:text-white transition-all duration-200"
          title="Telegram"
          aria-label="Share on Telegram"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/>
          </svg>
        </button>

        {/* WhatsApp */}
        <button
          onClick={() => handleShare('whatsapp')}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#25D366]/10 hover:bg-[#25D366] text-[#25D366] hover:text-white transition-all duration-200"
          title="WhatsApp"
          aria-label="Share on WhatsApp"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
        </button>

        {/* Viber */}
        <button
          onClick={() => handleShare('viber')}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#7360F2]/10 hover:bg-[#7360F2] text-[#7360F2] hover:text-white transition-all duration-200"
          title="Viber"
          aria-label="Share on Viber"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11.4.006C9.47.032 5.33.348 3.01 2.47 1.29 4.19.61 6.64.54 9.7c-.07 3.06-.16 8.8 5.39 10.4v2.4s-.04.97.6 1.17c.76.24 1.14-.37 2.47-1.93.72-.85 1.72-2.07 2.47-3.02 4.06.34 7.18-.44 7.54-.56.82-.26 5.5-.86 6.26-7.07.79-6.4-.38-10.43-2.48-12.27C21.48.7 17.47-.08 11.4.006zm.14 1.99c5.3-.13 8.88.38 10.22 1.57 1.6 1.44 2.55 4.96 1.89 10.14-.6 4.9-4.2 5.47-4.87 5.68-.3.09-2.94.76-6.2.56 0 0-2.46 2.97-3.22 3.74-.12.12-.26.17-.35.14-.13-.03-.17-.18-.16-.39l.02-4.06c-4.61-1.27-4.36-5.95-4.3-8.47.06-2.51.58-4.52 1.95-5.88 1.97-1.91 5.73-2.91 5.03-2.04z"/>
            <path d="M16.57 13.68c-.08-.05-.14-.08-.22-.13-.57-.34-1.16-.64-1.67-1.07-.2-.17-.42-.2-.65-.08-.33.18-.63.41-.92.64-.2.16-.38.18-.6.05-1.06-.66-1.88-1.55-2.5-2.63-.15-.26-.13-.46.1-.67.22-.2.46-.4.62-.66.17-.27.12-.56-.02-.83-.28-.55-.56-1.1-.88-1.63-.17-.29-.4-.43-.74-.4-.33.03-.64.12-.92.3-.76.5-1.08 1.22-1.01 2.1.04.54.18 1.06.38 1.56.75 1.9 1.87 3.52 3.4 4.82.49.41 1.02.77 1.58 1.07.54.29 1.1.48 1.72.5.69.02 1.25-.24 1.66-.79.26-.35.37-.75.27-1.18-.07-.32-.3-.5-.58-.67z"/>
            <path d="M12.95 5.28c-.34 0-.34.52 0 .52 2.17.06 3.93 1.77 4.03 4.03.01.34.54.32.53-.02-.12-2.56-2.09-4.42-4.56-4.53z"/>
            <path d="M13.95 6.96c-.33-.02-.36.49-.03.52 1.29.13 1.89.82 1.99 2.12.01.34.54.31.52-.03-.12-1.58-.8-2.45-2.48-2.6z"/>
            <path d="M14.84 8.79c-.33-.02-.37.5-.04.53.6.05.82.45.87 1.02.01.33.54.32.52-.02-.07-.84-.36-1.46-1.35-1.52z"/>
          </svg>
        </button>

        {/* Facebook */}
        <button
          onClick={() => handleShare('facebook')}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#1877F2]/10 hover:bg-[#1877F2] text-[#1877F2] hover:text-white transition-all duration-200"
          title="Facebook"
          aria-label="Share on Facebook"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 1.09.044 1.613.115v3.146c-.427-.044-.72-.065-.975-.065-1.384 0-1.927.52-1.927 1.884v2.478h3.717l-.637 3.668h-3.08v8.312A11.958 11.958 0 0012 24c-.34 0-.675-.014-1.008-.042a12.035 12.035 0 01-1.891-.267z"/>
          </svg>
        </button>

        {/* Email */}
        <button
          onClick={() => handleShare('email')}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-600 text-gray-500 hover:text-white transition-all duration-200"
          title="Email"
          aria-label="Share via Email"
        >
          <Mail size={20} />
        </button>

        {/* Copy Link */}
        <button
          onClick={handleCopyLink}
          className={`w-11 h-11 flex items-center justify-center rounded-xl transition-all duration-200 ${
            copied
              ? 'bg-emerald-100 text-emerald-600'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-600 hover:text-white'
          }`}
          title={copied ? t('share.copied') : t('share.copyLink')}
          aria-label="Copy link"
        >
          {copied ? <Check size={20} /> : <Link2 size={20} />}
        </button>

        {/* Native Share (mobile) */}
        {canNativeShare && (
          <button
            onClick={handleNativeShare}
            className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#6c8aff]/10 hover:bg-[#6c8aff] text-[#6c8aff] hover:text-white transition-all duration-200"
            title={t('share.title')}
            aria-label={t('share.title')}
          >
            <Share2 size={20} />
          </button>
        )}
      </div>

      {copied && (
        <p className="text-xs text-emerald-600 mt-2">{t('share.copied')}</p>
      )}
    </div>
  );
}
