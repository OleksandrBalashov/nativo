import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// ---------------------------------------------------------------------------
// In-memory settings cache (30s TTL) so we don't hit the DB on every request
// ---------------------------------------------------------------------------
let settingsCache: { data: Record<string, string>; ts: number } | null = null;
const SETTINGS_TTL = 30_000;

async function loadSettings(supabase: ReturnType<typeof createServerClient>): Promise<Record<string, string>> {
  const now = Date.now();
  if (settingsCache && now - settingsCache.ts < SETTINGS_TTL) return settingsCache.data;
  try {
    const { data } = await supabase.from('settings').select('key, value');
    const result: Record<string, string> = {};
    for (const row of data || []) result[row.key] = row.value;
    settingsCache = { data: result, ts: now };
    return result;
  } catch {
    return settingsCache?.data ?? {};
  }
}

function getBool(s: Record<string, string>, key: string, def: boolean): boolean {
  return s[key] === undefined ? def : s[key] === 'true';
}

// ---------------------------------------------------------------------------
// Paths that are always allowed regardless of maintenance mode
// ---------------------------------------------------------------------------
const MAINTENANCE_BYPASS = [
  '/maintenance',
  '/login',
  '/admin',
  '/api/health',
  '/api/auth',
  '/_next',
  '/favicon',
];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  // Refresh session if expired
  const { data: { user } } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // ---------------------------------------------------------------------------
  // Load platform settings (cached)
  // ---------------------------------------------------------------------------
  const settings = await loadSettings(supabase);
  const maintenanceMode = getBool(settings, 'maintenanceMode', false);
  const registrationEnabled = getBool(settings, 'registrationEnabled', true);

  // ---------------------------------------------------------------------------
  // Maintenance mode — redirect non-admin users to /maintenance
  // ---------------------------------------------------------------------------
  if (maintenanceMode) {
    const isBypassed = MAINTENANCE_BYPASS.some(p => pathname.startsWith(p));

    if (!isBypassed) {
      // Allow admin users through
      if (user) {
        const { data: adminCheck } = await supabase
          .from('users')
          .select('is_admin')
          .eq('id', user.id)
          .single();
        if (!adminCheck?.is_admin) {
          return NextResponse.redirect(new URL('/maintenance', request.url));
        }
      } else {
        return NextResponse.redirect(new URL('/maintenance', request.url));
      }
    }

    // API routes during maintenance → 503 (except bypassed API paths)
    if (pathname.startsWith('/api/') && !MAINTENANCE_BYPASS.some(p => pathname.startsWith(p))) {
      return NextResponse.json(
        { error: 'Service temporarily unavailable — maintenance mode is active' },
        { status: 503 }
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Registration disabled — block /register page
  // ---------------------------------------------------------------------------
  if (!registrationEnabled && pathname === '/register') {
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('message', 'registration_disabled');
    return NextResponse.redirect(redirectUrl);
  }

  // ---------------------------------------------------------------------------
  // Protected routes — redirect unauthenticated users to login
  // ---------------------------------------------------------------------------
  const protectedPaths = [
    '/profile',
    '/provider/edit',
    '/provider/verification',
    '/requests/new',
    '/messages',
    '/bookings',
    '/favorites',
    '/my-requests',
    '/notifications',
    '/admin',
  ];

  const isProtectedRoute = protectedPaths.some(path => pathname.startsWith(path));
  if (isProtectedRoute && !user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ---------------------------------------------------------------------------
  // Admin routes — only allow users with is_admin flag
  // ---------------------------------------------------------------------------
  if (pathname.startsWith('/admin') && user) {
    const { data: adminCheck } = await supabase
      .from('users')
      .select('is_admin')
      .eq('id', user.id)
      .single();
    if (!adminCheck?.is_admin) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return response;
}
