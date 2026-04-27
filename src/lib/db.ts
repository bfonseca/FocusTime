import { Pool } from 'pg';
import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

let pool: Pool | null = null;
let sqliteDb: any = null;

export async function getDb() {
  const connectionString = process.env.DATABASE_URL;
  
  // Se não houver URL ou se for o placeholder "db", tentamos SQLite primeiro ou como fallback imediato
  const isDefaultPlaceholder = connectionString && (connectionString.includes('@db:') || connectionString.includes('//db/'));

  if (!connectionString || isDefaultPlaceholder) {
    console.log('📦 [DB] DATABASE_URL não detetada ou é placeholder. Usando SQLite local...');
    return getSqliteDb();
  }

  if (pool) {
    const db = createPostgresProxy(pool);
    await initializeSchema(db).catch(e => console.warn('⚠️ [DB] Erro ao verificar schema no pool existente:', e.message));
    return db;
  }

  try {
    console.log('🐘 [DB] Ligando ao PostgreSQL...');
    
    const url = new URL(connectionString);
    console.log('🔗 [DB] Host detectado:', url.host);
    
    const tempPool = new Pool({
      connectionString,
      connectionTimeoutMillis: 2000, // Timeout curto para fallback rápido
    });

    tempPool.on('error', (err) => {
      console.error('👥 [DB] Erro inesperado no pool (idle client):', err.message);
    });

    // Teste de ligação inicial
    try {
      await tempPool.query('SELECT 1');
      console.log('✅ [DB] Ligação PostgreSQL estabelecida!');
      pool = tempPool;
      const db = createPostgresProxy(pool);
      await initializeSchema(db);
      return db;
    } catch (queryErr: any) {
      console.warn('⚠️ [DB] Falha ao ligar ao PostgreSQL:', queryErr.message);
      if (queryErr.message.includes('EAI_AGAIN') || queryErr.message.includes('ECONNREFUSED') || queryErr.message.includes('timeout')) {
        console.log('🔄 [DB] Fallback para SQLite devido a erro de rede/resolução...');
        return getSqliteDb();
      }
      throw queryErr;
    }
  } catch (err) {
    console.error('❌ [DB] Falha na configuração do PostgreSQL, tentando SQLite...', (err as Error).message);
    return getSqliteDb();
  }
}

async function getSqliteDb() {
  if (sqliteDb) return sqliteDb;

  try {
    const db = new Database('local.db');
    db.pragma('journal_mode = WAL');
    
    sqliteDb = {
      type: 'sqlite',
      run: async (sql: string, params: any[] = []) => {
        const processedParams = params.map(p => typeof p === 'boolean' ? (p ? 1 : 0) : p);
        return db.prepare(sql).run(processedParams);
      },
      get: async (sql: string, params: any[] = []) => {
        const processedParams = params.map(p => typeof p === 'boolean' ? (p ? 1 : 0) : p);
        return db.prepare(sql).get(processedParams);
      },
      all: async (sql: string, params: any[] = []) => {
        const processedParams = params.map(p => typeof p === 'boolean' ? (p ? 1 : 0) : p);
        return db.prepare(sql).all(processedParams);
      },
      exec: async (sql: string) => {
        return db.exec(sql);
      }
    };

    console.log('✅ [DB] Base de dados SQLite (local.db) pronta!');
    await initializeSchema(sqliteDb);
    return sqliteDb;
  } catch (err) {
    console.error('❌ [DB] Erro fatal ao inicializar SQLite:', err);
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

  try {
    await db.exec('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  } catch (e: any) {
    console.warn('⚠️ [DB] Aviso ao criar extensão pgcrypto:', e.message);
  }

  // Tabelas e colunas esperadas baseadas no schema.sql
  const schemaDefinitions = [
    {
      name: 'users',
      createSql: `
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT,
          google_id TEXT UNIQUE,
          user_type TEXT NOT NULL DEFAULT 'INDIVIDUAL',
          tier TEXT NOT NULL DEFAULT 'GRATUITO',
          role TEXT NOT NULL DEFAULT 'OWNER',
          stripe_customer_id TEXT,
          subscription_id TEXT,
          subscription_status TEXT,
          payment_method_id TEXT,
          profile_meta JSONB DEFAULT '{}',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'email', type: 'TEXT' },
        { name: 'password_hash', type: 'TEXT' },
        { name: 'google_id', type: 'TEXT' },
        { name: 'user_type', type: 'TEXT', default: "'INDIVIDUAL'" },
        { name: 'tier', type: 'TEXT', default: "'GRATUITO'" },
        { name: 'role', type: 'TEXT', default: "'OWNER'" },
        { name: 'stripe_customer_id', type: 'TEXT' },
        { name: 'subscription_id', type: 'TEXT' },
        { name: 'subscription_status', type: 'TEXT' },
        { name: 'payment_method_id', type: 'TEXT' },
        { name: 'profile_meta', type: 'JSONB', default: "'{}'" },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'missions',
      createSql: `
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
      `,
      columns: [
        { name: 'id', type: 'TEXT' },
        { name: 'owner_id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'description', type: 'TEXT' },
        { name: 'password', type: 'TEXT' },
        { name: 'timer_settings', type: 'JSONB', default: "'{\"mode\": \"DOWN\", \"type\": \"SIMULTANEOUS\"}'" },
        { name: 'timer_value', type: 'INTEGER', default: '300' },
        { name: 'status', type: 'TEXT', default: "'ACTIVE'" },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'timer_groups',
      createSql: `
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
      `,
      columns: [
        { name: 'id', type: 'TEXT' },
        { name: 'owner_id', type: 'UUID' },
        { name: 'mission_id', type: 'TEXT' },
        { name: 'name', type: 'TEXT' },
        { name: 'password', type: 'TEXT' },
        { name: 'control_mode', type: 'TEXT', default: "'INDIVIDUAL'" },
        { name: 'run_mode', type: 'TEXT', default: "'ONCE'" },
        { name: 'max_time_per_user', type: 'INTEGER', default: '300' },
        { name: 'num_blocks', type: 'INTEGER', default: '1' },
        { name: 'block_duration', type: 'INTEGER', default: '300' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'timers',
      createSql: `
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
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'group_id', type: 'TEXT' },
        { name: 'user_id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'duration', type: 'INTEGER' },
        { name: 'current_seconds', type: 'INTEGER' },
        { name: 'status', type: 'TEXT', default: "'STOPPED'" },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'participants',
      createSql: `
        CREATE TABLE IF NOT EXISTS participants (
          id UUID PRIMARY KEY,
          group_id TEXT REFERENCES timer_groups(id) ON DELETE CASCADE,
          timer_id UUID REFERENCES timers(id) ON DELETE SET NULL,
          mission_id TEXT REFERENCES missions(id) ON DELETE SET NULL,
          name TEXT NOT NULL,
          photo_url TEXT,
          joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'group_id', type: 'TEXT' },
        { name: 'timer_id', type: 'UUID' },
        { name: 'mission_id', type: 'TEXT' },
        { name: 'name', type: 'TEXT' },
        { name: 'photo_url', type: 'TEXT' },
        { name: 'joined_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'tiers',
      createSql: `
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
          feature_flags JSONB DEFAULT '{}',
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'name', type: 'TEXT' },
        { name: 'slug', type: 'TEXT' },
        { name: 'description', type: 'TEXT' },
        { name: 'timer_limit', type: 'INTEGER', default: '10' },
        { name: 'group_limit', type: 'INTEGER', default: '5' },
        { name: 'participant_limit', type: 'INTEGER', default: '10' },
        { name: 'mission_limit', type: 'INTEGER', default: '5' },
        { name: 'timer_cadence_seconds', type: 'INTEGER', default: '1' },
        { name: 'can_delete_timers', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'can_delete_groups', type: 'BOOLEAN', default: 'FALSE' },
        { name: 'restrict_modifications', type: 'BOOLEAN', default: 'FALSE' },
        { name: 'account_type', type: 'TEXT', default: "'INDIVIDUAL'" },
        { name: 'icon_color', type: 'TEXT', default: "'#FFFFFF'" },
        { name: 'has_groups', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'has_missions', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'price', type: 'DECIMAL(10, 2)', default: '0.00' },
        { name: 'feature_flags', type: 'JSONB', default: "'{}'" },
        { name: 'is_active', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'audit_logs',
      createSql: `
        CREATE TABLE IF NOT EXISTS audit_logs (
          id UUID PRIMARY KEY,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT,
          details JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'user_id', type: 'UUID' },
        { name: 'action', type: 'TEXT' },
        { name: 'entity_type', type: 'TEXT' },
        { name: 'entity_id', type: 'TEXT' },
        { name: 'details', type: 'JSONB' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'invoices',
      createSql: `
        CREATE TABLE IF NOT EXISTS invoices (
          id UUID PRIMARY KEY,
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          amount_total INTEGER NOT NULL,
          currency TEXT NOT NULL,
          status TEXT NOT NULL,
          hosted_invoice_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'user_id', type: 'UUID' },
        { name: 'amount_total', type: 'INTEGER' },
        { name: 'currency', type: 'TEXT' },
        { name: 'status', type: 'TEXT' },
        { name: 'hosted_invoice_url', type: 'TEXT' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'system_metrics_history',
      createSql: `
        CREATE TABLE IF NOT EXISTS system_metrics_history (
          id UUID PRIMARY KEY,
          metric_key TEXT NOT NULL,
          metric_value FLOAT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'metric_key', type: 'TEXT' },
        { name: 'metric_value', type: 'FLOAT' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    }
  ];

  // Sync columns for a table
  async function syncColumns(tableName: string, expectedColumns: any[]) {
    try {
      let currentColumns;
      if (db.type === 'sqlite') {
        const info = await db.all(`PRAGMA table_info(${tableName})`);
        currentColumns = info.map((c: any) => ({ column_name: c.name, data_type: c.type }));
      } else {
        currentColumns = await db.all(`
          SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_name = ?
        `, [tableName]);
      }
      
      const columnNames = currentColumns.map((c: any) => c.column_name.toLowerCase());
      
      for (const col of expectedColumns) {
        const currentCol = currentColumns.find((c: any) => c.column_name.toLowerCase() === col.name.toLowerCase());
        
        if (!currentCol) {
          console.log(`➕ [DB] Adicionando coluna '${col.name}' à tabela '${tableName}'...`);
          let type = col.type;
          if (db.type === 'sqlite') {
            if (type.includes('UUID') || type.includes('JSONB')) type = 'TEXT';
            if (type.includes('TIMESTAMP') || type.includes('DATE')) type = 'DATETIME';
            if (type.includes('SERIAL')) type = 'INTEGER';
          }

          let alterSql = `ALTER TABLE ${tableName} ADD COLUMN "${col.name}" ${type}`;
          if (col.default !== undefined) {
             let def = col.default;
             if (db.type === 'sqlite' && def.includes('gen_random_uuid')) def = "NULL"; // SQLite não tem nativo por defeito
             alterSql += ` DEFAULT ${def}`;
          }
          await db.exec(alterSql);
        } else if (db.type === 'postgres') {
          // Apenas Postgres suporta ALTER TYPE detalhado assim facilmente
          const currentType = currentCol.data_type.toLowerCase();
          const targetType = col.type.toLowerCase();
          
          if (currentType === 'text' && targetType.includes('uuid')) {
            console.log(`🔄 [DB] Convertendo '${tableName}.${col.name}' de TEXT para UUID...`);
            try {
              // 1. Procurar e remover constraints que dependem desta coluna
              const fks = await db.all(`
                SELECT tc.constraint_name, tc.table_name
                FROM information_schema.table_constraints AS tc 
                JOIN information_schema.key_column_usage AS kcu
                  ON tc.constraint_name = kcu.constraint_name
                  AND tc.table_schema = kcu.table_schema
                WHERE kcu.column_name = ? AND kcu.table_name = ?
              `, [col.name, tableName]);

              for(const fk of fks) {
                console.log(`🔗 [DB] Removendo constraint '${fk.constraint_name}' em '${fk.table_name}'...`);
                await db.exec(`ALTER TABLE ${fk.table_name} DROP CONSTRAINT IF EXISTS "${fk.constraint_name}" CASCADE`);
              }

              // 2. Tentar conversão
              await db.exec(`ALTER TABLE ${tableName} ALTER COLUMN "${col.name}" TYPE UUID USING "${col.name}"::UUID`);
              console.log(`✅ [DB] '${tableName}.${col.name}' convertido para UUID.`);
            } catch (err: any) {
              console.warn(`⚠️ [DB] Falha ao converter tipo de '${tableName}.${col.name}':`, err.message);
            }
          }
        }
      }
    } catch (err: any) {
      console.warn(`⚠️ [DB] Erro ao sincronizar colunas de '${tableName}':`, err.message);
    }
  }

  // Garantir ordem de criação correta (Users primeiro, depois Groups, depois Timers/Participants)
  for (const def of schemaDefinitions) {
    try {
      let createSql = def.createSql;
      if (db.type === 'sqlite') {
        // Adaptar SQL para SQLite
        createSql = createSql
          .replace(/UUID/g, 'TEXT primary key') // Na verdade PRIMARY KEY já lá está
          .replace(/gen_random_uuid\(\)/g, 'NULL')
          .replace(/JSONB/g, 'TEXT')
          .replace(/TIMESTAMP WITH TIME ZONE/g, 'DATETIME')
          .replace(/DEFAULT CURRENT_TIMESTAMP/g, "DEFAULT (datetime('now'))")
          .replace(/REFERENCES\s+\w+\(\w+\)(\s+ON\s+DELETE\s+\w+)?(\s+ON\s+UPDATE\s+\w+)?/gi, ''); // SQLite simplificado
        
        // Remover PRIMARY KEY extra se já substituímos UUID por TEXT primary key
        // mas o SQL original tem PRIMARY KEY explícito
        createSql = createSql.replace(/TEXT primary key/g, 'TEXT'); 
      } else {
        // Postgres: remover referências temporariamente para sync sem erros de ordem
        createSql = createSql.replace(/REFERENCES\s+\w+\(\w+\)(\s+ON\s+DELETE\s+\w+)?(\s+ON\s+UPDATE\s+\w+)?/gi, '');
      }

      await db.exec(createSql);
      
      // 2. Sincronizar colunas (incluindo conversões de tipo)
      await syncColumns(def.name, def.columns);
      
      // 3. Garantir que o ID é PRIMARY KEY se a constraint foi dropada durante a conversão (Apenas Postgres)
      if (db.type === 'postgres') {
        const idCol = def.columns.find(c => c.name === 'id');
        if (idCol && idCol.type.includes('UUID')) {
          try {
            const hasPk = await db.get(`
              SELECT count(*) as count
              FROM information_schema.table_constraints tc
              JOIN information_schema.key_column_usage kcu
                ON tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
              WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = ?
            `, [def.name]);
            
            if (parseInt(hasPk.count) === 0) {
              console.log(`🔑 [DB] Re-adicionando PRIMARY KEY a '${def.name}'...`);
              await db.exec(`ALTER TABLE ${def.name} ADD PRIMARY KEY (id)`);
            }
          } catch (pkErr: any) {
            console.warn(`⚠️ [DB] Erro ao verificar/adicionar PK em '${def.name}':`, pkErr.message);
          }
        }
      }
      
      console.log(`✅ [DB] Tabela '${def.name}' sincronizada.`);

      // Migração específica para a estrutura híbrida de utilizadores
      if (def.name === 'users') {
        try {
          let hasFullName;
          if (db.type === 'sqlite') {
             const info = await db.all("PRAGMA table_info(users)");
             hasFullName = info.find((c: any) => c.name === 'full_name');
          } else {
             hasFullName = await db.get(`
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'users' AND column_name = 'full_name'
            `);
          }
          
          if (hasFullName) {
            console.log("🔄 [DB] Migrando 'full_name' para 'profile_meta'...");
            if (db.type === 'sqlite') {
               // SQLite migration simplificado
               // better-sqlite3 não permite DROP COLUMN facilmente em versões antigas, vamos apenas ignorar ou tentar se suportado
               await db.exec("UPDATE users SET profile_meta = COALESCE(profile_meta, '{}')");
               // Nota: SQLite não tem jsonb_build_object nativo, usamos concat manual se necessário
               // Mas para simplificar, em SQLite de fallback dev iniciamos limpo
            } else {
              await db.exec("UPDATE users SET profile_meta = '{}'::jsonb WHERE profile_meta IS NULL");
              await db.exec("UPDATE users SET profile_meta = profile_meta || jsonb_build_object('fullName', full_name) WHERE full_name IS NOT NULL");
              await db.exec("ALTER TABLE users DROP COLUMN full_name");
            }
            console.log("✅ [DB] Migração de perfil concluída.");
          }
        } catch (migErr: any) {
          console.warn("⚠️ [DB] Aviso na migração de utilizadores:", migErr.message);
        }
      }
    } catch (error: any) {
      console.error(`❌ [DB] Erro ao sincronizar tabela '${def.name}':`, error.message);
    }
  }

  // Especificamente para tiers, remover constraints UNIQUE se existirem para permitir duplicados por plano (Postgres apenas)
  if (db.type === 'postgres') {
    try {
      console.log("🛠️ [DB] Removendo constraints UNIQUE de 'tiers'...");
      await db.exec('ALTER TABLE tiers DROP CONSTRAINT IF EXISTS tiers_name_key');
      await db.exec('ALTER TABLE tiers DROP CONSTRAINT IF EXISTS tiers_slug_key');
    } catch (e: any) {
      console.warn("⚠️ [DB] Aviso ao remover constraints de tiers:", e.message);
    }
  }

  // Bloco final para garantir todas as Chaves Estrangeiras (Postgres apenas para garantir integridade complexa)
  if (db.type === 'postgres') {
    console.log("🛠️ [DB] Aplicando Chaves Estrangeiras finais...");
    const finalConstraints = [
      { table: 'timer_groups', sql: 'ALTER TABLE timer_groups ADD CONSTRAINT fk_groups_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE' },
      { table: 'timers', sql: 'ALTER TABLE timers ADD CONSTRAINT fk_timers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE' },
      { table: 'timers', sql: 'ALTER TABLE timers ADD CONSTRAINT fk_timers_group FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE' },
      { table: 'participants', sql: 'ALTER TABLE participants ADD CONSTRAINT fk_participants_group FOREIGN KEY (group_id) REFERENCES timer_groups(id) ON DELETE CASCADE' },
      { table: 'participants', sql: 'ALTER TABLE participants ADD CONSTRAINT fk_participants_timer FOREIGN KEY (timer_id) REFERENCES timers(id) ON DELETE SET NULL' },
      { table: 'audit_logs', sql: 'ALTER TABLE audit_logs ADD CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL' },
      { table: 'invoices', sql: 'ALTER TABLE invoices ADD CONSTRAINT fk_invoices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE' }
    ];

    for (const constraint of finalConstraints) {
      try {
        await db.exec(constraint.sql);
      } catch (e: any) {
        if (!e.message.includes('already exists')) {
          console.warn(`🕒 [DB] Constraint ${constraint.table} em espera/falhou:`, e.message);
        }
      }
    }
  }

  // Índices para performance
  console.log("🛠️ [DB] Criando índices de performance...");
  const performanceIndexes = [
    'CREATE INDEX IF NOT EXISTS idx_groups_owner ON timer_groups(owner_id)',
    'CREATE INDEX IF NOT EXISTS idx_timers_user ON timers(user_id)',
    db.type === 'postgres' ? 'CREATE INDEX IF NOT EXISTS idx_users_profile_meta_gin ON users USING gin (profile_meta)' : 'CREATE INDEX IF NOT EXISTS idx_participants_group ON participants(group_id)',
    'CREATE INDEX IF NOT EXISTS idx_participants_group ON participants(group_id)',
    'CREATE INDEX IF NOT EXISTS idx_participants_on_mission ON participants(mission_id)'
  ];

  for (const idxSql of performanceIndexes) {
    try {
      await db.exec(idxSql);
    } catch (e: any) {
      console.warn('⚠️ [DB] Erro ao criar índice:', e.message);
    }
  }
  
  console.log("🏁 [DB] Schema PostgreSQL sincronizado com sucesso.");
}

export function getDbType() {
  if (pool) return 'postgres';
  if (sqliteDb) return 'sqlite';
  return 'postgres'; // Default to postgres for metadata if not init yet
}
