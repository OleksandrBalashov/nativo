-- Add edited_at column to messages table
ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_messages_edited_at ON messages(edited_at) WHERE edited_at IS NOT NULL;

-- Add comment to column
COMMENT ON COLUMN messages.edited_at IS 'Timestamp when the message was last edited';
