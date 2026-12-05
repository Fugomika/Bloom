-- Bloom – full schema init (run after SUPABASE_CLEAR.sql)
-- Paste into Supabase SQL Editor → Run

-- ── Tables ────────────────────────────────────────────────────────

CREATE TABLE tasks (
  id        TEXT PRIMARY KEY,
  user_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title     TEXT NOT NULL,
  pri       TEXT DEFAULT 'medium',
  due       TEXT DEFAULT '',
  done      BOOLEAN DEFAULT false,
  at        BIGINT NOT NULL
);

CREATE TABLE habits (
  id      TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name    TEXT NOT NULL,
  emoji   TEXT DEFAULT '',
  color   TEXT DEFAULT 'pink',
  ins     TEXT[] DEFAULT '{}',
  at      BIGINT NOT NULL
);

CREATE TABLE notes (
  id      TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title   TEXT DEFAULT '',
  body    TEXT DEFAULT '',
  color   TEXT DEFAULT '#FEF9C3',
  at      BIGINT NOT NULL
);

CREATE TABLE meals (
  id      TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date    TEXT NOT NULL,
  name    TEXT NOT NULL DEFAULT '',
  cal     INTEGER,
  type    TEXT DEFAULT 'snack',
  time    TEXT,
  carb    NUMERIC,
  protein NUMERIC,
  fried   INTEGER DEFAULT 0,
  image_path TEXT DEFAULT '',
  at      BIGINT NOT NULL
);

CREATE TABLE body_logs (
  id       TEXT PRIMARY KEY,
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date     TEXT NOT NULL,
  weight   NUMERIC NOT NULL,
  fat      NUMERIC,
  muscle   NUMERIC,
  visceral NUMERIC,
  at       BIGINT NOT NULL
);

-- (user_id, partner_id) lets user_id read and write partner_id's diet data.
-- Rows are created by hand in the SQL Editor; see SUPABASE_MIGRATION_DIET.sql.
CREATE TABLE partners (
  user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  my_name      TEXT,
  partner_name TEXT DEFAULT 'Pasangan'
);

-- Telegram account → Bloom user, written only by the Worker after a signed /start link
CREATE TABLE telegram_links (
  tg_id      BIGINT PRIMARY KEY,
  user_id    UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  last_batch JSONB,
  linked_at  TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE workouts (
  id        TEXT PRIMARY KEY,
  user_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date      TEXT NOT NULL,
  name      TEXT NOT NULL,
  exercises JSONB DEFAULT '[]',
  at        BIGINT NOT NULL
);

CREATE TABLE life_calendars (
  id          TEXT PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  emoji       TEXT DEFAULT '🌻',
  color       TEXT DEFAULT '#34D399',
  start_date  TEXT NOT NULL,
  total_years INTEGER DEFAULT 80,
  events      JSONB DEFAULT '[]',
  created_at  BIGINT NOT NULL
);

CREATE TABLE watchlist (
  id       TEXT PRIMARY KEY,
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title    TEXT NOT NULL,
  type     TEXT DEFAULT 'movie',
  status   TEXT DEFAULT 'queued',
  priority TEXT DEFAULT 'want',
  pri      INTEGER DEFAULT 0,
  at       BIGINT NOT NULL
);

CREATE TABLE finance_transactions (
  id       TEXT PRIMARY KEY,
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type     TEXT NOT NULL DEFAULT 'expense',
  amount   NUMERIC NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'other_exp',
  note     TEXT DEFAULT '',
  date     TEXT NOT NULL,
  at       BIGINT NOT NULL
);

CREATE TABLE wardrobe_items (
  id             TEXT PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL DEFAULT '',
  category       TEXT NOT NULL DEFAULT 'other',
  colors         TEXT[] DEFAULT '{}',
  brand          TEXT DEFAULT '',
  size           TEXT DEFAULT '',
  seasons        TEXT[] DEFAULT '{}',
  tags           TEXT[] DEFAULT '{}',
  price          NUMERIC DEFAULT 0,
  bought_date    TEXT DEFAULT '',
  image_path     TEXT DEFAULT '',
  note           TEXT DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'active',
  archive_reason TEXT DEFAULT '',
  archived_at    BIGINT,
  finance_tx_id  TEXT,
  at             BIGINT NOT NULL
);

CREATE TABLE wardrobe_outfits (
  id       TEXT PRIMARY KEY,
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name     TEXT NOT NULL DEFAULT '',
  item_ids TEXT[] DEFAULT '{}',
  tags     TEXT[] DEFAULT '{}',
  note     TEXT DEFAULT '',
  favorite BOOLEAN DEFAULT false,
  at       BIGINT NOT NULL
);

CREATE TABLE books (
  id             TEXT PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title          TEXT NOT NULL DEFAULT '',
  author         TEXT DEFAULT '',
  cover_url      TEXT DEFAULT '',
  source_key     TEXT DEFAULT '',
  isbn           TEXT DEFAULT '',
  pages          INTEGER DEFAULT 0,
  published_year INTEGER,
  genres         TEXT[] DEFAULT '{}',
  status         TEXT NOT NULL DEFAULT 'want',
  rating         INTEGER DEFAULT 0,
  review         TEXT DEFAULT '',
  started_at     TEXT DEFAULT '',
  finished_at    TEXT DEFAULT '',
  owned          BOOLEAN DEFAULT false,
  format         TEXT DEFAULT 'physical',
  location       TEXT DEFAULT '',
  lent_to        TEXT DEFAULT '',
  quotes         JSONB DEFAULT '[]',
  at             BIGINT NOT NULL
);

-- One row per user per year
CREATE TABLE reading_goals (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year    INTEGER NOT NULL,
  target  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, year)
);

-- One row per user — stores calorie goal, finance budgets, and which sections are visible
CREATE TABLE settings (
  user_id             UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  calorie_goal        INTEGER DEFAULT 2000,
  diet_targets        JSONB   DEFAULT '{"carb":5,"protein":80,"fried":2,"weight":null}',
  finance_budgets     JSONB   DEFAULT '{}',
  visible_sections    TEXT[]  DEFAULT ARRAY['tasks','habits','calories','workout','notes','life','watchlist','finance','wardrobe','books'],
  mobile_nav_sections TEXT[]  DEFAULT ARRAY['tasks','habits','calories']
);

-- ── Row Level Security ────────────────────────────────────────────

ALTER TABLE tasks          ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits         ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals          ENABLE ROW LEVEL SECURITY;
ALTER TABLE workouts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE watchlist      ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE wardrobe_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE wardrobe_outfits ENABLE ROW LEVEL SECURITY;
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE body_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners       ENABLE ROW LEVEL SECURITY;
ALTER TABLE telegram_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own partner row" ON partners FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own telegram link" ON telegram_links FOR SELECT USING (auth.uid() = user_id);

CREATE FUNCTION is_partner(owner UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.partners WHERE user_id = auth.uid() AND partner_id = owner)
$$;

CREATE POLICY "own tasks"       ON tasks          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own habits"      ON habits         FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own notes"       ON notes          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own or partner meals" ON meals FOR ALL USING (auth.uid() = user_id OR is_partner(user_id));
CREATE POLICY "own or partner body_logs" ON body_logs FOR ALL USING (auth.uid() = user_id OR is_partner(user_id));
CREATE POLICY "partner settings read" ON settings FOR SELECT USING (is_partner(user_id));
CREATE POLICY "own workouts"    ON workouts       FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own calendars"   ON life_calendars FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own watchlist"   ON watchlist      FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own finance_transactions" ON finance_transactions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own wardrobe_items" ON wardrobe_items FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own wardrobe_outfits" ON wardrobe_outfits FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own books" ON books FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own reading_goals" ON reading_goals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own settings"    ON settings       FOR ALL USING (auth.uid() = user_id);

-- ── Wardrobe photo storage (private bucket, path = {uid}/...) ─────

INSERT INTO storage.buckets (id, name, public) VALUES ('wardrobe', 'wardrobe', false) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "wardrobe own select" ON storage.objects FOR SELECT
  USING (bucket_id = 'wardrobe' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "wardrobe own insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'wardrobe' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "wardrobe own update" ON storage.objects FOR UPDATE
  USING (bucket_id = 'wardrobe' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "wardrobe own delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'wardrobe' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Meal photos live in the same bucket under {uid}/meals/...; a partner may reach only that subfolder
CREATE POLICY "meal photos partner select" ON storage.objects FOR SELECT
  USING (bucket_id = 'wardrobe' AND (storage.foldername(objects.name))[2] = 'meals'
    AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id = auth.uid() AND p.partner_id::text = (storage.foldername(objects.name))[1]));
CREATE POLICY "meal photos partner insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'wardrobe' AND (storage.foldername(objects.name))[2] = 'meals'
    AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id = auth.uid() AND p.partner_id::text = (storage.foldername(objects.name))[1]));
CREATE POLICY "meal photos partner delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'wardrobe' AND (storage.foldername(objects.name))[2] = 'meals'
    AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id = auth.uid() AND p.partner_id::text = (storage.foldername(objects.name))[1]));
