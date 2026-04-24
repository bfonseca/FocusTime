
-- FocusTime PostgreSQL Schema (Updated: 2026-04-24)

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  user_type TEXT NOT NULL DEFAULT 'INDIVIDUAL',
  tier TEXT NOT NULL DEFAULT 'GRATUITO',
  role TEXT NOT NULL DEFAULT 'OWNER',
  stripe_customer_id TEXT,
  subscription_id TEXT,
  subscription_status TEXT,
  payment_method_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Groups table
CREATE TABLE IF NOT EXISTS timer_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_password TEXT NOT NULL,
  control_mode TEXT NOT NULL DEFAULT 'SHARED',
  run_mode TEXT NOT NULL DEFAULT 'SIMULTANEOUS',
  default_timer_mode TEXT NOT NULL DEFAULT 'DOWN', -- UP for stopwatch, DOWN for timer
  max_time_per_user INTEGER,
  num_blocks INTEGER DEFAULT 1,
  block_duration INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Timers table
CREATE TABLE IF NOT EXISTS timers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  group_id UUID REFERENCES timer_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  duration INTEGER NOT NULL,
  "current_time" INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'STOPPED',
  last_started_at TIMESTAMP WITH TIME ZONE,
  edits_this_month INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Participants table
CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES timer_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  photo_url TEXT,
  timer_id UUID REFERENCES timers(id),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Admin Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_id TEXT,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Billing Invoices
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  stripe_invoice_id TEXT UNIQUE,
  amount_total INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  invoice_pdf TEXT,
  hosted_invoice_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
