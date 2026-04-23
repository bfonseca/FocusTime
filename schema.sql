
-- FocusTime PostgreSQL Schema

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  user_type TEXT NOT NULL CHECK (user_type IN ('INDIVIDUAL', 'COMPANY')),
  tier TEXT NOT NULL DEFAULT 'GRATUITO' CHECK (tier IN ('GRATUITO', 'STANDARD', 'PRO')),
  role TEXT NOT NULL DEFAULT 'OWNER' CHECK (role IN ('SUPERADMIN', 'ADMIN', 'OWNER')),
  stripe_customer_id TEXT,
  subscription_status TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Groups table
CREATE TABLE IF NOT EXISTS timer_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_password TEXT NOT NULL, -- Password for participants to join
  control_mode TEXT NOT NULL DEFAULT 'SHARED' CHECK (control_mode IN ('EXCLUSIVE', 'SHARED')),
  run_mode TEXT NOT NULL DEFAULT 'SIMULTANEOUS' CHECK (run_mode IN ('SIMULTANEOUS', 'SEQUENTIAL')),
  max_time_per_user INTEGER, -- in seconds, null for unlimited
  num_blocks INTEGER DEFAULT 1,
  block_duration INTEGER, -- in seconds
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Timers table (Individual and Group child timers)
CREATE TABLE IF NOT EXISTS timers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- Null if part of a group
  group_id UUID REFERENCES timer_groups(id) ON DELETE CASCADE, -- Null if strictly individual
  name TEXT NOT NULL,
  duration INTEGER NOT NULL, -- initial duration in seconds
  current_time INTEGER NOT NULL, -- remaining time in seconds
  status TEXT NOT NULL DEFAULT 'STOPPED' CHECK (status IN ('RUNNING', 'PAUSED', 'STOPPED')),
  last_started_at TIMESTAMP WITH TIME ZONE,
  edits_this_month INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Participants table (Sessions)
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
