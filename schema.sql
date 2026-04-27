
-- FocusTime PostgreSQL Schema (Updated: 2026-04-26)

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  user_type TEXT NOT NULL DEFAULT 'INDIVIDUAL',
  tier TEXT NOT NULL DEFAULT 'GRATUITO',
  role TEXT NOT NULL DEFAULT 'OWNER',
  subscription_id TEXT,
  subscription_status TEXT,
  payment_method_id TEXT,
  profile_meta JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Missions table
CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY,
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  password TEXT,
  timer_settings JSONB DEFAULT '{"mode": "DOWN", "type": "SIMULTANEOUS"}'::jsonb,
  timer_value INTEGER DEFAULT 300,
  status TEXT DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Groups table
CREATE TABLE IF NOT EXISTS timer_groups (
  id TEXT PRIMARY KEY,
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  mission_id TEXT REFERENCES missions(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  password TEXT,
  control_mode TEXT NOT NULL DEFAULT 'INDIVIDUAL',
  run_mode TEXT NOT NULL DEFAULT 'ONCE',
  max_time_per_user INTEGER DEFAULT 300,
  num_blocks INTEGER DEFAULT 1,
  block_duration INTEGER DEFAULT 300,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Timers table
CREATE TABLE IF NOT EXISTS timers (
  id UUID PRIMARY KEY,
  group_id TEXT REFERENCES timer_groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  duration INTEGER NOT NULL,
  "current_seconds" INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'STOPPED',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Participants table
CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY,
  group_id TEXT REFERENCES timer_groups(id) ON DELETE CASCADE,
  timer_id UUID REFERENCES timers(id) ON DELETE SET NULL,
  mission_id TEXT REFERENCES missions(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  photo_url TEXT,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Admin Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Billing Invoices
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  amount_total INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  hosted_invoice_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- System Metrics History (60 days retention)
CREATE TABLE IF NOT EXISTS system_metrics_history (
  id UUID PRIMARY KEY,
  metric_key TEXT NOT NULL,
  metric_value FLOAT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Translations table (Long format for better indexing and real-time editing)
CREATE TABLE IF NOT EXISTS translations (
  id UUID PRIMARY KEY,
  key TEXT NOT NULL,
  lang TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(key, lang)
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_timers_user ON timers(user_id);
CREATE INDEX IF NOT EXISTS idx_participants_group ON participants(group_id);
CREATE INDEX IF NOT EXISTS idx_participants_mission ON participants(mission_id);
CREATE INDEX IF NOT EXISTS idx_users_profile_meta_gin ON users USING gin (profile_meta);
CREATE INDEX IF NOT EXISTS idx_translations_key ON translations(key);
CREATE INDEX IF NOT EXISTS idx_translations_lang ON translations(lang);

-- Tiers table
CREATE TABLE IF NOT EXISTS tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  timer_limit INTEGER DEFAULT 10,
  group_limit INTEGER DEFAULT 5,
  participant_limit INTEGER DEFAULT 10,
  mission_limit INTEGER DEFAULT 5,
  timer_cadence_seconds INTEGER DEFAULT 1,
  can_delete_timers BOOLEAN DEFAULT TRUE,
  can_delete_groups BOOLEAN DEFAULT FALSE,
  restrict_modifications BOOLEAN DEFAULT FALSE,
  account_type TEXT DEFAULT 'INDIVIDUAL',
  icon_color TEXT DEFAULT '#FFFFFF',
  has_groups BOOLEAN DEFAULT TRUE,
  has_missions BOOLEAN DEFAULT TRUE,
  price DECIMAL(10, 2) DEFAULT 0.00,
  price_yearly DECIMAL(10, 2) DEFAULT 0.00,
  feature_flags JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

