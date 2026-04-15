'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { Home, LayoutGrid, Plus, MessageCircle, User } from 'lucide-react';

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ReactNode;
}

const navItemDefs: NavItem[] = [
  {
    href: '/',
    labelKey: 'nav.home',
    icon: <Home size={20} />,
  },
  {
    href: '/categories',
    labelKey: 'nav.categories',
    icon: <LayoutGrid size={20} />,
  },
  {
    href: '/requests/new',
    labelKey: 'nav.requests',
    icon: <Plus size={20} />,
  },
  {
    href: '/messages',
    labelKey: 'nav.messages',
    icon: <MessageCircle size={20} />,
  },
  {
    href: '/profile',
    labelKey: 'nav.profile',
    icon: <User size={20} />,
  },
];

export function MobileNav() {
  const pathname = usePathname();
  const { t } = useTranslation();

  return (
    <nav aria-label="Mobile navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/78 backdrop-blur-2xl border-t border-white/55 shrink-0 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_24px_rgba(108,138,255,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]">
      <div className="flex justify-around items-center h-16">
        {navItemDefs.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 px-3 py-2 transition-all duration-300 rounded-xl',
                isActive
                  ? 'text-[#6c8aff] bg-[#6c8aff]/10 backdrop-blur-sm'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'
              )}
            >
              <div className={cn(
                'transition-all duration-300',
                isActive && 'drop-shadow-[0_0_8px_rgba(108,138,255,0.4)]'
              )}>
                {item.icon}
              </div>
              <span className={cn(
                'text-xs font-medium',
                isActive ? 'text-[#6c8aff]' : 'text-gray-500'
              )}>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
