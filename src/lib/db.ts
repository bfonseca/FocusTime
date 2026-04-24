import { Pool } from 'pg';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

let pool: Pool | null = null;
let sqliteDb: any = null;
let currentDbType: 'postgres' | 'sqlite' = 'sqlite';

export async function getDb() {
  // 1. Tentar PostgreSQL (Ideal para Produção/Umbrel)
  const connectionString = process.env.DATABASE_URL;
  
  if (connectionString) {
    if (pool) return createPostgresProxy(pool);

    try {
      console.log('🐘 [DB] Tentando ligar ao PostgreSQL...');
      console.log('🔗 [DB] URL:', connectionString.replace(/:[^:]+@/, ':****@')); // Oculta pass no log
      
      const tempPool = new Pool({
        connectionString,
        connectionTimeoutMillis: 10000,
      });

      // Teste de fogo
      await tempPool.query('SELECT 1');
      console.log('✅ [DB] Sucesso! PostgreSQL está online.');
      
      pool = tempPool;
      currentDbType = 'postgres';
      const db = createPostgresProxy(pool);
      await initializeSchema(db);
      return db;
    } catch (err) {
      console.error('❌ [DB] Falha no PostgreSQL:', (err as Error).message);
      if (process.env.NODE_ENV === 'production') {
        console.error('🚨 [DB] ERRO CRÍTICO: Em produção o Postgres é obrigatório. Tentando novamente...');
      }
    }
  }

  // 2. Fallback para SQLite (Desenvolvimento/Studio)
  if (sqliteDb) return sqliteDb;

  console.log('📁 [DB] Inicializando SQLite local (Fallback)...');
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

function createPostgresProxy(p: Pool) {
  return {
    type: 'postgres',
    run: (sql: string, params: any[] = []) => p.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params),
    get: async (sql: string, params: any[] = []) => {
      const res = await p.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params);
      return res.rows[0];
    },
    all: async (sql: string, params: any[] = []) => {
      const res = await p.query(sql.replace(/\?/g, (_, i) => `$${i + 1}`), params);
      return res.rows;
    },
    exec: (sql: string) => p.query(sql)
  };
}

async function initializeSchema(db: any) {
  const isPostgres = db.type === 'postgres';
  const timestampType = isPostgres ? 'TIMESTAMP' : 'DATETIME';
  const defaultNow = 'CURRENT_TIMESTAMP';

  console.log(`🛠️ [DB] Inicializando schema (${db.type})...`);

  try {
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
    console.log("✅ [DB] Tabela 'users' pronta.");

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
    console.log("✅ [DB] Tabela 'timer_groups' pronta.");

    await db.exec(`
      CREATE TABLE IF NOT EXISTS timers (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        group_id TEXT,
        name TEXT NOT NULL,
        duration INTEGER NOT NULL,
        current_time INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'STOPPED',
        mode TEXT NOT NULL DEFAULT 'DOWN', -- 'DOWN' para temporizador, 'UP' para cronómetro
        last_started_at ${timestampType},
        edits_this_month INTEGER DEFAULT 0,
        created_at ${timestampType} DEFAULT ${defaultNow},
        updated_at ${timestampType} DEFAULT ${defaultNow},
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE
      );
    `);
    console.log("✅ [DB] Tabela 'timers' pronta.");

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
    console.log("✅ [DB] Tabela 'participants' pronta.");
    
    console.log("🏁 [DB] Schema inicializado com sucesso.");
  } catch (error) {
    console.error("❌ [DB] Erro ao inicializar schema:", error);
    throw error;
  }
}

export function getDbType() {
  return currentDbType;
}
