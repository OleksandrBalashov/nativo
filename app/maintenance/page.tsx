import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Maintenance — Nativo',
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        {/* Logo */}
        <div className="w-14 h-14 mx-auto mb-6 rounded-2xl bg-[#6c8aff] flex items-center justify-center">
          <span className="text-white text-2xl font-bold">N</span>
        </div>

        {/* Icon */}
        <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-[#f59e0b]/10 border border-[#f59e0b]/20 flex items-center justify-center">
          <svg className="w-10 h-10 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round"
              d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
          </svg>
        </div>

        <h1 className="text-2xl font-bold text-[#111827] mb-3">
          We&apos;ll be back soon
        </h1>
        <p className="text-gray-500 text-base leading-relaxed mb-2">
          Nativo is currently undergoing scheduled maintenance.
        </p>
        <p className="text-gray-400 text-sm">
          We apologize for the inconvenience and will be back online shortly.
        </p>

        <div className="mt-8 pt-6 border-t border-gray-200">
          <p className="text-xs text-gray-400">
            © 2026 Nativo &mdash; nativo.eu
          </p>
        </div>
      </div>
    </div>
  );
}
