import { Pool } from 'pg';

let pool: Pool | null = null;

export async function getDb() {
  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString) {
    throw new Error('❌ [DB] DATABASE_URL não definida! O PostgreSQL é obrigatório.');
  }

  if (pool) {
    const db = createPostgresProxy(pool);
    // Verificar schema mesmo que o pool já exista (ex: restart do server)
    await initializeSchema(db).catch(e => console.warn('⚠️ [DB] Erro ao verificar schema no pool existente:', e.message));
    return db;
  }

  try {
    console.log('🐘 [DB] Ligando ao PostgreSQL...');
    
    // Extraímos o host para log claro
    const url = new URL(connectionString);
    console.log('🔗 [DB] Host detectado:', url.host);
    
    const tempPool = new Pool({
      connectionString,
      connectionTimeoutMillis: 5000, // Menos tempo de espera para não travar o arranque
    });

    // IMPORTANTE: Adicionar listener de erro no pool para evitar crashes em erros de fundo
    tempPool.on('error', (err) => {
      console.error('👥 [DB] Erro inesperado no pool (idle client):', err.message);
    });

    // Teste de ligação inicial
    try {
      await tempPool.query('SELECT 1');
      console.log('✅ [DB] Ligação PostgreSQL estabelecida!');
    } catch (queryErr) {
      console.warn('⚠️ [DB] Aviso: Ligação inicial falhou, mas manteremos o pool para tentativas futuras:', (queryErr as Error).message);
    }
    
    pool = tempPool;
    const db = createPostgresProxy(pool);
    // Só tentamos initializeSchema se a ligação inicial funcionou, 
    // caso contrário o middleware 'checkDb' tratará de informar o utilizador.
    try {
      await initializeSchema(db);
    } catch (schemaErr) {
       console.warn('⚠️ [DB] Aviso: Falha ao inicializar schema (provavelmente a BD está offline):', (schemaErr as Error).message);
    }
    return db;
  } catch (err) {
    const errorMsg = (err as Error).message;
    console.error('❌ [DB] Falha crítica na configuração do pool:', errorMsg);
    throw err;
  }
}

function createPostgresProxy(p: Pool) {
  return {
    type: 'postgres',
    run: (sql: string, params: any[] = []) => {
      let i = 1;
      const pgSql = sql.replace(/\?/g, () => `$${i++}`);
      return p.query(pgSql, params);
    },
    get: async (sql: string, params: any[] = []) => {
      let i = 1;
      const pgSql = sql.replace(/\?/g, () => `$${i++}`);
      const res = await p.query(pgSql, params);
      return res.rows[0];
    },
    all: async (sql: string, params: any[] = []) => {
      let i = 1;
      const pgSql = sql.replace(/\?/g, () => `$${i++}`);
      const res = await p.query(pgSql, params);
      return res.rows;
    },
    exec: (sql: string) => p.query(sql)
  };
}

async function initializeSchema(db: any) {
  console.log(`🛠️ [DB] Inicializando schema PostgreSQL...`);

  // Tabelas e colunas esperadas baseadas no schema.sql
  const schemaDefinitions = [
    {
      name: 'users',
      createSql: `
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          user_type TEXT NOT NULL DEFAULT 'INDIVIDUAL',
          tier TEXT NOT NULL DEFAULT 'GRATUITO',
          role TEXT NOT NULL DEFAULT 'OWNER',
          stripe_customer_id TEXT,
          subscription_status TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'email', type: 'TEXT' },
        { name: 'password_hash', type: 'TEXT' },
        { name: 'full_name', type: 'TEXT' },
        { name: 'user_type', type: 'TEXT', default: "'INDIVIDUAL'" },
        { name: 'tier', type: 'TEXT', default: "'GRATUITO'" },
        { name: 'role', type: 'TEXT', default: "'OWNER'" },
        { name: 'stripe_customer_id', type: 'TEXT' },
        { name: 'subscription_status', type: 'TEXT' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'timer_groups',
      createSql: `
        CREATE TABLE IF NOT EXISTS timer_groups (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          group_password TEXT NOT NULL,
          control_mode TEXT NOT NULL DEFAULT 'SHARED',
          run_mode TEXT NOT NULL DEFAULT 'SIMULTANEOUS',
          max_time_per_user INTEGER,
          num_blocks INTEGER DEFAULT 1,
          block_duration INTEGER,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'owner_id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'group_password', type: 'TEXT' },
        { name: 'control_mode', type: 'TEXT', default: "'SHARED'" },
        { name: 'run_mode', type: 'TEXT', default: "'SIMULTANEOUS'" },
        { name: 'max_time_per_user', type: 'INTEGER' },
        { name: 'num_blocks', type: 'INTEGER', default: '1' },
        { name: 'block_duration', type: 'INTEGER' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'timers',
      createSql: `
        CREATE TABLE IF NOT EXISTS timers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          group_id UUID REFERENCES timer_groups(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          duration INTEGER NOT NULL,
          current_time INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'STOPPED',
          last_started_at TIMESTAMP WITH TIME ZONE,
          edits_this_month INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'user_id', type: 'UUID' },
        { name: 'group_id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'duration', type: 'INTEGER' },
        { name: 'current_time', type: 'INTEGER' },
        { name: 'status', type: 'TEXT', default: "'STOPPED'" },
        { name: 'last_started_at', type: 'TIMESTAMP WITH TIME ZONE' },
        { name: 'edits_this_month', type: 'INTEGER', default: '0' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'participants',
      createSql: `
        CREATE TABLE IF NOT EXISTS participants (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          group_id UUID NOT NULL REFERENCES timer_groups(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          photo_url TEXT,
          timer_id UUID REFERENCES timers(id),
          joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'group_id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'photo_url', type: 'TEXT' },
        { name: 'timer_id', type: 'UUID' },
        { name: 'joined_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'audit_logs',
      createSql: `
        CREATE TABLE IF NOT EXISTS audit_logs (
          id SERIAL PRIMARY KEY,
          admin_id UUID NOT NULL REFERENCES users(id),
          action TEXT NOT NULL,
          target_id TEXT,
          details JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'SERIAL' },
        { name: 'admin_id', type: 'UUID' },
        { name: 'action', type: 'TEXT' },
        { name: 'target_id', type: 'TEXT' },
        { name: 'details', type: 'JSONB' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    }
  ];

  // Sync columns for a table
  async function syncColumns(tableName: string, expectedColumns: any[]) {
    try {
      const currentColumns = await db.all(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = $1
      `, [tableName]);
      
      const columnNames = currentColumns.map((c: any) => c.column_name.toLowerCase());
      
      for (const col of expectedColumns) {
        if (!columnNames.includes(col.name.toLowerCase())) {
          console.log(`➕ [DB] Adicionando coluna '${col.name}' à tabela '${tableName}'...`);
          let alterSql = `ALTER TABLE ${tableName} ADD COLUMN ${col.name} ${col.type}`;
          if (col.default !== undefined) {
            alterSql += ` DEFAULT ${col.default}`;
          }
          await db.exec(alterSql);
        }
      }
    } catch (err: any) {
      console.warn(`⚠️ [DB] Erro ao sincronizar colunas de '${tableName}':`, err.message);
    }
  }

  for (const def of schemaDefinitions) {
    try {
      // 1. Garantir que a tabela existe
      await db.exec(def.createSql);
      
      // 2. Sincronizar colunas
      await syncColumns(def.name, def.columns);
      
      console.log(`✅ [DB] Tabela '${def.name}' sincronizada.`);
    } catch (error: any) {
      console.error(`❌ [DB] Erro ao sincronizar tabela '${def.name}':`, error.message);
    }
  }
  
  console.log("🏁 [DB] Schema PostgreSQL sincronizado com sucesso.");
}

export function getDbType() {
  return 'postgres';
}
