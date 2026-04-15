import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  let dbStatus = 'ok';

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from('categories').select('id', { count: 'exact', head: true });
    if (error) dbStatus = 'error';
  } catch {
    dbStatus = 'unreachable';
  }

  return NextResponse.json({
    status: dbStatus === 'ok' ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '0.1.0',
    database: dbStatus,
    latency: `${Date.now() - start}ms`,
  }, {
    status: dbStatus === 'ok' ? 200 : 503,
  });
}
