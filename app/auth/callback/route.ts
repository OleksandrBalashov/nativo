import { createServerClient as createSupabaseServerClient, type CookieOptions } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const error_param = requestUrl.searchParams.get('error');
  const error_description = requestUrl.searchParams.get('error_description');

  // Handle OAuth error redirect (e.g., user denied access, provider error)
  if (error_param) {
    const desc = (error_description || error_param || '').toLowerCase();

    // Database error — likely orphaned profile or constraint conflict
    if (desc.includes('saving new user') || desc.includes('database error')) {
      console.error('OAuth database error:', error_description);
      const loginUrl = new URL('/login', requestUrl.origin);
      loginUrl.searchParams.set('error', 'registration_failed');
      return NextResponse.redirect(loginUrl);
    }

    const loginUrl = new URL('/login', requestUrl.origin);
    loginUrl.searchParams.set('error', error_description || error_param);
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    // Redirect to /auth/success which is a client component that calls router.refresh()
    // This forces Next.js to re-render the server layout with the new session cookies
    const redirectUrl = new URL('/auth/success', requestUrl.origin);
    const response = NextResponse.redirect(redirectUrl);

    try {
      // Create Supabase client with cookies bound to the response object
      // This ensures session cookies are included in the redirect
      const supabase = createSupabaseServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            get(name: string) {
              return request.cookies.get(name)?.value;
            },
            set(name: string, value: string, options: CookieOptions) {
              response.cookies.set({ name, value, ...options });
            },
            remove(name: string, options: CookieOptions) {
              response.cookies.set({ name, value: '', ...options });
            },
          },
        }
      );

      const { data: { session }, error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        console.error('Auth callback error:', error.message);

        // If error indicates new user issue, redirect to registration page
        const isNewUserError = error.message.toLowerCase().includes('new user') ||
                               error.message.toLowerCase().includes('user not found') ||
                               error.message.toLowerCase().includes('saving new user');

        if (isNewUserError) {
          const registerUrl = new URL('/register', requestUrl.origin);
          registerUrl.searchParams.set('oauth', 'google');
          registerUrl.searchParams.set('message', 'register_first');
          return NextResponse.redirect(registerUrl);
        }

        const loginUrl = new URL('/login', requestUrl.origin);
        loginUrl.searchParams.set('error', error.message);
        return NextResponse.redirect(loginUrl);
      }

      if (session?.user) {
        const { user } = session;

        // Use admin client (service role) to upsert user profile bypassing RLS
        const adminClient = createAdminClient();

        // Ensure profile exists or update it (email confirm + OAuth)
        const { error: upsertError } = await adminClient.from('users').upsert(
          {
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
            avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
            city: user.user_metadata?.city || null,
            language: 'uk',
          },
          { onConflict: 'id' }
        );

        if (upsertError) {
          // If email unique constraint violated — profile exists with different id
          if (upsertError.code === '23505' && user.email) {
            const { error: updateError } = await adminClient
              .from('users')
              .update({ id: user.id })
              .eq('email', user.email);
            if (updateError) {
              console.error('Profile id fix error:', updateError.message);
            }
          } else {
            console.error('Profile upsert error:', upsertError.message);
          }
        }

        // Check if user needs onboarding
        const { data: profile } = await adminClient
          .from('users')
          .select('onboarding_completed, is_provider, full_name, city')
          .eq('id', user.id)
          .single();

        if (profile && !profile.onboarding_completed && !profile.is_provider) {
          // If the user already has profile data they are a returning user —
          // auto-mark onboarding as completed so they never see it again.
          if (profile.full_name || profile.city) {
            await adminClient
              .from('users')
              .update({ onboarding_completed: true })
              .eq('id', user.id);
          } else {
            // Truly new user — redirect to onboarding
            const onboardingUrl = new URL('/onboarding', requestUrl.origin);
            const onboardingResponse = NextResponse.redirect(onboardingUrl);
            response.cookies.getAll().forEach(cookie => {
              onboardingResponse.cookies.set(cookie);
            });
            return onboardingResponse;
          }
        }

        // Return the response that has session cookies set on it
        return response;
      }
    } catch (err) {
      console.error('Auth callback unexpected error:', err);
      const loginUrl = new URL('/login', requestUrl.origin);
      loginUrl.searchParams.set('error', 'Authentication failed. Please try again.');
      return NextResponse.redirect(loginUrl);
    }
  }

  // No code provided — redirect to login
  return NextResponse.redirect(new URL('/login', requestUrl.origin));
}
