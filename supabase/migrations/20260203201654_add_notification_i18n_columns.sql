-- Add i18n support columns to notifications table
ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS title_key TEXT,
ADD COLUMN IF NOT EXISTS message_key TEXT,
ADD COLUMN IF NOT EXISTS params JSONB DEFAULT '{}'::jsonb;

-- Add column comments
COMMENT ON COLUMN notifications.title_key IS 'Translation key for title (e.g. "notifications.types.newResponse.title")';
COMMENT ON COLUMN notifications.message_key IS 'Translation key for message';
COMMENT ON COLUMN notifications.params IS 'Parameters for translation interpolation';
