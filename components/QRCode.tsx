'use client';

import { useEffect, useState } from 'react';
import { QrCode, X, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import QRCodeLib from 'qrcode';

interface QRCodeProps {
  url: string;
  size?: number;
  providerName?: string;
}

export function QRCode({ url, size = 200, providerName }: QRCodeProps) {
  const { t } = useTranslation();
  const [showQR, setShowQR] = useState(false);
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (showQR && url) {
      // Always encode the live site URL in the QR code, not localhost.
      // NEXT_PUBLIC_SITE_URL may be localhost in .env.local, so we replace the
      // origin with window.location.origin (= real Vercel domain on production).
      // If we ARE on localhost ourselves, fall back to the hardcoded production domain.
      const isLocalhost = /localhost|127\.0\.0\.1/.test(window.location.origin);
      const origin = isLocalhost ? 'https://nativo.eu' : window.location.origin;
      const resolvedUrl = url.replace(/^https?:\/\/[^/]+/, origin);
      QRCodeLib.toDataURL(resolvedUrl, {
        width: size,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
      }).then(setDataUrl).catch(console.error);
    }
  }, [showQR, url, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `nativo-${providerName || 'provider'}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!showQR) {
    return (
      <button
        onClick={() => setShowQR(true)}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#6c8aff] transition-colors px-3 py-2 rounded-lg hover:bg-[#f3f4f6]"
      >
        <QrCode size={20} />
        {t('socialProof.qr.show')}
      </button>
    );
  }

  return (
    <div className="bg-white/75 backdrop-blur-xl rounded-xl border border-white/65 p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-900">{t('socialProof.qr.title')}</h4>
        <button
          onClick={() => setShowQR(false)}
          className="text-gray-500 hover:text-gray-900 transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="bg-white p-3 rounded-lg">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="QR Code"
              width={size}
              height={size}
              className="block"
            />
          ) : (
            <div style={{ width: size, height: size }} className="flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-gray-300 border-t-[#6c8aff] rounded-full animate-spin" />
            </div>
          )}
        </div>
        <p className="text-xs text-gray-500 text-center">{t('socialProof.qr.scanToOpen')}</p>
        <Button size="sm" variant="outline" onClick={handleDownload} className="border-gray-200 hover:border-gray-300 text-gray-500">
          <Download size={16} className="mr-1" />
          {t('socialProof.qr.download')}
        </Button>
      </div>
    </div>
  );
}
