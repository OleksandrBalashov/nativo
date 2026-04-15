'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Dynamic import to avoid pulling Sentry's heavy dependency chain into the client bundle
    import('@sentry/nextjs').then((Sentry) => {
      Sentry.captureException(error);
    }).catch(() => {
      // Sentry not available — log to console instead
      console.error('GlobalError:', error);
    });
  }, [error]);

  return (
    <html lang="uk">
      <body>
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Inter, system-ui, sans-serif',
          padding: '2rem',
        }}>
          <div style={{ textAlign: 'center', maxWidth: '400px' }}>
            <div style={{
              width: '64px',
              height: '64px',
              margin: '0 auto 1.5rem',
              borderRadius: '50%',
              background: '#FEE2E2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
            }}>
              ⚠️
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Щось пішло не так
            </h2>
            <p style={{ color: '#6B7280', marginBottom: '1.5rem' }}>
              Виникла непередбачена помилка. Спробуйте оновити сторінку.
            </p>
            <button
              onClick={reset}
              style={{
                padding: '0.75rem 1.5rem',
                borderRadius: '0.75rem',
                border: 'none',
                background: '#2563EB',
                color: 'white',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              Спробувати знову
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
