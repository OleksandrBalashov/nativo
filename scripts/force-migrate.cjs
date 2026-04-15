#!/usr/bin/env node

const https = require('https');
require('dotenv').config({ path: '.env.local' });

const projectRef = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([^.]+)/)?.[1];
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!projectRef || !serviceKey) {
  console.error('❌ Missing configuration');
  process.exit(1);
}

const sql = `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notifications' AND column_name = 'title_key'
  ) THEN
    ALTER TABLE notifications ADD COLUMN title_key TEXT;
    RAISE NOTICE 'Added title_key column';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notifications' AND column_name = 'message_key'
  ) THEN
    ALTER TABLE notifications ADD COLUMN message_key TEXT;
    RAISE NOTICE 'Added message_key column';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notifications' AND column_name = 'params'
  ) THEN
    ALTER TABLE notifications ADD COLUMN params JSONB DEFAULT '{}'::jsonb;
    RAISE NOTICE 'Added params column';
  END IF;
END $$;

COMMENT ON COLUMN notifications.title_key IS 'Translation key for title';
COMMENT ON COLUMN notifications.message_key IS 'Translation key for message';
COMMENT ON COLUMN notifications.params IS 'Parameters for translation interpolation';
`;

console.log('📦 Attempting to apply migration via Supabase API...\n');
console.log('⚠️  Note: This requires database admin access which might not be available via REST API.');
console.log('');

// Try using database webhook/edge function approach
const options = {
  hostname: `${projectRef}.supabase.co`,
  path: '/rest/v1/rpc/exec',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'apikey': serviceKey,
    'Authorization': `Bearer ${serviceKey}`,
    'Prefer': 'return=minimal'
  }
};

const postData = JSON.stringify({ query: sql });

const req = https.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    if (res.statusCode === 200 || res.statusCode === 201 || res.statusCode === 204) {
      console.log('✅ Migration might have succeeded!');
      console.log('');
      console.log('Please verify by running:');
      console.log('  node scripts/migrate-via-api.cjs');
    } else {
      console.log(`❌ API returned status ${res.statusCode}`);
      if (data) console.log('Response:', data);
      console.log('\n📝 Manual migration required. Please run this SQL in Supabase Dashboard:\n');
      console.log('ALTER TABLE notifications');
      console.log('ADD COLUMN IF NOT EXISTS title_key TEXT,');
      console.log('ADD COLUMN IF NOT EXISTS message_key TEXT,');
      console.log('ADD COLUMN IF NOT EXISTS params JSONB DEFAULT \'{}\'::jsonb;');
      console.log('\nSQL Editor: https://' + projectRef + '.supabase.co/project/_/sql/new');
    }
  });
});

req.on('error', (e) => {
  console.error('❌ Request failed:', e.message);
  console.log('\n📝 Manual migration required. Please run this SQL in Supabase Dashboard:\n');
  console.log('ALTER TABLE notifications');
  console.log('ADD COLUMN IF NOT EXISTS title_key TEXT,');
  console.log('ADD COLUMN IF NOT EXISTS message_key TEXT,');
  console.log('ADD COLUMN IF NOT EXISTS params JSONB DEFAULT \'{}\'::jsonb;');
  console.log('\nSQL Editor: https://' + projectRef + '.supabase.co/project/_/sql/new');
});

req.write(postData);
req.end();
