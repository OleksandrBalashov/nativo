-- Add i18n support for notifications
-- Instead of storing hardcoded Ukrainian text, store translation keys and params

ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS title_key TEXT,
ADD COLUMN IF NOT EXISTS message_key TEXT,
ADD COLUMN IF NOT EXISTS params JSONB DEFAULT '{}'::jsonb;

COMMENT ON COLUMN notifications.title_key IS 'Translation key for title (e.g. "notifications.newResponse")';
COMMENT ON COLUMN notifications.message_key IS 'Translation key for message';
COMMENT ON COLUMN notifications.params IS 'Parameters for translation interpolation';

-- If title_key is present, use it for translation on client
-- Otherwise fall back to title (backward compatibility)
