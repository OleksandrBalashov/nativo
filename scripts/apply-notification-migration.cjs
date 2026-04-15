#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyMigration() {
  console.log('📦 Applying notification i18n migration...');

  try {
    // Execute the migration SQL
    const { data, error } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE notifications
        ADD COLUMN IF NOT EXISTS title_key TEXT,
        ADD COLUMN IF NOT EXISTS message_key TEXT,
        ADD COLUMN IF NOT EXISTS params JSONB DEFAULT '{}'::jsonb;

        COMMENT ON COLUMN notifications.title_key IS 'Translation key for title (e.g. "notifications.types.newResponse.title")';
        COMMENT ON COLUMN notifications.message_key IS 'Translation key for message';
        COMMENT ON COLUMN notifications.params IS 'Parameters for translation interpolation';
      `
    });

    if (error) {
      // exec_sql function might not exist, try direct query
      console.log('⚠️  exec_sql not found, trying direct query...');

      // Try using the REST API SQL endpoint
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          sql: `
            ALTER TABLE notifications
            ADD COLUMN IF NOT EXISTS title_key TEXT,
            ADD COLUMN IF NOT EXISTS message_key TEXT,
            ADD COLUMN IF NOT EXISTS params JSONB DEFAULT '{}'::jsonb;
          `
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      console.log('✅ Migration applied successfully via REST API');
    } else {
      console.log('✅ Migration applied successfully');
    }

    // Verify columns were added
    const { data: columns, error: verifyError } = await supabase
      .from('notifications')
      .select('title_key, message_key, params')
      .limit(1);

    if (verifyError) {
      console.log('⚠️  Could not verify migration, but it might have succeeded');
    } else {
      console.log('✅ Verified: new columns are accessible');
    }

  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    console.log('\n📝 Please apply the migration manually in Supabase SQL Editor:');
    console.log('\nALTER TABLE notifications');
    console.log('ADD COLUMN IF NOT EXISTS title_key TEXT,');
    console.log('ADD COLUMN IF NOT EXISTS message_key TEXT,');
    console.log('ADD COLUMN IF NOT EXISTS params JSONB DEFAULT \'{}\'::jsonb;');
    process.exit(1);
  }
}

applyMigration();
