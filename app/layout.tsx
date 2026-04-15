import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

// Force dynamic rendering — layout uses cookies() for auth
export const dynamic = 'force-dynamic';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { MobileNav } from '@/components/layout/MobileNav';
import { ActivityTracker } from '@/components/ActivityTracker';
import { SessionProvider } from '@/components/providers/SessionProvider';
import { ChatClientWrapper } from '@/components/providers/ChatClientWrapper';
import { LanguageProvider, LANG_COOKIE_KEY } from '@/lib/i18n';
import { FavoritesProvider } from '@/components/providers/FavoritesProvider';
import { UnreadCountProvider } from '@/components/providers/UnreadCountProvider';
import { AIConcierge } from '@/components/AIConcierge';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import type { Language } from '@/types';

const inter = Inter({ subsets: ['latin', 'cyrillic'] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Nativo — Services in your language, anywhere',
    template: '%s | Nativo',
  },
  description: 'Find trusted service providers who speak your language — wherever you are. Repairs, cleaning, moving, translation, and more.',
  keywords: ['find services', 'native language services', 'service providers abroad', 'local services in your language', 'repairs', 'moving', 'cleaning', 'translation', 'nativo'],
  authors: [{ name: 'Nativo Team' }],
  creator: 'Nativo',
  publisher: 'Nativo',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    title: 'Nativo — Services in your language, anywhere',
    description: 'Trusted service providers who speak your language. Ratings, reviews, instant booking.',
    url: siteUrl,
    siteName: 'Nativo',
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'Nativo — Services in your language, anywhere',
      },
    ],
    locale: 'en_US',
    alternateLocale: ['ru_RU', 'uk_UA', 'de_DE'],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nativo — Services in your language, anywhere',
    description: 'Trusted service providers who speak your language',
    images: [`${siteUrl}/og-image.png`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Add these when you have the values
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Read language preference from cookie (set by client-side LanguageProvider)
  const cookieStore = await cookies();
  const langCookie = cookieStore.get(LANG_COOKIE_KEY)?.value as Language | undefined;
  const validLangs: Language[] = ['uk', 'ru', 'de', 'en', 'tr', 'pl', 'ar', 'ro'];
  const serverLanguage: Language = langCookie && validLangs.includes(langCookie) ? langCookie : 'uk';

  let profile = null;
  let unreadNotificationsCount = 0;
  let unreadMessagesCount = 0;
  let user: { id: string; email?: string; user_metadata?: Record<string, any> } | null = null;
  let conciergeEnabled = true;

  try {
    const supabase = await createServerClient();

    // Read conciergeEnabled setting via admin client (bypasses RLS on settings table)
    try {
      const adminClient = createAdminClient();
      const { data: conciergeRow } = await adminClient
        .from('settings')
        .select('value')
        .eq('key', 'conciergeEnabled')
        .single();
      if (conciergeRow?.value === 'false') conciergeEnabled = false;
    } catch { /* keep default true */ }

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;

    if (user) {
      const { data } = await supabase
        .from('users')
        .select('id, full_name, avatar_url, is_provider, is_admin')
        .eq('id', user.id)
        .single();
      profile = data;

      // Auto-create profile if auth user exists but profile is missing
      if (!profile) {
        try {
          // Try to find existing profile by email (handles auth user id change)
          if (user.email) {
            const { data: emailProfile } = await (supabase as any)
              .from('users')
              .select('id, full_name, avatar_url, is_provider, is_admin')
              .eq('email', user.email)
              .single() as { data: { id: string; full_name: string; avatar_url?: string; is_provider?: boolean; is_admin?: boolean } | null };

            if (emailProfile) {
              if (emailProfile.id !== user.id) {
                // Profile exists with different id — fix the id to match current auth user
                try {
                  const adminClient = createAdminClient();
                  await adminClient
                    .from('users')
                    .update({ id: user.id })
                    .eq('email', user.email!);
                  // Re-fetch with corrected id
                  const { data: fixedProfile } = await supabase
                    .from('users')
                    .select('id, full_name, avatar_url, is_provider, is_admin')
                    .eq('id', user.id)
                    .single();
                  profile = fixedProfile || emailProfile;
                } catch {
                  // If update fails, still use the profile for display
                  profile = emailProfile;
                }
              } else {
                profile = emailProfile;
              }
            }
          }

          // If still no profile, create a new one
          if (!profile) {
            await (supabase as any).from('users').insert({
              id: user.id,
              email: user.email,
              full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
              avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
              city: user.user_metadata?.city || null,
              language: 'uk',
            });

            const { data: newProfile } = await supabase
              .from('users')
              .select('id, full_name, avatar_url, is_provider, is_admin')
              .eq('id', user.id)
              .single();
            profile = newProfile;
          }
        } catch (err) {
          console.error('Auto-create profile error:', err);
        }
      }

      // Get unread messages count
      try {
        const { data: conversations } = await supabase
          .from('conversations')
          .select('participant_1, participant_2, unread_count_1, unread_count_2')
          .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`) as {
          data: Array<{
            participant_1: string;
            participant_2: string;
            unread_count_1: number | null;
            unread_count_2: number | null;
          }> | null;
        };

        if (conversations) {
          unreadMessagesCount = conversations.reduce((total, conv) => {
            if (conv.participant_1 === user!.id) {
              return total + (conv.unread_count_1 || 0);
            }
            return total + (conv.unread_count_2 || 0);
          }, 0);
        }
      } catch (err) {
        console.error('Error fetching conversations:', err);
      }

      // Count unread notifications (exclude new_message — those show on /messages page)
      try {
        const { count: notificationCount } = await supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('is_read', false)
          .neq('type', 'new_message');

        unreadNotificationsCount = notificationCount || 0;
      } catch (err) {
        console.error('Error fetching notifications:', err);
      }
    }
  } catch (err) {
    console.error('Layout auth error:', err);
  }

  return (
    <html lang={serverLanguage}>
      <body className={inter.className}>
        <LanguageProvider initialLanguage={serverLanguage}>
          <SessionProvider timeoutMinutes={30}>
            <ChatClientWrapper>
              <UnreadCountProvider initialMessages={unreadMessagesCount} initialNotifications={unreadNotificationsCount}>
              <FavoritesProvider>
              <a href="#main-content" className="skip-to-content">
                Skip to content
              </a>
              <div className="flex flex-col h-[100dvh] md:h-auto md:min-h-screen">
                <Header
                  user={profile ? { ...profile, email: user?.email } : null}
                />
                <main id="main-content" className="flex-1 flex flex-col overflow-y-auto md:overflow-visible">
                  <div className="flex-1">
                    {children}
                  </div>
                  <Footer />
                </main>
                <MobileNav />
                {profile && <ActivityTracker />}
                {profile && conciergeEnabled && <AIConcierge />}
              </div>
              </FavoritesProvider>
              </UnreadCountProvider>
            </ChatClientWrapper>
          </SessionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
