
import { Pool } from 'pg';

let pool: Pool | null = null;

export async function getDb() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL || 'postgres://postgres:focustime_pass@localhost:5432/focustime';
  
  pool = new Pool({
    connectionString,
  });

  // Database helper for Postgres
  const db: any = {
    run: (sql: string, params: any[] = []) => pool!.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params),
    get: async (sql: string, params: any[] = []) => {
      const res = await pool!.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params);
      return res.rows[0];
    },
    all: async (sql: string, params: any[] = []) => {
      const res = await pool!.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params);
      return res.rows;
    },
    exec: (sql: string) => pool!.query(sql)
  };

  // Initialize schema for Postgres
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
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.exec(`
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
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS timers (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      group_id TEXT,
      name TEXT NOT NULL,
      duration INTEGER NOT NULL,
      current_time INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'STOPPED',
      last_started_at TIMESTAMP,
      edits_this_month INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      name TEXT NOT NULL,
      photo_url TEXT,
      timer_id TEXT,
      joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE,
      FOREIGN KEY (timer_id) REFERENCES timers(id)
    );
  `);

  return db;
}
