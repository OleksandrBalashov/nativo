import { NextRequest, NextResponse } from 'next/server';

/**
 * Mobile OAuth redirect bridge.
 *
 * After Google OAuth, Supabase redirects here with ?code=... in the query string.
 * This route issues a 302 redirect directly to the mobile deep link
 * (exp://... or nativo://...) so ASWebAuthenticationSession on iOS can intercept
 * the custom scheme and return control to the Expo app automatically.
 *
 * On iOS, ASWebAuthenticationSession monitors all navigations within the session.
 * When it encounters a URL matching the callbackURLScheme (derived from returnUrl
 * passed to WebBrowser.openAuthSessionAsync), it terminates the session and
 * returns that URL to the app — including server-side 302 redirects.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const params = url.searchParams;
  const returnTo = params.get('returnTo') || '';

  // Allow only mobile deep links we control:
  // - nativo://... for production builds
  // - exp://...   for Expo Go (development)
  // - exps://...  for Expo Go (HTTPS tunnel)
  const isAllowedReturnTo =
    returnTo.startsWith('nativo://') ||
    returnTo.startsWith('exp://') ||
    returnTo.startsWith('exps://');

  // Forward all auth params (code, state, etc.) except returnTo
  const mobileParams = new URLSearchParams();
  params.forEach((value, key) => {
    if (key !== 'returnTo') mobileParams.set(key, value);
  });

  if (isAllowedReturnTo) {
    // Build the mobile deep link and issue a 302 redirect.
    // ASWebAuthenticationSession on iOS will intercept the exp:// / nativo:// scheme
    // and close the browser session, returning the URL to the mobile app.
    const mobileUrl = mobileParams.toString()
      ? `${returnTo}${returnTo.includes('?') ? '&' : '?'}${mobileParams.toString()}`
      : returnTo;

    return new NextResponse(null, {
      status: 302,
      headers: { Location: mobileUrl },
    });
  }

  // Fallback: no valid mobile returnTo — redirect to web OAuth callback
  const webCallbackUrl = mobileParams.toString()
    ? `/auth/callback?${mobileParams.toString()}`
    : '/auth/callback';

  return NextResponse.redirect(new URL(webCallbackUrl, url.origin));
}
