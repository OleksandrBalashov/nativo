'use client';

import { useEffect, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';

export default function ApiDocsPage() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // Load Swagger UI CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css';
    document.head.appendChild(link);

    // Load Swagger UI JS
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js';
    script.onload = () => {
      if (containerRef.current && (window as any).SwaggerUIBundle) {
        (window as any).SwaggerUIBundle({
          url: '/api-docs.json',
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [
            (window as any).SwaggerUIBundle.presets.apis,
            (window as any).SwaggerUIBundle.SwaggerUIStandalonePreset,
          ],
          plugins: [
            (window as any).SwaggerUIBundle.plugins.DownloadUrl,
          ],
          layout: 'BaseLayout',
          defaultModelsExpandDepth: 1,
          defaultModelExpandDepth: 2,
          docExpansion: 'list',
          filter: true,
          showExtensions: true,
          showCommonExtensions: true,
          tryItOutEnabled: false,
        });
      }
    };
    document.body.appendChild(script);

    return () => {
      // Cleanup is intentionally omitted because Swagger UI
      // modifies the DOM in ways that are difficult to reverse,
      // and the refs guard against double initialization.
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh' }}>
      <style>{`
        /* Override Swagger UI styles */
        .swagger-ui .topbar { display: none; }
        .swagger-ui .info hgroup.main a { display: none; }

        /* Light theme overrides for Swagger UI */
        .swagger-ui {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          color: #4b5563;
        }
        .swagger-ui .scheme-container {
          background: #ffffff;
          box-shadow: none;
          border-bottom: 1px solid #e5e7eb;
        }
        .swagger-ui .opblock-tag {
          font-size: 18px !important;
          color: #111827;
          border-bottom-color: #e5e7eb;
        }
        .swagger-ui .opblock-tag:hover {
          background: #f8fafc;
        }
        .swagger-ui .opblock .opblock-summary-operation-id,
        .swagger-ui .opblock .opblock-summary-path {
          font-size: 14px !important;
        }
        .swagger-ui .info .title {
          color: #111827;
        }
        .swagger-ui .info p, .swagger-ui .info li, .swagger-ui .info table {
          color: #4b5563;
        }
        .swagger-ui .wrapper {
          background: #f8fafc;
        }
        .swagger-ui section.models {
          border-color: #e5e7eb;
        }
        .swagger-ui section.models h4 {
          color: #111827;
        }

        /* Tag colors matching HTTP methods */
        .swagger-ui .opblock.opblock-get {
          border-color: #6c8aff;
          background: rgba(108, 138, 255, 0.06);
        }
        .swagger-ui .opblock.opblock-post {
          border-color: #22c55e;
          background: rgba(34, 197, 94, 0.06);
        }
        .swagger-ui .opblock.opblock-put {
          border-color: #fca130;
          background: rgba(252, 161, 48, 0.06);
        }
        .swagger-ui .opblock.opblock-patch {
          border-color: #50e3c2;
          background: rgba(80, 227, 194, 0.06);
        }
        .swagger-ui .opblock.opblock-delete {
          border-color: #f93e3e;
          background: rgba(249, 62, 62, 0.06);
        }
      `}</style>

      {/* Hero Header - dark */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 flex items-end justify-between">
          <div>
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
              API
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{t('apiDocs.title')}</h1>
            <p className="text-gray-500 mt-2 text-lg">{t('apiDocs.subtitle')}</p>
          </div>
          <a href="/" className="text-[#5b7eff] hover:text-[#6c8aff] text-sm font-medium transition-colors">{t('apiDocs.backToApp')}</a>
        </div>
      </div>

      {/* Docs content - light */}
      <div className="">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div id="swagger-ui" ref={containerRef} />
        </div>
      </div>
    </div>
  );
}
