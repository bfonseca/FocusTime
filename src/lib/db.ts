import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';

let pool: Pool | null = null;

export async function getDb() {
  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString || connectionString === 'postgres://postgres:password@db:5432/focustime' || connectionString.includes('YOUR_')) {
    console.warn('⚠️ [DB] DATABASE_URL parece ser um placeholder ou não está configurada.');
    // No AI Studio, se não houver DB, podemos tentar usar um fallback ou falhar graciosamente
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
      connectionTimeoutMillis: 5000,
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
      console.error('❌ [DB] Falha ao ligar ao PostgreSQL:', queryErr.message);
      throw queryErr;
    }
  } catch (err) {
    console.error('❌ [DB] Falha na configuração do PostgreSQL:', (err as Error).message);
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
          is_timer BOOLEAN DEFAULT TRUE,
          duration_mode TEXT DEFAULT 'SAME_AS_MISSION', -- 'SAME_AS_MISSION' or 'SPLIT_EQUAL'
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
        { name: 'is_timer', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'duration_mode', type: 'TEXT', default: "'SAME_AS_MISSION'" },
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
          owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
          group_id TEXT REFERENCES timer_groups(id) ON DELETE CASCADE,
          timer_id UUID REFERENCES timers(id) ON DELETE SET NULL,
          mission_id TEXT REFERENCES missions(id) ON DELETE SET NULL,
          name TEXT NOT NULL,
          photo_url TEXT,
          role TEXT,
          email TEXT,
          phone TEXT,
          joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'owner_id', type: 'UUID' },
        { name: 'group_id', type: 'TEXT' },
        { name: 'timer_id', type: 'UUID' },
        { name: 'mission_id', type: 'TEXT' },
        { name: 'name', type: 'TEXT' },
        { name: 'photo_url', type: 'TEXT' },
        { name: 'role', type: 'TEXT' },
        { name: 'email', type: 'TEXT' },
        { name: 'phone', type: 'TEXT' },
        { name: 'joined_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'affiliates',
      createSql: `
        CREATE TABLE IF NOT EXISTS affiliates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          code TEXT UNIQUE NOT NULL,
          commission_rate FLOAT DEFAULT 0.1,
          total_earnings DECIMAL(10, 2) DEFAULT 0.00,
          status TEXT DEFAULT 'ACTIVE',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'user_id', type: 'UUID' },
        { name: 'code', type: 'TEXT' },
        { name: 'commission_rate', type: 'FLOAT', default: '0.1' },
        { name: 'total_earnings', type: 'DECIMAL(10, 2)', default: '0.00' },
        { name: 'status', type: 'TEXT', default: "'ACTIVE'" },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
      ]
    },
    {
      name: 'coupons',
      createSql: `
        CREATE TABLE IF NOT EXISTS coupons (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          code TEXT UNIQUE NOT NULL,
          discount_percent INTEGER,
          discount_amount INTEGER,
          currency TEXT DEFAULT 'EUR',
          max_redemptions INTEGER,
          times_redeemed INTEGER DEFAULT 0,
          expires_at TIMESTAMP WITH TIME ZONE,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'code', type: 'TEXT' },
        { name: 'discount_percent', type: 'INTEGER' },
        { name: 'discount_amount', type: 'INTEGER' },
        { name: 'currency', type: 'TEXT', default: "'EUR'" },
        { name: 'max_redemptions', type: 'INTEGER' },
        { name: 'times_redeemed', type: 'INTEGER', default: '0' },
        { name: 'expires_at', type: 'TIMESTAMP WITH TIME ZONE' },
        { name: 'is_active', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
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
          price_yearly DECIMAL(10, 2) DEFAULT 0.00,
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
        { name: 'price_yearly', type: 'DECIMAL(10, 2)', default: '0.00' },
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
      name: 'translations',
      createSql: `
        CREATE TABLE IF NOT EXISTS translations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          key TEXT NOT NULL,
          lang TEXT NOT NULL,
          value TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(key, lang)
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'key', type: 'TEXT' },
        { name: 'lang', type: 'TEXT' },
        { name: 'value', type: 'TEXT' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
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
    },
    {
      name: 'blog_posts',
      createSql: `
        CREATE TABLE IF NOT EXISTS blog_posts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title TEXT NOT NULL,
          subtitle TEXT,
          author TEXT,
          content TEXT NOT NULL,
          image_url TEXT,
          content_images JSONB DEFAULT '[]'::jsonb,
          slug TEXT UNIQUE,
          is_hero BOOLEAN DEFAULT FALSE,
          published_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          is_published BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `,
      columns: [
        { name: 'id', type: 'UUID' },
        { name: 'title', type: 'TEXT' },
        { name: 'subtitle', type: 'TEXT' },
        { name: 'author', type: 'TEXT' },
        { name: 'content', type: 'TEXT' },
        { name: 'image_url', type: 'TEXT' },
        { name: 'content_images', type: 'JSONB', default: "'[]'" },
        { name: 'slug', type: 'TEXT' },
        { name: 'is_hero', type: 'BOOLEAN', default: 'FALSE' },
        { name: 'published_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'is_published', type: 'BOOLEAN', default: 'TRUE' },
        { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' },
        { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE', default: 'CURRENT_TIMESTAMP' }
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
      
      for (const col of expectedColumns) {
        const currentCol = currentColumns.find((c: any) => c.column_name.toLowerCase() === col.name.toLowerCase());
        
        if (!currentCol) {
          console.log(`➕ [DB] Adicionando coluna '${col.name}' à tabela '${tableName}'...`);
          let alterSql = `ALTER TABLE ${tableName} ADD COLUMN "${col.name}" ${col.type}`;
          if (col.default !== undefined) {
             alterSql += ` DEFAULT ${col.default}`;
          }
          await db.exec(alterSql);
        } else {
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
                WHERE kcu.column_name = $1 AND kcu.table_name = $2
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
      if (def.name === 'translations') {
         // Check if it's the old format
         const hasPt = await db.get(`
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'translations' AND column_name = 'pt'
         `);
         if (hasPt) {
           console.log("🔄 [DB] Detectado formato antigo de traduções. Migrando...");
           await db.exec("DROP TABLE translations CASCADE");
         }
      }

      let createSql = def.createSql;
      // Postgres: remover referências temporariamente para sync sem erros de ordem
      createSql = createSql.replace(/REFERENCES\s+\w+\(\w+\)(\s+ON\s+DELETE\s+\w+)?(\s+ON\s+UPDATE\s+\w+)?/gi, '');

      await db.exec(createSql);
      
      // 2. Sincronizar colunas (incluindo conversões de tipo)
      await syncColumns(def.name, def.columns);
      
      // 3. Garantir que o ID é PRIMARY KEY se a constraint foi dropada durante a conversão
      const idCol = def.columns.find(c => c.name === 'id');
      if (idCol && idCol.type.includes('UUID')) {
        try {
          const hasPk = await db.get(`
            SELECT count(*) as count
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
              AND tc.table_schema = kcu.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = $1
          `, [def.name]);
          
          if (parseInt(hasPk.count) === 0) {
            console.log(`🔑 [DB] Re-adicionando PRIMARY KEY a '${def.name}'...`);
            await db.exec(`ALTER TABLE ${def.name} ADD PRIMARY KEY (id)`);
          }
        } catch (pkErr: any) {
          console.warn(`⚠️ [DB] Erro ao verificar/adicionar PK em '${def.name}':`, pkErr.message);
        }
      }
      
      console.log(`✅ [DB] Tabela '${def.name}' sincronizada.`);

      // Migração específica para a estrutura híbrida de utilizadores
      if (def.name === 'users') {
        try {
          const hasFullName = await db.get(`
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'users' AND column_name = 'full_name'
          `);
          
          if (hasFullName) {
            console.log("🔄 [DB] Migrando 'full_name' para 'profile_meta'...");
            await db.exec("UPDATE users SET profile_meta = '{}'::jsonb WHERE profile_meta IS NULL");
            await db.exec("UPDATE users SET profile_meta = profile_meta || jsonb_build_object('fullName', full_name) WHERE full_name IS NOT NULL");
            await db.exec("ALTER TABLE users DROP COLUMN full_name");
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

  // Especificamente para tiers, remover constraints UNIQUE se existirem para permitir duplicados por plano
  try {
    console.log("🛠️ [DB] Removendo constraints UNIQUE de 'tiers'...");
    await db.exec('ALTER TABLE tiers DROP CONSTRAINT IF EXISTS tiers_name_key');
    await db.exec('ALTER TABLE tiers DROP CONSTRAINT IF EXISTS tiers_slug_key');
  } catch (e: any) {
    console.warn("⚠️ [DB] Aviso ao remover constraints de tiers:", e.message);
  }

  // Bloco final para garantir todas as Chaves Estrangeiras
  console.log("🛠️ [DB] Aplicando Chaves Estrangeiras finais...");
  const finalConstraints = [
    { table: 'timer_groups', sql: 'ALTER TABLE timer_groups ADD CONSTRAINT fk_groups_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE' },
    { table: 'participants', sql: 'ALTER TABLE participants ADD CONSTRAINT fk_participants_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE' },
    { table: 'affiliates', sql: 'ALTER TABLE affiliates ADD CONSTRAINT fk_affiliates_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE' },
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

  // Índices para performance
  console.log("🛠️ [DB] Criando índices de performance...");
  const performanceIndexes = [
    'CREATE INDEX IF NOT EXISTS idx_groups_owner ON timer_groups(owner_id)',
    'CREATE INDEX IF NOT EXISTS idx_timers_user ON timers(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_users_profile_meta_gin ON users USING gin (profile_meta)',
    'CREATE INDEX IF NOT EXISTS idx_participants_group ON participants(group_id)',
    'CREATE INDEX IF NOT EXISTS idx_participants_owner ON participants(owner_id)',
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
  return 'postgres';
}
