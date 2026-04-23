
import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';

let db: Database | null = null;

export async function getDb() {
  if (db) return db;

  const dbPath = path.resolve(process.cwd(), 'database.sqlite');
  
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // Initialize schema for SQLite
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      user_type TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'GRATUITO',
      role TEXT NOT NULL DEFAULT 'OWNER',
      stripe_customer_id TEXT,
      subscription_status TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS timer_groups (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      group_password TEXT NOT NULL,
      control_mode TEXT NOT NULL DEFAULT 'SHARED',
      run_mode TEXT NOT NULL DEFAULT 'SIMULTANEOUS',
      max_time_per_user INTEGER,
      num_blocks INTEGER DEFAULT 1,
      block_duration INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS timers (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      group_id TEXT,
      name TEXT NOT NULL,
      duration INTEGER NOT NULL,
      current_time INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'STOPPED',
      last_started_at DATETIME,
      edits_this_month INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      name TEXT NOT NULL,
      photo_url TEXT,
      timer_id TEXT,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE,
      FOREIGN KEY (timer_id) REFERENCES timers(id)
    );
  `);

  return db;
}
