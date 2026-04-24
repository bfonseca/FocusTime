import { Pool } from 'pg';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

let pool: Pool | null = null;
let sqliteDb: any = null;
let currentDbType: 'postgres' | 'sqlite' = 'sqlite';

export async function getDb() {
  const connectionString = process.env.DATABASE_URL;
  
  // Se houver DATABASE_URL definido (ex: no teu Umbrel)
  if (connectionString && !sqliteDb) {
    if (pool) {
        // Mock db object using existing pool
        return {
            type: 'postgres',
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
    }

    try {
      console.log('🐘 [DB] Tentando ligar ao PostgreSQL...');
      const tempPool = new Pool({
        connectionString,
        connectionTimeoutMillis: 5000, // 5 segundos de timeout
      });

      // Testar ligação
      await tempPool.query('SELECT 1');
      console.log('✅ [DB] Ligação PostgreSQL estabelecida!');
      pool = tempPool;
      currentDbType = 'postgres';

      const db: any = {
        type: 'postgres',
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

      await initializeSchema(db);
      return db;
    } catch (err) {
      console.error('❌ [DB] Erro no PostgreSQL:', (err as Error).message);
      console.log('⚠️ [DB] Revertendo para SQLite para garantir que a App não para.');
      pool = null;
    }
  }

  // Fallback para SQLite (Ambiente Studio ou falha no Umbrel)
  if (sqliteDb) return sqliteDb;

  console.log('📁 [DB] Inicializando SQLite local...');
  const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || 'database.sqlite');
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const sdb = new Database(dbPath);
  currentDbType = 'sqlite';

  sqliteDb = {
    type: 'sqlite',
    run: async (sql: string, params: any[] = []) => sdb.prepare(sql).run(...params),
    get: async (sql: string, params: any[] = []) => sdb.prepare(sql).get(...params),
    all: async (sql: string, params: any[] = []) => sdb.prepare(sql).all(...params),
    exec: async (sql: string) => sdb.exec(sql)
  };

  await initializeSchema(sqliteDb);
  return sqliteDb;
}

async function initializeSchema(db: any) {
  const isPostgres = db.type === 'postgres';
  const timestampType = isPostgres ? 'TIMESTAMP' : 'DATETIME';
  const defaultNow = 'CURRENT_TIMESTAMP';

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
      created_at ${timestampType} DEFAULT ${defaultNow},
      updated_at ${timestampType} DEFAULT ${defaultNow}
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
      created_at ${timestampType} DEFAULT ${defaultNow},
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
      last_started_at ${timestampType},
      edits_this_month INTEGER DEFAULT 0,
      created_at ${timestampType} DEFAULT ${defaultNow},
      updated_at ${timestampType} DEFAULT ${defaultNow},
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
      joined_at ${timestampType} DEFAULT ${defaultNow},
      FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE,
      FOREIGN KEY (timer_id) REFERENCES timers(id)
    );
  `);
}

export function getDbType() {
  return currentDbType;
}
