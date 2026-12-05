-- Telegram bot: which Telegram account belongs to which Bloom user.
-- Rows are written only by the Worker (service key) after a signed /start link;
-- users may read their own row so the app can show "Telegram ✓".
CREATE TABLE IF NOT EXISTS telegram_links (
  tg_id      BIGINT PRIMARY KEY,
  user_id    UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  last_batch JSONB,
  linked_at  TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE telegram_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own telegram link" ON telegram_links;
CREATE POLICY "own telegram link" ON telegram_links FOR SELECT USING (auth.uid() = user_id);
