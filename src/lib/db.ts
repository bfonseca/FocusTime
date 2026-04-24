import { Pool } from 'pg';

let pool: Pool | null = null;

export async function getDb() {
  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString) {
    throw new Error('❌ [DB] DATABASE_URL não definida! O PostgreSQL é obrigatório.');
  }

  if (pool) return createPostgresProxy(pool);

  try {
    console.log('🐘 [DB] Ligando ao PostgreSQL...');
    console.log('🔗 [DB] Host:', new URL(connectionString).host);
    
    const tempPool = new Pool({
      connectionString,
      connectionTimeoutMillis: 10000,
    });

    // Teste de ligação
    await tempPool.query('SELECT 1');
    console.log('✅ [DB] Ligação PostgreSQL estabelecida!');
    
    pool = tempPool;
    const db = createPostgresProxy(pool);
    await initializeSchema(db);
    return db;
  } catch (err) {
    console.error('❌ [DB] Erro fatal na ligação ao PostgreSQL:', (err as Error).message);
    throw err;
  }
}

function createPostgresProxy(p: Pool) {
  return {
    type: 'postgres',
    run: (sql: string, params: any[] = []) => {
      // Converte ? para $n para o driver pg
      const pgSql = sql.replace(/\?/g, (_, i) => `$${i + 1}`);
      return p.query(pgSql, params);
    },
    get: async (sql: string, params: any[] = []) => {
      const pgSql = sql.replace(/\?/g, (_, i) => `$${i + 1}`);
      const res = await p.query(pgSql, params);
      return res.rows[0];
    },
    all: async (sql: string, params: any[] = []) => {
      const pgSql = sql.replace(/\?/g, (_, i) => `$${i + 1}`);
      const res = await p.query(pgSql, params);
      return res.rows;
    },
    exec: (sql: string) => p.query(sql)
  };
}

async function initializeSchema(db: any) {
  console.log(`🛠️ [DB] Inicializando schema PostgreSQL...`);

  const tables = [
    {
      name: 'users',
      sql: `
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
      `
    },
    {
      name: 'timer_groups',
      sql: `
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
      `
    },
    {
      name: 'timers',
      sql: `
        CREATE TABLE IF NOT EXISTS timers (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          group_id TEXT,
          name TEXT NOT NULL,
          duration INTEGER NOT NULL,
          current_time INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'STOPPED',
          mode TEXT NOT NULL DEFAULT 'DOWN',
          last_started_at TIMESTAMP,
          edits_this_month INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE
        );
      `
    },
    {
      name: 'participants',
      sql: `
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
      `
    }
  ];

  for (const table of tables) {
    try {
      await db.exec(table.sql);
      console.log(`✅ [DB] Tabela '${table.name}' garantida.`);
    } catch (error) {
      console.error(`❌ [DB] Erro ao criar tabela '${table.name}':`, (error as Error).message);
      // Não mandamos throw aqui para tentar as outras, ou mandamos? 
      // Se users falha, as outras falham por FK. Melhor mandar throw.
      throw error;
    }
  }
  
  console.log("🏁 [DB] Schema PostgreSQL pronto.");
}

export function getDbType() {
  return 'postgres';
}
