#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  db: { schema: 'public' },
  auth: { persistSession: false }
});

async function migrate() {
  console.log('📦 Applying migration by checking if columns exist...');

  try {
    // Try to insert a test notification with new fields
    // This will fail if columns don't exist, showing us we need manual migration
    const testData = {
      user_id: '00000000-0000-0000-0000-000000000000', // Will fail FK but that's ok
      type: 'test',
      title: 'test',
      message: 'test',
      title_key: 'test',
      message_key: 'test',
      params: {}
    };

    const { error } = await supabase
      .from('notifications')
      .insert(testData)
      .select()
      .limit(0); // Don't actually insert, just validate

    if (error) {
      if (error.message.includes('column') && (error.message.includes('title_key') || error.message.includes('message_key') || error.message.includes('params'))) {
        console.log('❌ Columns do not exist. Manual migration required.');
        console.log('\n📝 Run this SQL in Supabase SQL Editor:\n');
        console.log('ALTER TABLE notifications');
        console.log('ADD COLUMN IF NOT EXISTS title_key TEXT,');
        console.log('ADD COLUMN IF NOT EXISTS message_key TEXT,');
        console.log('ADD COLUMN IF NOT EXISTS params JSONB DEFAULT \'{}\'::jsonb;');
        console.log('\nOr visit: ' + supabaseUrl.replace('supabase.co', 'supabase.co/project/_/sql'));
        process.exit(1);
      }
    }

    // If we got here, columns might exist. Let's verify by selecting
    const { data, error: selectError } = await supabase
      .from('notifications')
      .select('id, title_key, message_key, params')
      .limit(1);

    if (selectError) {
      console.log('❌ Columns do not exist:', selectError.message);
      console.log('\n📝 Run this SQL in Supabase SQL Editor:\n');
      console.log('ALTER TABLE notifications');
      console.log('ADD COLUMN IF NOT EXISTS title_key TEXT,');
      console.log('ADD COLUMN IF NOT EXISTS message_key TEXT,');
      console.log('ADD COLUMN IF NOT EXISTS params JSONB DEFAULT \'{}\'::jsonb;');
      console.log('\nOr visit: ' + supabaseUrl.replace('supabase.co', 'supabase.co/project/_/sql'));
      process.exit(1);
    }

    console.log('✅ Migration already applied! Columns exist and are accessible.');

  } catch (err) {
    console.error('❌ Error:', err.message);
    console.log('\n📝 Please apply migration manually in Supabase SQL Editor.');
    process.exit(1);
  }
}

migrate();
