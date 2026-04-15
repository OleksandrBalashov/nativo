'use client';

import Link from 'next/link';
import { useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useTranslation } from '@/lib/i18n';
import { useSession } from '@/components/providers/SessionProvider';
import { useFavorites } from '@/hooks/useFavorites';
import { useUnreadCount } from '@/components/providers/UnreadCountProvider';
import { Bell, MessageCircle, Heart, Calendar, Settings, Menu, X, LogOut, Users, ClipboardList, LayoutGrid, Gem, Wallet } from 'lucide-react';
import { NativoLogo } from '@/components/NativoLogo';

interface HeaderProps {
  user?: { id: string; full_name: string; avatar_url?: string; is_provider?: boolean; is_admin?: boolean; email?: string } | null;
}

export function Header({ user: serverUser }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { t } = useTranslation();
  const { isAuthenticated, isSessionReady } = useSession();
  const { favoriteIds } = useFavorites();
  const favoritesCount = favoriteIds.size;
  const { unreadMessagesCount, unreadNotificationsCount } = useUnreadCount();

  const pathname = usePathname();
  const router = useRouter();
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  }, [router]);

  const user = !isSessionReady ? serverUser : (isAuthenticated ? serverUser : null);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      const mainEl = document.querySelector('main');
      const scrollY = window.scrollY || mainEl?.scrollTop || 0;
      setIsScrolled(scrollY > 20);
      setIsMenuOpen(false);
    };
    const mainEl = document.querySelector('main');
    window.addEventListener('scroll', handleScroll, { passive: true });
    mainEl?.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      mainEl?.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 pt-[env(safe-area-inset-top)] transition-all duration-500 backdrop-saturate-150 ${
        isScrolled
          ? 'bg-white/92 backdrop-blur-2xl border-b border-black/[0.06] shadow-[0_1px_12px_rgba(0,0,0,0.08),inset_0_-1px_0_rgba(255,255,255,0.7)]'
          : 'bg-white/88 backdrop-blur-xl border-b border-black/[0.05]'
      }`}
    >
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#6c8aff]/20 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 md:h-[72px]">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="transition-all duration-300 group-hover:-translate-y-0.5 drop-shadow-[0_2px_12px_rgba(108,138,255,0.25)] group-hover:drop-shadow-[0_4px_20px_rgba(108,138,255,0.35)]">
              <NativoLogo size={40} />
            </div>
            <div className="flex flex-col justify-center h-10">
              <span className="text-lg font-bold text-gray-900 tracking-tight leading-none">
                Nativo
              </span>
              <span className="text-[10px] text-gray-500 mt-0.5 hidden sm:block font-medium leading-none">
                {t('common.tagline')}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center self-stretch gap-0.5">
            {[
              { href: '/providers', label: t('nav.providers') },
              { href: '/requests', label: t('nav.requests') },
              { href: '/categories', label: t('nav.categories') },
            ].map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative px-4 h-full flex items-center text-sm font-medium rounded-xl transition-all duration-300 ${
                    isActive
                      ? 'text-gray-900'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-[#6c8aff] rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Auth */}
          <div className="hidden md:flex items-center gap-1.5">
            <LanguageSwitcher />
            {user ? (
              <>
                <Link
                  href="/notifications"
                  className="relative p-2.5 text-gray-500 hover:text-gray-900 rounded-xl transition-all duration-300 hover:bg-white/70"
                  title={t('nav.notifications')}
                >
                  <Bell size={20} />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-[#6c8aff] text-white rounded-full ring-2 ring-white">
                      {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/messages"
                  className="relative p-2.5 text-gray-500 hover:text-gray-900 rounded-xl transition-all duration-300 hover:bg-white/70"
                  title={t('nav.messages')}
                >
                  <MessageCircle size={20} />
                  {unreadMessagesCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-[#6c8aff] text-white rounded-full ring-2 ring-white">
                      {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/favorites"
                  className={`relative p-2.5 rounded-xl transition-all duration-300 hover:bg-white/70 ${
                    favoritesCount > 0
                      ? 'text-red-400 hover:text-red-300'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                  title={t('favorites.title')}
                >
                  <Heart size={20} fill={favoritesCount > 0 ? 'currentColor' : 'none'} />
                  {favoritesCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-red-500 text-white rounded-full ring-2 ring-white">
                      {favoritesCount > 99 ? '99+' : favoritesCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/bookings"
                  className="p-2.5 text-gray-500 hover:text-gray-900 rounded-xl transition-all duration-300 hover:bg-white/70"
                  title={t('nav.bookings')}
                >
                  <Calendar size={20} />
                </Link>
                <div className="w-px h-6 bg-gray-200 mx-1" />
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 p-1.5 pr-4 text-gray-900 hover:bg-white/70 rounded-2xl transition-all duration-300"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7b94ff] to-[#6c8aff] text-white flex items-center justify-center text-sm font-bold shadow-[0_2px_8px_rgba(108,138,255,0.2)]">
                    {user.full_name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-sm font-medium hidden lg:block">
                    {user.full_name?.split(' ')[0] || t('nav.profile')}
                  </span>
                  {user.is_provider && (
                    <span className="hidden lg:inline-flex px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#6c8aff]/10 text-[#5b7eff]">
                      PRO
                    </span>
                  )}
                </Link>
                {user.is_admin && (
                  <Link
                    href="/admin"
                    className="p-2.5 text-orange-400 hover:text-orange-300 rounded-xl transition-all duration-300 hover:bg-white/70"
                    title={t('nav.admin')}
                  >
                    <Settings size={20} />
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="p-2.5 text-gray-400 hover:text-red-500 rounded-xl transition-all duration-300 hover:bg-red-50"
                  title={t('profile.logout')}
                >
                  <LogOut size={20} />
                </button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="font-medium text-sm text-gray-500 hover:text-gray-900 hover:bg-transparent rounded-xl">
                    {t('nav.login')}
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm" className="font-medium text-sm rounded-xl">
                    {t('nav.register')}
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile: Language + Menu */}
          <div className="flex md:hidden items-center gap-1">
            <LanguageSwitcher />
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2.5 text-gray-500 hover:text-gray-900 rounded-xl transition-all duration-300"
              aria-label="Toggle menu"
              aria-expanded={isMenuOpen}
            >
              {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Backdrop */}
        <div
          className={`md:hidden fixed inset-0 top-0 z-40 transition-all duration-300 ${
            isMenuOpen ? 'bg-black/20 backdrop-blur-sm pointer-events-auto' : 'bg-transparent pointer-events-none'
          }`}
          onClick={closeMenu}
          aria-hidden="true"
        />

        {/* Mobile Menu */}
        <div
          className={`md:hidden fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-all duration-300 ease-out ${
            isMenuOpen
              ? 'translate-y-0 opacity-100'
              : '-translate-y-full opacity-0 pointer-events-none'
          }`}
        >
          <nav aria-label="Mobile navigation" className="bg-white border-b border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
            {/* Menu header */}
            <div className="flex items-center justify-between px-4 h-16 border-b border-gray-100">
              <Link href="/" className="flex items-center gap-3" onClick={closeMenu}>
                <NativoLogo size={36} />
                <span className="text-lg font-bold text-gray-900 tracking-tight">Nativo</span>
              </Link>
              <button
                onClick={closeMenu}
                className="p-2.5 text-gray-400 hover:text-gray-900 rounded-xl transition-colors"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            {/* Navigation links */}
            <div className="px-3 py-2">
              {[
                { href: '/providers', label: t('nav.providers'), icon: Users },
                { href: '/requests', label: t('nav.requests'), icon: ClipboardList },
                { href: '/categories', label: t('nav.categories'), icon: LayoutGrid },
              ].map((link) => {
                const isActive = pathname === link.href;
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={closeMenu}
                    className={`flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'text-[#5b7eff] bg-[#f0f4ff]'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon size={20} className={isActive ? 'text-[#5b7eff]' : 'text-gray-400'} />
                    <span className="text-[15px] font-medium">{link.label}</span>
                    {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#5b7eff]" />}
                  </Link>
                );
              })}
            </div>

            {user && (
              <>
                <div className="h-px bg-gray-100 mx-4" />

                <div className="px-3 py-2">
                  <Link
                    href="/messages"
                    onClick={closeMenu}
                    className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                  >
                    <MessageCircle size={20} className="text-gray-400" />
                    <span className="text-[15px] font-medium">{t('nav.messages')}</span>
                    {unreadMessagesCount > 0 && (
                      <span className="ml-auto min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-[11px] font-bold bg-[#6c8aff] text-white rounded-full">
                        {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/notifications"
                    onClick={closeMenu}
                    className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                  >
                    <Bell size={20} className="text-gray-400" />
                    <span className="text-[15px] font-medium">{t('nav.notifications')}</span>
                    {unreadNotificationsCount > 0 && (
                      <span className="ml-auto min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-[11px] font-bold bg-[#6c8aff] text-white rounded-full">
                        {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/favorites"
                    onClick={closeMenu}
                    className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                  >
                    <Heart size={20} className={favoritesCount > 0 ? 'text-red-400' : 'text-gray-400'} fill={favoritesCount > 0 ? 'currentColor' : 'none'} />
                    <span className="text-[15px] font-medium">{t('favorites.title')}</span>
                    {favoritesCount > 0 && (
                      <span className="ml-auto min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-[11px] font-bold bg-red-500 text-white rounded-full">
                        {favoritesCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/bookings"
                    onClick={closeMenu}
                    className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                  >
                    <Calendar size={20} className="text-gray-400" />
                    <span className="text-[15px] font-medium">{t('nav.bookings')}</span>
                  </Link>

                  {user.is_provider && (
                    <>
                      <div className="h-px bg-gray-100 mx-1 my-1" />
                      <p className="px-4 pt-3 pb-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">{t('nav.providers')}</p>
                      <Link
                        href="/dashboard/subscription"
                        onClick={closeMenu}
                        className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                      >
                        <Gem size={20} className="text-gray-400" />
                        <span className="text-[15px] font-medium">{t('subscription.dashboardTitle')}</span>
                      </Link>
                      <Link
                        href="/dashboard/earnings"
                        onClick={closeMenu}
                        className="flex items-center gap-3.5 px-4 py-3.5 text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200"
                      >
                        <Wallet size={20} className="text-gray-400" />
                        <span className="text-[15px] font-medium">{t('earnings.title')}</span>
                      </Link>
                    </>
                  )}
                </div>
              </>
            )}

            {/* Footer: profile / auth */}
            <div className="border-t border-gray-100 px-3 py-3">
              {user ? (
                <div className="flex items-center gap-3">
                  <Link
                    href="/profile"
                    onClick={closeMenu}
                    className="flex-1 flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 rounded-xl transition-all duration-200"
                  >
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7b94ff] to-[#6c8aff] text-white flex items-center justify-center text-sm font-bold shadow-[0_2px_8px_rgba(108,138,255,0.25)]">
                      {user.full_name?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-gray-900">{user.full_name || t('nav.profile')}</span>
                      {user.email && <span className="text-[11px] text-gray-400 truncate max-w-[180px]">{user.email}</span>}
                    </div>
                    {user.is_provider && (
                      <span className="ml-auto px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#6c8aff]/10 text-[#5b7eff]">
                        PRO
                      </span>
                    )}
                  </Link>
                  {user.is_admin && (
                    <Link
                      href="/admin"
                      onClick={closeMenu}
                      className="p-2.5 text-orange-400 hover:bg-orange-50 rounded-xl transition-colors"
                    >
                      <Settings size={20} />
                    </Link>
                  )}
                  <button
                    onClick={() => { closeMenu(); handleLogout(); }}
                    className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                    title={t('profile.logout')}
                  >
                    <LogOut size={20} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2.5">
                  <Link href="/login" className="flex-1" onClick={closeMenu}>
                    <Button variant="outline" className="w-full h-12 text-[15px] font-medium text-gray-700 bg-white border-gray-200 hover:bg-gray-50 rounded-xl">
                      {t('nav.login')}
                    </Button>
                  </Link>
                  <Link href="/register" className="flex-1" onClick={closeMenu}>
                    <Button className="w-full h-12 text-[15px] font-medium rounded-xl">
                      {t('nav.register')}
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
