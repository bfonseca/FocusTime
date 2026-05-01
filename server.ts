
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import v8 from "v8";
import os from "os";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import sharp from "sharp";
import { getDb, getDbType } from "./src/lib/db.js";
import { v4 as uuidv4 } from "uuid";
import { UserTier, UserType, UserRole, TIER_LIMITS } from "./src/types/tiers.js";
import { getLogs } from "./src/lib/logger.js";
import dotenv from "dotenv";
import { INITIAL_TRANSLATIONS } from "./src/constants/initialTranslations.js";

console.log("⚡ [BOOT] Server script starting...");

// Load environment variables
dotenv.config();

// --- Global Error Handlers ---
process.on('unhandledRejection', (reason) => {
  console.error('🚨 [FATAL] Promessa rejeitada não capturada:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('🚨 [FATAL] Exceção não capturada:', err.message);
});

const JWT_SECRET = process.env.JWT_SECRET || "focustime-secret-key-123";

const DEFAULT_PROFILE_META = {
  fullName: "Utilizador",
  phone: "",
  address: "",
  bio: "",
  avatarUrl: null
};

function generateShortId(length = 6) {
  return Math.random().toString(36).substring(2, 2 + length).toUpperCase();
}

function mergeProfile(profileMeta: any) {
  let meta = profileMeta;
  if (typeof profileMeta === 'string') {
    try {
      meta = JSON.parse(profileMeta);
    } catch {
      meta = {};
    }
  } else if (profileMeta && typeof profileMeta === 'object') {
    meta = profileMeta;
  }
  return { ...DEFAULT_PROFILE_META, ...(meta || {}) };
}

async function bootstrapSuperAdmin(db: any) {
  const superAdminEmail = "bfonseca@ileve.com.pt";
  console.log("🛠️ [BOOTSTRAP] Verificando existência de SuperAdmin:", superAdminEmail);
  try {
    const existing = await db.get("SELECT * FROM users WHERE email = ?", [superAdminEmail]);
    if (!existing) {
      console.log("🛠️ [BOOTSTRAP] SuperAdmin não encontrado. A criar...");
      const userId = uuidv4();
      const hashedPassword = await bcrypt.hash("admin123", 10);
      await db.run(
        "INSERT INTO users (id, email, password_hash, user_type, role, tier, profile_meta) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [userId, superAdminEmail, hashedPassword, "COMPANY", "SUPERADMIN", "PRO", JSON.stringify({ fullName: "Bruno Fonseca" })]
      );
      console.log("🚀 [BOOTSTRAP] Super Admin criado com sucesso:", superAdminEmail);
    } else {
      console.log("✅ [BOOTSTRAP] Super Admin já existe:", superAdminEmail);
    }
  } catch (err: any) {
    console.error("❌ [BOOTSTRAP] Erro fatal ao criar SuperAdmin:", err.message);
    // Tentar criar a tabela novamente se falhou? No, initializeSchema já fez.
  }
}

interface AuthRequest extends express.Request {
  user?: {
    id: string;
    email: string;
    role: string;
    tier: string;
    userType: string;
  };
}

async function bootstrapTiers(db: any) {
  console.log("🛠️ [BOOTSTRAP] Verificando tiers...");
  try {
    const countRes = await db.get("SELECT COUNT(*) as count FROM tiers");
    if (countRes && countRes.count === 0) {
      console.log("🛠️ [BOOTSTRAP] Tabela de tiers vazia. Populando tiers base...");
      
      const defaultTiers = [
        {
          name: "Gratuito",
          slug: "GRATUITO",
          description: "Plano básico para início rápido",
          timer_limit: 1,
          group_limit: 1,
          participant_limit: 5,
          mission_limit: 1,
          timer_cadence_seconds: 1,
          price: 0,
          account_type: "INDIVIDUAL"
        },
        {
          name: "Standard",
          slug: "STANDARD",
          description: "Performance equilibrada",
          timer_limit: 4,
          group_limit: 3,
          participant_limit: 15,
          mission_limit: 3,
          timer_cadence_seconds: 2,
          price: 9.99,
          account_type: "INDIVIDUAL"
        },
        {
          name: "Pro",
          slug: "PRO",
          description: "Foco radical e sem limites",
          timer_limit: 10,
          group_limit: 5,
          participant_limit: 50,
          mission_limit: 10,
          timer_cadence_seconds: -1,
          price: 19.99,
          account_type: "INDIVIDUAL"
        },
        {
          name: "Business Standard",
          slug: "STANDARD",
          description: "Equipas em crescimento",
          timer_limit: 5,
          group_limit: 5,
          participant_limit: 50,
          mission_limit: 5,
          timer_cadence_seconds: 5,
          price: 49.99,
          account_type: "COMPANY"
        },
        {
          name: "Business Pro",
          slug: "PRO",
          description: "Potência industrial para empresas",
          timer_limit: 10,
          group_limit: 20,
          participant_limit: 200,
          mission_limit: 20,
          timer_cadence_seconds: -1,
          price: 99.99,
          account_type: "COMPANY"
        }
      ];

      for (const tier of defaultTiers) {
        await db.run(`
          INSERT INTO tiers (
            id, name, slug, description, timer_limit, group_limit, 
            participant_limit, mission_limit, timer_cadence_seconds, 
            price, account_type
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uuidv4(), tier.name, tier.slug, tier.description, tier.timer_limit, tier.group_limit,
            tier.participant_limit, tier.mission_limit, tier.timer_cadence_seconds,
            tier.price, tier.account_type
          ]
        );
      }
      console.log("🚀 [BOOTSTRAP] Tiers populadas com sucesso.");
    }
  } catch (err: any) {
    console.error("❌ [BOOTSTRAP] Erro ao popular tiers:", err.message);
  }
}

async function bootstrapTranslations(db: any) {
  console.log("🛠️ [BOOTSTRAP] Sincronizando chaves de tradução...");
  try {
    let newKeysCount = 0;
    for (const [key, langs] of Object.entries(INITIAL_TRANSLATIONS)) {
      for (const [lang, value] of Object.entries(langs as Record<string, string>)) {
        // Verificamos se a combinação chave+língua já existe
        const existing = await db.get("SELECT id FROM translations WHERE key = ? AND lang = ?", [key, lang]);
        
        if (!existing) {
          await db.run(
            "INSERT INTO translations (id, key, lang, value) VALUES (?, ?, ?, ?)",
            [uuidv4(), key, lang, value]
          );
          newKeysCount++;
        }
      }
    }
    if (newKeysCount > 0) {
      console.log(`🚀 [BOOTSTRAP] ${newKeysCount} novas traduções inseridas na base de dados.`);
    } else {
      console.log("✅ [BOOTSTRAP] Todas as traduções já estão sincronizadas.");
    }
  } catch (err: any) {
    console.error("❌ [BOOTSTRAP] Erro ao sincronizar traduções:", err.message);
  }
}

import multer from "multer";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "./uploads";
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir);
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  }
});
const upload = multer({ storage });

function slugify(text: string) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}

async function startServer() {
  console.log("🚀 [BOOT] startServer() executing...");
  const app = express();
  
  // Early logging of all requests to debug
  app.use((req, res, next) => {
    if (req.path.includes('/api/translations')) {
      console.log(`📡 [REQ] ${req.method} ${req.url} - Headers: ${JSON.stringify(req.headers)}`);
    }
    next();
  });

  // Translations - Public and vital for startup - DEFINED FIRST
  app.get("/api/translations", async (req, res) => {
    try {
      const formatted: Record<string, any> = JSON.parse(JSON.stringify(INITIAL_TRANSLATIONS));
      
      if (!db) {
        return res.json(formatted);
      }
      
      const translations = await db.all("SELECT * FROM translations ORDER BY key ASC");
      
      // Merge DB translations over the initial ones
      translations.forEach((t: any) => {
        if (!formatted[t.key]) formatted[t.key] = {};
        formatted[t.key][t.lang] = t.value;
      });
      
      res.json(formatted);
    } catch (error: any) {
      console.error("Error getting translations:", error);
      res.json(INITIAL_TRANSLATIONS);
    }
  });

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  let db: any = null;
  let dbError: string | null = null;

  // Initialize DB asynchronously with improved error tracking
  const initDb = async () => {
    try {
      console.log("🚀 [SYSTEM] Initializing database...");
      db = await getDb();
      if (db) {
        await bootstrapSuperAdmin(db);
        await bootstrapTiers(db);
        await bootstrapTranslations(db);
        console.log("✅ [SYSTEM] Database ready and SuperAdmin checked.");
      } else {
        throw new Error("Database proxy returned null");
      }
    } catch (err: any) {
      dbError = err.message || "Unknown database error";
      console.error("❌ [SYSTEM] Failed to initialize database:", dbError);
    }
  };

  initDb().then(() => {
    // Background Job: Persist System Metrics every 1 minute for heartbeat tracking
    // We only start this AFTER successful init to avoid DNS resolution issues at startup
    setInterval(async () => {
      if (!db) return;
      try {
        const memoryUsage = process.memoryUsage();
        const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
        const start = Date.now();
        await db.get("SELECT 1");
        const dbLatency = Date.now() - start;
        await db.run(
          "INSERT INTO system_metrics_history (id, metric_key, metric_value) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)",
          [
            uuidv4(), "db_latency", dbLatency, 
            uuidv4(), "heap_used", heapUsedMB,
            uuidv4(), "heartbeat", 1 // 1 = healthy
          ]
        );
        // Maintenance: Remove data older than 60 days
        const sixtyDaysAgo = getDbType() === 'postgres' ? "NOW() - INTERVAL '60 days'" : "datetime('now', '-60 days')";
        await db.run(`DELETE FROM system_metrics_history WHERE created_at < ${sixtyDaysAgo}`);
      } catch (error: any) {
        // Silently handle transient connection errors in background job to avoid log spamming
        if (error.message && (error.message.includes('EAI_AGAIN') || error.message.includes('ECONNREFUSED'))) {
          // Skip logging if it's just a transient connection issue
          return;
        }
        console.error("❌ [JOB] Erro ao persistir métricas de background:", error);
      }
    }, 1 * 60 * 1000);
  });

  const checkDb = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!db) {
      console.warn(`[API] 503 Blocking request to ${req.path} - DB not ready`);
      return res.status(503).json({ 
        error: "Base de dados indisponível", 
        message: dbError || "A ligar à base de dados...",
        isConnecting: !dbError
      });
    }
    next();
  };

  app.use(express.json());
  app.use('/uploads', express.static('uploads'));

  // API Status - Always accessible
  app.get("/api/system/status", (req, res) => {
    res.json({ 
      status: db ? "online" : "connecting", 
      dbType: getDbType(),
      dbError: dbError,
      env: process.env.NODE_ENV || 'development'
    });
  });

  // --- Tier Validation Middleware ---
  const validateTierLimits = async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    const { user } = req;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    // Admins bypass limits
    if (user.role === UserRole.SUPERADMIN || user.role === UserRole.ADMIN) {
      return next();
    }

    try {
      const tier = await db.get("SELECT * FROM tiers WHERE slug = ?", [user.tier]);
      if (!tier) return next();

      const limits = {
        maxGroups: tier.group_limit || 0,
        maxMissions: tier.mission_limit || 0,
        maxParticipants: tier.participant_limit || 0,
        maxParticipantsPerGroup: tier.participant_limit || 0, // Fallback
        canDelete: !!tier.can_delete_timers,
        unlimitedEdits: tier.timer_cadence_seconds === -1,
        editsPerMonth: tier.timer_cadence_seconds || 1,
        hasMissions: !!tier.has_missions,
        hasGroups: !!tier.has_groups
      };

      // Check access to features first
      const url = req.originalUrl || req.url;
      if (url.includes('/api/missions') && !limits.hasMissions && req.method !== 'GET') {
         return res.status(403).json({ error: "O seu plano não permite missões" });
      }
      if (url.includes('/api/groups') && !limits.hasGroups && req.method !== 'GET') {
         return res.status(403).json({ error: "O seu plano não permite grupos" });
      }
      if (url.includes('/api/participants') && !limits.hasMissions && !limits.hasGroups && req.method !== 'GET') {
         return res.status(403).json({ error: "O seu plano não permite gerir participantes" });
      }

      // Check limits based on request type
      if (req.method === 'POST') {
         const url = req.originalUrl || req.url;
         
         // Groups limit
         if (url.includes('/api/groups') || url.includes('/groups')) {
            if (!url.includes('/join')) {
              const groupCount = await db.get("SELECT COUNT(*) as count FROM timer_groups WHERE owner_id = ?", [user.id]);
              if (groupCount && groupCount.count >= limits.maxGroups) {
                return res.status(403).json({ error: "Limite de grupos atingido para o seu plano" });
              }
            }
         }

         // Missions limit
         if (url.includes('/api/missions') || url.includes('/missions')) {
            if (!url.includes('/join')) {
              const missionCount = await db.get("SELECT COUNT(*) as count FROM missions WHERE owner_id = ? AND status != 'DELETED'", [user.id]);
              if (missionCount && missionCount.count >= limits.maxMissions) {
                return res.status(403).json({ error: "Limite de missões atingido para o seu plano" });
              }
            }
         }

         // Participants limit (Global)
         if (url.includes('/api/participants') || url.includes('/participants')) {
            const participantCount = await db.get(`
              SELECT COUNT(*) as count FROM participants 
              WHERE owner_id = ? 
              OR group_id IN (SELECT id FROM timer_groups WHERE owner_id = ?)
            `, [user.id, user.id]);
            if (participantCount && participantCount.count >= limits.maxParticipants) {
              return res.status(403).json({ error: "Limite de participantes atingido para o seu plano" });
            }
         }

         // Join Participant (Per Group Limit)
         if (url.includes('/join')) {
            const { groupId, missionId } = req.body;
            let targetGroupId = groupId;
            
            if (!targetGroupId && missionId) {
               const existingGroup = await db.get("SELECT id, owner_id FROM timer_groups WHERE mission_id = ? ORDER BY created_at DESC LIMIT 1", [missionId]);
               if (existingGroup) {
                  targetGroupId = existingGroup.id;
               }
            }

            if (targetGroupId) {
               const group = await db.get("SELECT owner_id FROM timer_groups WHERE id = ?", [targetGroupId]);
               if (group) {
                  const owner = await db.get(`
                    SELECT u.tier, u.user_type, u.role, t.participant_limit
                    FROM users u 
                    LEFT JOIN tiers t ON u.tier = t.slug
                    WHERE u.id = ?
                  `, [group.owner_id]);
                  if (owner && owner.role !== 'ADMIN' && owner.role !== 'SUPERADMIN') {
                     const maxPerGroup = owner.participant_limit || 10;
                     const count = await db.get("SELECT COUNT(*) as count FROM participants WHERE group_id = ?", [targetGroupId]);
                     if (count && count.count >= maxPerGroup) {
                        return res.status(403).json({ error: "Limite de participantes deste grupo atingido." });
                     }
                  }
               }
            }
         }
      }

      if (req.method === 'DELETE') {
         if (!limits.canDelete) {
            return res.status(403).json({ error: "O seu plano não permite eliminar registos. Por favor, faça upgrade." });
         }
      }

      // Edits per month check
      if ((req.method === 'PUT' || req.method === 'PATCH') && !limits.unlimitedEdits) {
         // Simple check: how many updates in the last 30 days
         const thirtyDaysAgo = getDbType() === 'postgres' ? "NOW() - INTERVAL '30 days'" : "datetime('now', '-30 days')";
         const editCount = await db.get(`SELECT COUNT(*) as count FROM audit_logs WHERE user_id = ? AND action LIKE 'UPDATE_%' AND created_at > ${thirtyDaysAgo}`, [user.id]);
         
         if (editCount && editCount.count >= limits.editsPerMonth && limits.editsPerMonth !== -1) {
            return res.status(403).json({ error: `Limite de edições mensais atingido (${limits.editsPerMonth}).` });
         }
      }

      next();
    } catch (e) {
      next();
    }
  };
  
  const checkModificationsRestriction = async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    const { user } = req;
    if (!user) return next();

    // Admins bypass
    if (user.role === 'SUPERADMIN' || user.role === 'ADMIN') {
      return next();
    }

    try {
      const tier = await db.get("SELECT restrict_modifications FROM tiers WHERE slug = ?", [user.tier]);
      
      if (tier && tier.restrict_modifications) {
         if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
            // Bloquear se não for uma rota permitida (ex: profile update é permitido?)
            // Por agora bloqueamos tudo no apiRouter excepto rotas específicas de leitura ou autenticação
            const bypassPaths = ['/auth/profile', '/system/status'];
            if (bypassPaths.some(p => req.path.includes(p))) {
              return next();
            }

            return res.status(403).json({ 
              error: "Funcionalidade Restrita", 
              message: "O seu plano bloqueia alterações na estrutura de timers, grupos ou missões por motivos de segurança/compliance."
            });
         }
      }
      next();
    } catch (e) {
      next();
    }
  };

  // --- Auth Middleware ---
  const authenticateToken = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // Admin Middleware
  const isAnyAdmin = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    const role = req.user?.role;
    if (role === UserRole.SUPERADMIN || role === UserRole.ADMIN || role === UserRole.EDITOR) return next();
    return res.status(403).json({ error: "Acesso negado. Apenas Administradores ou Editores." });
  };

  const checkSuperAdmin = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    if (req.user?.role === UserRole.SUPERADMIN) return next();
    return res.status(403).json({ error: "Acesso negado. Requer SuperAdmin." });
  };

  // --- API Monitoring ---
  let totalRequests = 0;
  let eventLoopLag = 0;
  const metricsHistory: any[] = [];
  
  // Measure Event Loop Lag
  setInterval(() => {
    const start = Date.now();
    setImmediate(() => {
      eventLoopLag = Date.now() - start;
    });
  }, 2000);

  // Request Counter Middleware
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') && !req.path.startsWith('/api/admin/system-metrics')) {
      totalRequests++;
    }
    next();
  });

  // --- API Routes ---
  const apiRouter = express.Router();
  
  apiRouter.use((req, res, next) => {
    console.log(`📡 [API] ${req.method} ${req.path}`);
    next();
  });

  apiRouter.use(checkDb);
  
  // Apply modification restriction to all mutating routes except bypasses
  apiRouter.use(checkModificationsRestriction);

  // High Performance Analytics (In-memory cache for charts)
  setInterval(() => {
    if (metricsHistory.length > 500) metricsHistory.shift();
    metricsHistory.push({
      timestamp: Date.now(),
      requests: totalRequests,
      lag: eventLoopLag,
      mem: process.memoryUsage().heapUsed / 1024 / 1024
    });
  }, 10000);

  // Admin: Get Users
  apiRouter.get("/admin/users", authenticateToken, isAnyAdmin, async (req, res) => {
    try {
      const users = await db.all("SELECT id, email, user_type, tier, role, profile_meta, created_at FROM users ORDER BY created_at DESC");
      const formattedUsers = users.map((u: any) => ({
        ...u,
        fullName: mergeProfile(u.profile_meta).fullName
      }));
      res.json(formattedUsers);
    } catch (error) {
      res.status(500).json({ error: "Erro ao listar utilizadores" });
    }
  });

  // Admin: Update User
  apiRouter.patch("/admin/users/:id", authenticateToken, isAnyAdmin, async (req, res) => {
    const { id } = req.params;
    const { role, tier } = req.body;
    try {
      await db.run("UPDATE users SET role = ?, tier = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [role, tier, id]);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar utilizador" });
    }
  });

  // Admin: Delete User
  apiRouter.delete("/admin/users/:id", authenticateToken, isAnyAdmin, async (req: any, res) => {
    const { id } = req.params;
    const adminUser = req.user;

    if (adminUser?.id === id) {
      return res.status(400).json({ error: "Não pode eliminar a sua própria conta através do painel admin." });
    }

    try {
      // Log the action before deleting
      await db.run(
        "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
        [uuidv4(), adminUser?.id, "DELETE_USER", "USER", id, JSON.stringify({ deleted_at: new Date().toISOString() })]
      );

      await db.run("DELETE FROM users WHERE id = ?", [id]);
      console.log(`🗑️ [ADMIN] Utilizador eliminado: ${id} por ${adminUser?.email}`);
      res.json({ success: true });
    } catch (error: any) {
      console.error("❌ [ADMIN] Erro ao eliminar utilizador:", error.message);
      res.status(500).json({ error: "Erro ao eliminar utilizador da base de dados." });
    }
  });

  // Admin: Stats
  apiRouter.get("/admin/stats", authenticateToken, isAnyAdmin, async (req, res) => {
    try {
      const { since } = req.query;
      const sinceDate = since ? new Date(since as string).toISOString() : null;

      const userCount = await db.get("SELECT COUNT(*) as count FROM users");
      const groupCount = await db.get("SELECT COUNT(*) as count FROM timer_groups");
      const timerCount = await db.get("SELECT COUNT(*) as count FROM timers");
      const missionCount = await db.get("SELECT COUNT(*) as count FROM missions WHERE status != 'DELETED'");

      let newItems: any = { users: [], groups: [], timers: [], missions: [] };

      if (sinceDate) {
        newItems.users = await db.all("SELECT email as name FROM users WHERE created_at > ? LIMIT 5", [sinceDate]);
        newItems.groups = await db.all("SELECT name FROM timer_groups WHERE created_at > ? LIMIT 5", [sinceDate]);
        newItems.timers = await db.all("SELECT name FROM timers WHERE created_at > ? LIMIT 5", [sinceDate]);
        newItems.missions = await db.all("SELECT name FROM missions WHERE created_at > ? AND status != 'DELETED' LIMIT 5", [sinceDate]);
      }

      res.json({
        users: userCount?.count || 0,
        groups: groupCount?.count || 0,
        timers: timerCount?.count || 0,
        missions: missionCount?.count || 0,
        new: {
          users: newItems.users.length,
          usersItems: newItems.users.map((i: any) => i.name),
          groups: newItems.groups.length,
          groupsItems: newItems.groups.map((i: any) => i.name),
          timers: newItems.timers.length,
          timersItems: newItems.timers.map((i: any) => i.name),
          missions: newItems.missions.length,
          missionsItems: newItems.missions.map((i: any) => i.name)
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter estatísticas" });
    }
  });

  // Admin: Logs
  apiRouter.get("/admin/logs", authenticateToken, isAnyAdmin, async (req, res) => {
    res.json(getLogs());
  });

  // Admin: System Metrics
  apiRouter.get("/admin/system-metrics", authenticateToken, isAnyAdmin, async (req, res) => {
    console.log("📊 [SERVER] Requesting system metrics...");
    try {
      if (!db) {
        throw new Error("Base de dados não inicializada");
      }
      // DB Latency check
      const dbStart = Date.now();
      await db.get("SELECT 1");
      const dbLatency = Date.now() - dbStart;

      // Usage Metrics
      const hourAgo = getDbType() === 'postgres' ? "NOW() - INTERVAL '1 hour'" : "datetime('now', '-1 hour')";
      const filterActive = getDbType() === 'postgres' 
        ? `COUNT(*) FILTER (WHERE updated_at > ${hourAgo})`
        : `SUM(CASE WHEN updated_at > ${hourAgo} THEN 1 ELSE 0 END)`;

      const individuals = await db.get(`
        SELECT 
          COUNT(*) as registered,
          ${filterActive} as active_sessions,
          (SELECT COUNT(*) FROM timers t JOIN users u ON t.user_id = u.id WHERE u.user_type = 'INDIVIDUAL' AND t.status = 'RUNNING') as active_timers
        FROM users WHERE user_type = 'INDIVIDUAL'
      `);

      const companies = await db.get(`
        SELECT 
          COUNT(*) as registered,
          ${filterActive} as active_sessions,
          (SELECT COUNT(*) FROM timers t JOIN users u ON t.user_id = u.id WHERE (u.user_type = 'PRO' OR u.user_type = 'BUSINESS') AND t.status = 'RUNNING' AND t.id NOT IN (SELECT timer_id FROM participants WHERE timer_id IS NOT NULL)) as active_solo_timers,
          (SELECT COUNT(*) FROM timer_groups WHERE mission_id IS NULL) as active_solo_groups,
          (SELECT COUNT(*) FROM participants p JOIN timer_groups g ON p.group_id = g.id WHERE g.mission_id IS NULL) as active_solo_participants
        FROM users WHERE user_type IN ('PRO', 'BUSINESS', 'EMPRESA')
      `);

      const filterActiveMissions = getDbType() === 'postgres'
        ? "COUNT(*) FILTER (WHERE status = 'ACTIVE')"
        : "SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END)";

      const missions = await db.get(`
        SELECT 
          COUNT(*) as created,
          ${filterActiveMissions} as active,
          (SELECT COUNT(*) FROM timer_groups WHERE mission_id IS NOT NULL) as groups_in_missions,
          (SELECT COUNT(*) FROM participants WHERE mission_id IS NOT NULL) as participants_in_missions
        FROM missions WHERE status != 'DELETED'
      `);

      const accumulated = await db.get(`SELECT COALESCE(SUM(CAST("current_seconds" AS NUMERIC)), 0) as total_time FROM timers`);
      const totalSeconds = accumulated?.total_time || 0;

      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      
      const formatUptime = (seconds: number) => {
        const a = Math.floor(seconds / 31536000);
        const m = Math.floor((seconds % 31536000) / 2592000);
        const s = Math.floor((seconds % 2592000) / 604800);
        const d = Math.floor((seconds % 604800) / 86400);
        
        const hVal = Math.floor((seconds % 86400) / 3600);
        const mVal = Math.floor((seconds % 3600) / 60);
        const sVal = Math.floor(seconds % 60);

        const pad = (n: number) => n.toString().padStart(2, '0');
        
        let result = '';
        if (a > 0) result += `a${a} `;
        if (m > 0) result += `m${m} `;
        if (s > 0) result += `s${s} `;
        if (d > 0) result += `d${d} `;
        
        result += `${pad(hVal)}:${pad(mVal)}:${pad(sVal)}`;
        return result.trim();
      };

      const uptimeSec = Math.round(process.uptime());

      // Metrics snapshot and persistence (60 days retention)
      const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
      const dbLatencyMs = dbLatency;
      
      try {
        // Save relevant metrics for history (excluding CPU/RAM as requested for persistence optimization)
        await db.run(
          "INSERT INTO system_metrics_history (id, metric_key, metric_value) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)",
          [
            uuidv4(), "db_latency", dbLatencyMs, 
            uuidv4(), "heap_used", heapUsedMB,
            uuidv4(), "heartbeat", 1 // 1 = healthy
          ]
        );
        // Maintenance: Remove data older than 60 days
        const sixtyDaysAgoStatus = getDbType() === 'postgres' ? "NOW() - INTERVAL '60 days'" : "datetime('now', '-60 days')";
        await db.run(`DELETE FROM system_metrics_history WHERE created_at < ${sixtyDaysAgoStatus}`);
      } catch (e) {
        console.error("Erro ao persistir histórico de métricas:", e);
      }

      // Disk usage (fallback for non-linux/older node)
      let diskInfo = { used: "0GB", total: "0GB" };
      try {
        if (typeof fs.statfsSync === 'function') {
          const stats = fs.statfsSync('/');
          const totalBytes = stats.blocks * stats.bsize;
          const freeBytes = stats.bfree * stats.bsize;
          const usedBytes = totalBytes - freeBytes;
          diskInfo = {
            used: Math.round(usedBytes / 1024 / 1024 / 1024) + "GB",
            total: Math.round(totalBytes / 1024 / 1024 / 1024) + "GB"
          };
        }
      } catch (e) {
        // ignore
      }

      const metrics = {
        statusLine: {
          nodeVersion: process.version,
          os: `${os.type()} ${os.release()}`,
          disk: diskInfo,
          ram: {
            used: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024 * 10) / 10 + "GB",
            total: Math.round(os.totalmem() / 1024 / 1024 / 1024 * 10) / 10 + "GB"
          }
        },
        memory: {
          rss: Math.round(memoryUsage.rss / 1024 / 1024) + "MB",
          heapUsed: heapUsedMB + "MB",
          heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024) + "MB",
          heapLimit: Math.round(v8.getHeapStatistics().heap_size_limit / 1024 / 1024) + "MB",
        },
        usage: {
          individuals: {
            registered: individuals?.registered || 0,
            activeSessions: individuals?.active_sessions || 0,
            activeTimers: individuals?.active_timers || 0
          },
          companies: {
            registered: companies?.registered || 0,
            activeSessions: companies?.active_sessions || 0,
            activeSoloTimers: companies?.active_solo_timers || 0,
            activeSoloGroups: companies?.active_solo_groups || 0,
            activeSoloParticipants: companies?.active_solo_participants || 0
          },
          missions: {
            created: missions?.created || 0,
            active: missions?.active || 0,
            groups: missions?.groups_in_missions || 0,
            participants: missions?.participants_in_missions || 0
          },
          accumulated: {
            totalTime: Math.round(totalSeconds / 3600) + "h"
          }
        },
        uptime: formatUptime(uptimeSec),
        nodeVersion: process.version,
        platform: process.platform,
        dbStatus: getDbType(),
        totalUsers: (individuals?.registered || 0) + (companies?.registered || 0),
        pid: process.pid,
        cwd: process.cwd(),
        execPath: process.execPath,
        cpuPercent: (cpuUsage.user / 1000000).toFixed(1) + "%",
        dbLatency: dbLatency + "ms",
        eventLoopLag: (typeof eventLoopLag !== 'undefined' ? eventLoopLag : 0) + "ms",
        totalRequests: (typeof totalRequests !== 'undefined' ? totalRequests : 0)
      };
      
      console.log("✅ [SERVER] System metrics prepared successfully");
      res.json(metrics);
    } catch (error: any) {
      console.error("❌ [SERVER] Falha ao obter métricas do sistema:", error.message);
      res.status(500).json({ error: "Erro interno ao obter métricas: " + error.message });
    }
  });

  apiRouter.get("/admin/system-metrics/history", async (req, res) => {
    try {
      const threeWeeksAgo = getDbType() === 'postgres' ? "NOW() - INTERVAL '3 weeks'" : "datetime('now', '-21 days')";
      const history = await db.all(`
        SELECT metric_key as key, metric_value as value, created_at as time
        FROM system_metrics_history 
        WHERE created_at >= ${threeWeeksAgo}
        ORDER BY created_at ASC
      `);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter histórico" });
    }
  });

  // --- Google OAuth ---
  const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim();
  const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET?.trim();

  apiRouter.get("/auth/google/url", (req, res) => {
    console.log("🔒 [OAUTH] Generating Google Auth URL...");
    if (!GOOGLE_CLIENT_ID) {
      console.error("❌ [OAUTH] GOOGLE_CLIENT_ID is missing in environment variables");
      return res.status(500).json({ error: "Google OAuth não configurado no servidor (GOOGLE_CLIENT_ID em falta)" });
    }

    const host = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const redirect_uri = `${host}/auth/google/callback`;
    
    console.log("🔗 [OAUTH] Client ID being used:", GOOGLE_CLIENT_ID.substring(0, 10) + "...");
    console.log("🔗 [OAUTH] Redirect URI planned:", redirect_uri);

    const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
    const options = {
      redirect_uri,
      client_id: GOOGLE_CLIENT_ID,
      access_type: "offline",
      response_type: "code",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/userinfo.email",
      ].join(" "),
    };

    const qs = new URLSearchParams(options);
    const finalUrl = `${rootUrl}?${qs.toString()}`;
    res.json({ url: finalUrl });
  });

  // Dedicated route for the callback (outside apiRouter for popup cleanup)
  app.get("/auth/google/callback", async (req, res) => {
    const { code, error } = req.query;
    console.log("📬 [OAUTH] Google Callback received. Code present:", !!code);

    if (error) {
      console.error("❌ [OAUTH] Google returned an error:", error);
      return res.status(500).send(`Erro da Google: ${error}`);
    }

    if (!code) return res.send("Código de autorização em falta.");

    try {
      const host = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const redirect_uri = `${host}/auth/google/callback`;

      console.log("🔄 [OAUTH] Exchanging code for tokens. Using redirect_uri:", redirect_uri);

      // 1. Exchange code for tokens
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: code as string,
          client_id: GOOGLE_CLIENT_ID!,
          client_secret: GOOGLE_CLIENT_SECRET!,
          redirect_uri,
          grant_type: "authorization_code",
        }),
      });

      const tokens = await tokenResponse.json();
      if (tokens.error) {
        console.error("❌ [OAUTH] Token exchange error:", tokens.error, tokens.error_description);
        return res.status(401).send(`Erro na troca de tokens: ${tokens.error_description || tokens.error}`);
      }

      console.log("✅ [OAUTH] Tokens received. Fetching user info...");

      // 2. Get user info
      const userResponse = await fetch(`https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${tokens.access_token}`);
      const googleUser = await userResponse.json();

      if (!db) throw new Error("Base de dados não disponível.");

      // 3. Find or Create User
      console.log("👤 [OAUTH] Google User identified:", googleUser.email);
      let user = await db.get(`
        SELECT u.*, t.timer_limit, t.group_limit, t.participant_limit, t.mission_limit, 
               t.timer_cadence_seconds, t.can_delete_timers, t.can_delete_groups, 
               t.restrict_modifications, t.has_groups, t.has_missions
        FROM users u
        LEFT JOIN tiers t ON u.tier = t.slug
        WHERE u.google_id = ? OR u.email = ?
      `, [googleUser.id, googleUser.email]);
      
      if (!user) {
        console.log("🆕 [OAUTH] Creating new user for:", googleUser.email);
        const userId = uuidv4();
        const profileMeta = { ...DEFAULT_PROFILE_META, fullName: googleUser.name, avatarUrl: googleUser.picture };
        await db.run(
          "INSERT INTO users (id, email, google_id, profile_meta) VALUES (?, ?, ?, ?)",
          [userId, googleUser.email, googleUser.id, JSON.stringify(profileMeta)]
        );
        user = await db.get(`
          SELECT u.*, t.timer_limit, t.group_limit, t.participant_limit, t.mission_limit, 
                 t.timer_cadence_seconds, t.can_delete_timers, t.can_delete_groups, 
                 t.restrict_modifications, t.has_groups, t.has_missions
          FROM users u
          LEFT JOIN tiers t ON u.tier = t.slug
          WHERE u.id = ?
        `, [userId]);
      } else if (!user.google_id) {
        console.log("🔗 [OAUTH] Linking Google ID to existing account:", googleUser.email);
        await db.run("UPDATE users SET google_id = ? WHERE id = ?", [googleUser.id, user.id]);
      }

      const profile = mergeProfile(user.profile_meta);
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, tier: user.tier, userType: user.user_type },
        JWT_SECRET,
        { expiresIn: "24h" }
      );

      const authData = {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: profile.fullName,
          profile_meta: profile,
          role: user.role,
          tier: user.tier,
          userType: user.user_type,
          tier_info: {
            timer_limit: user.timer_limit,
            group_limit: user.group_limit,
            participant_limit: user.participant_limit,
            mission_limit: user.mission_limit,
            timer_cadence_seconds: user.timer_cadence_seconds,
            can_delete_timers: !!user.can_delete_timers,
            can_delete_groups: !!user.can_delete_groups,
            restrict_modifications: !!user.restrict_modifications,
            has_groups: !!user.has_groups,
            has_missions: !!user.has_missions
          }
        }
      };

      console.log("🚀 [OAUTH] Success. Sending message to opener.");

      // 4. Send success message to parent window and close
      res.send(`
        <html>
          <body>
            <script>
              (function() {
                const data = ${JSON.stringify(authData)};
                if (window.opener) {
                  window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', data: data }, '*');
                  setTimeout(() => window.close(), 100);
                } else {
                  console.error('Window opener not found');
                  // Fallback: storage
                  localStorage.setItem('focustime_auth_direct', JSON.stringify(data));
                  window.location.href = '/dashboard';
                }
              })();
            </script>
            <div style="font-family: sans-serif; text-align: center; padding-top: 50px;">
              <h2>Autenticação Google bem-sucedida!</h2>
              <p>Esta janela será fechada automaticamente...</p>
            </div>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error("🚨 [OAUTH] Fatal error in callback:", error.message);
      res.status(500).send(`Erro crítico na autenticação: ${error.message}`);
    }
  });

  // --- Translation Management ---
  const stripTags = (str: string) => str.replace(/<[^>]*>?/gm, '');

  apiRouter.post("/translations/update", authenticateToken, isAnyAdmin, async (req, res) => {
    let { key, lang, newValue } = req.body;
    
    if (!key || !lang || newValue === undefined) {
      return res.status(400).json({ error: "Parâmetros em falta (key, lang, newValue)" });
    }

    // Sanitize input: Strip HTML tags but keep line breaks
    newValue = stripTags(newValue);

    try {
      // Use UPSERT pattern for PostgreSQL or separate update for SQLite
      if (getDbType() === 'postgres') {
        await db.run(
          `INSERT INTO translations (id, key, lang, value, updated_at) 
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT (key, lang) 
           DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
          [uuidv4(), key, lang, newValue]
        );
      } else {
        // SQLite fallback
        const existing = await db.get("SELECT 1 FROM translations WHERE key = ? AND lang = ?", [key, lang]);
        if (existing) {
          await db.run(
            "UPDATE translations SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ? AND lang = ?",
            [newValue, key, lang]
          );
        } else {
          await db.run(
            "INSERT INTO translations (id, key, lang, value) VALUES (?, ?, ?, ?)",
            [uuidv4(), key, lang, newValue]
          );
        }
      }

      console.log(`✅ [TRANSLATION] Key updated: ${key} (${lang}) -> ${newValue}`);
      
      // Emit changes via Socket.IO if needed for real-time reactivity
      io.emit('translation_updated', { key, lang, newValue });
      
      res.json({ success: true });
    } catch (error: any) {
      console.error("❌ [TRANSLATION] Erro ao atualizar:", error.message);
      res.status(500).json({ error: "Erro ao atualizar tradução" });
    }
  });

  apiRouter.put("/translations/:key", authenticateToken, isAnyAdmin, async (req, res) => {
    const { key } = req.params;
    const { pt, en, fr, es, de } = req.body;

    try {
      const langs = { pt, en, fr, es, de };
      for (const [lang, value] of Object.entries(langs)) {
        // Skip undefined AND empty strings to avoid wiping data with UI defaults
        if (value !== undefined && value !== "") {
          if (getDbType() === 'postgres') {
            await db.run(
              `INSERT INTO translations (id, key, lang, value, updated_at) 
               VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
               ON CONFLICT (key, lang) 
               DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
              [uuidv4(), key, lang, value]
            );
          } else {
            const existing = await db.get("SELECT 1 FROM translations WHERE key = ? AND lang = ?", [key, lang]);
            if (existing) {
              await db.run("UPDATE translations SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ? AND lang = ?", [value, key, lang]);
            } else {
              await db.run("INSERT INTO translations (id, key, lang, value) VALUES (?, ?, ?, ?)", [uuidv4(), key, lang, value]);
            }
          }
        }
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating translation key:", error);
      res.status(500).json({ error: "Erro ao atualizar tradução" });
    }
  });

  apiRouter.post("/translations", authenticateToken, isAnyAdmin, async (req, res) => {
    const { key, pt, en, fr, es, de } = req.body;
    try {
      const langs = { pt, en, fr, es, de };
      for (const [lang, value] of Object.entries(langs)) {
        if (value !== undefined && value !== "") {
          // Usar ON CONFLICT para PostgreSQL
          await db.run(
            `INSERT INTO translations (id, key, lang, value) 
             VALUES (?, ?, ?, ?) 
             ON CONFLICT (key, lang) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
            [uuidv4(), key, lang, value]
          );
        }
      }
      // Notificar via socket
      io.emit('translation_updated', { key, allLangs: true });
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error creating/updating translation:", error);
      res.status(500).json({ error: "Erro ao processar tradução na base de dados." });
    }
  });

  apiRouter.put("/translations/:key", authenticateToken, isAnyAdmin, async (req, res) => {
    const { key } = req.params;
    const { pt, en, fr, es, de } = req.body;
    try {
      const langs = { pt, en, fr, es, de };
      for (const [lang, value] of Object.entries(langs)) {
        if (value !== undefined) {
           await db.run(
            `INSERT INTO translations (id, key, lang, value) 
             VALUES (?, ?, ?, ?) 
             ON CONFLICT (key, lang) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
            [uuidv4(), key, lang, value]
          );
          // Opcional: Notificar individualmente
          io.emit('translation_updated', { key, lang, newValue: value });
        }
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating translation:", error);
      res.status(500).json({ error: "Erro ao atualizar tradução." });
    }
  });

  apiRouter.post("/admin/translations/sync", authenticateToken, checkSuperAdmin, async (req, res) => {
    console.log("🔄 [ADMIN] Sincronização forçada de traduções iniciada por:", (req as AuthRequest).user?.email);
    try {
      let updatedCount = 0;
      for (const [key, langs] of Object.entries(INITIAL_TRANSLATIONS)) {
        for (const [lang, value] of Object.entries(langs as Record<string, string>)) {
           await db.run(
            `INSERT INTO translations (id, key, lang, value) 
             VALUES (?, ?, ?, ?) 
             ON CONFLICT (key, lang) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
            [uuidv4(), key, lang, value]
          );
          updatedCount++;
        }
      }
      io.emit('translation_updated', { all: true });
      res.json({ success: true, updatedCount });
    } catch (error: any) {
      console.error("Error syncing translations:", error);
      res.status(500).json({ error: "Erro ao sincronizar traduções." });
    }
  });

  apiRouter.delete("/translations/:key", authenticateToken, isAnyAdmin, async (req, res) => {
    const { key } = req.params;
    try {
      await db.run("DELETE FROM translations WHERE key = ?", [key]);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: "Erro ao eliminar tradução" });
    }
  });
  apiRouter.post("/auth/register", async (req, res) => {
    const { email, password, fullName, userType } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const userId = uuidv4();
      const profileMeta = { ...DEFAULT_PROFILE_META, fullName };
      await db.run(
        "INSERT INTO users (id, email, password_hash, user_type, profile_meta) VALUES (?, ?, ?, ?, ?)",
        [userId, email, hashedPassword, userType, JSON.stringify(profileMeta)]
      );
      res.status(201).json({ message: "Utilizador registado com sucesso" });
    } catch (error: any) {
      if (error.message.includes("UNIQUE") || error.code === "23505") {
        return res.status(400).json({ error: "Email já existe" });
      }
      res.status(500).json({ error: "Erro ao registar utilizador" });
    }
  });

  // Auth: Login
  apiRouter.post("/auth/login", async (req, res) => {
    const { email, password } = req.body;
    try {
      const user = await db.get(`
        SELECT u.*, t.timer_limit, t.group_limit, t.participant_limit, t.mission_limit, 
               t.timer_cadence_seconds, t.can_delete_timers, t.can_delete_groups, 
               t.restrict_modifications, t.has_groups, t.has_missions
        FROM users u
        LEFT JOIN tiers t ON u.tier = t.slug
        WHERE u.email = ?
      `, [email]);

      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return res.status(401).json({ error: "Credenciais inválidas" });
      }
      const profile = mergeProfile(user.profile_meta);
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, tier: user.tier, userType: user.user_type },
        JWT_SECRET,
        { expiresIn: "24h" }
      );
      res.json({ 
        token, 
        user: { 
          id: user.id, 
          email: user.email, 
          fullName: profile.fullName, 
          profile_meta: profile,
          role: user.role, 
          tier: user.tier, 
          userType: user.user_type,
          tier_info: {
            timer_limit: user.timer_limit,
            group_limit: user.group_limit,
            participant_limit: user.participant_limit,
            mission_limit: user.mission_limit,
            timer_cadence_seconds: user.timer_cadence_seconds,
            can_delete_timers: !!user.can_delete_timers,
            can_delete_groups: !!user.can_delete_groups,
            restrict_modifications: !!user.restrict_modifications,
            has_groups: !!user.has_groups,
            has_missions: !!user.has_missions
          }
        } 
      });
    } catch (error: any) {
      console.error("Login error:", error.message);
      res.status(500).json({ error: "Erro ao fazer login" });
    }
  });

  // Administration endpoints for Tiers
  apiRouter.get("/tiers", async (req, res) => {
    try {
      console.log("🔍 [TIERS] Fetching active tiers...");
      if (!db) throw new Error("Database not initialized");
      
      const tiers = await db.all("SELECT * FROM tiers WHERE is_active = TRUE OR is_active IS NULL ORDER BY price ASC");
      
      if (tiers.length === 0) {
        console.log("⚠️ [TIERS] No tiers found. Bootstrapping defaults...");
        // Auto-bootstrap common tiers if empty
        const defaultTiers = [
          { name: 'Gratuito', slug: 'FREE', desc: 'Essencial para foco individual.', price: 0, type: 'INDIVIDUAL', limit: 3, mins: false, groups: false },
          { name: 'Profissional', slug: 'PRO', desc: 'Para quem leva a produtividade a sério.', price: 9.99, type: 'INDIVIDUAL', limit: 20, mins: true, groups: true },
          { name: 'Equipa', slug: 'TEAM', desc: 'Sincronização total para pequenas equipas.', price: 29.99, type: 'COMPANY', limit: 50, mins: true, groups: true },
          { name: 'Empresarial', slug: 'ENTERPRISE', desc: 'Controlo total e métricas avançadas.', price: 99.99, type: 'COMPANY', limit: 0, mins: true, groups: true }
        ];

        for (const t of defaultTiers) {
          const id = uuidv4();
          await db.run(
            `INSERT INTO tiers (id, name, slug, description, price, account_type, timer_limit, has_missions, has_groups, is_active) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
            [id, t.name, t.slug, t.desc, t.price, t.type, t.limit, t.mins, t.groups]
          );
        }
        
        const newTiers = await db.all("SELECT * FROM tiers WHERE is_active = TRUE ORDER BY price ASC");
        return res.json(newTiers);
      }

      res.json(tiers);
    } catch (error: any) {
      console.error("❌ [TIERS] Error fetching tiers:", error.message);
      res.status(500).json({ error: "Erro ao listar tiers", details: error.message });
    }
  });

  apiRouter.get("/admin/tiers", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const tiers = await db.all("SELECT * FROM tiers ORDER BY created_at ASC");
      res.json(tiers);
    } catch (error) {
      res.status(500).json({ error: "Erro ao listar tiers" });
    }
  });

  apiRouter.post("/admin/tiers", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const { 
        name, slug, description, timer_limit, group_limit, 
        participant_limit, mission_limit, timer_cadence_seconds,
        can_delete_timers, can_delete_groups, restrict_modifications, feature_flags,
        account_type, icon_color, has_groups, has_missions, price, price_yearly
      } = req.body;

      if (!name) return res.status(400).json({ error: "O nome do tier é obrigatório." });
      if (!slug) return res.status(400).json({ error: "O identificador (slug) é obrigatório." });

      const id = uuidv4();
      await db.run(
        `INSERT INTO tiers (
          id, name, slug, description, timer_limit, group_limit, 
          participant_limit, mission_limit, timer_cadence_seconds,
          can_delete_timers, can_delete_groups, restrict_modifications, feature_flags,
          account_type, icon_color, has_groups, has_missions, price, price_yearly
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, name, slug, description, 
          timer_limit || 10, group_limit || 5, 
          participant_limit || 10, mission_limit || 5, 
          timer_cadence_seconds || 1,
          can_delete_timers ?? true, can_delete_groups ?? false,
          restrict_modifications ?? false,
          JSON.stringify(feature_flags || { }),
          account_type || 'INDIVIDUAL', icon_color || '#FFFFFF',
          has_groups ?? true, has_missions ?? true, price || 0, price_yearly || 0
        ]
      );
      res.json({ id, name, slug, description });
    } catch (error) {
      console.error("Error creating tier:", error);
      res.status(500).json({ error: "Erro ao criar tier" });
    }
  });

  apiRouter.put("/admin/tiers/:id", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const { 
        name, slug, description, timer_limit, group_limit, 
        participant_limit, mission_limit, timer_cadence_seconds,
        can_delete_timers, can_delete_groups, restrict_modifications, feature_flags, is_active,
        account_type, icon_color, has_groups, has_missions, price, price_yearly
      } = req.body;

      if (!name) return res.status(400).json({ error: "O nome do tier é obrigatório." });
      if (!slug) return res.status(400).json({ error: "O identificador (slug) é obrigatório." });

      await db.run(
        `UPDATE tiers SET 
          name = ?, slug = ?, description = ?, timer_limit = ?, 
          group_limit = ?, participant_limit = ?, mission_limit = ?, 
          timer_cadence_seconds = ?, can_delete_timers = ?, 
          can_delete_groups = ?, restrict_modifications = ?, feature_flags = ?, is_active = ?, 
          account_type = ?, icon_color = ?, has_groups = ?, has_missions = ?, price = ?, price_yearly = ?,
          updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?`,
        [
          name, slug, description, 
          timer_limit, group_limit, participant_limit, 
          mission_limit, timer_cadence_seconds,
          can_delete_timers, can_delete_groups,
          restrict_modifications, 
          JSON.stringify(feature_flags || { }), is_active,
          account_type, icon_color, has_groups, has_missions, price || 0, price_yearly || 0,
          req.params.id
        ]
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating tier:", error);
      res.status(500).json({ error: "Erro ao atualizar tier" });
    }
  });

  apiRouter.delete("/admin/tiers/:id", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const tierId = req.params.id;
      const tier = await db.get("SELECT slug FROM tiers WHERE id = ?", [tierId]);
      
      // Check if any user is using this tier
      const usersWithTier = await db.get("SELECT COUNT(*) as count FROM users WHERE tier = ?", [tier.slug]);
      
      if (parseInt(usersWithTier.count) > 0) {
        // Soft delete (deactivate)
        await db.run("UPDATE tiers SET is_active = FALSE WHERE id = ?", [tierId]);
        return res.json({ message: "Tier desativado (em uso por utilizadores)" });
      } else {
        // Hard delete
        await db.run("DELETE FROM tiers WHERE id = ?", [tierId]);
        return res.json({ message: "Tier removido com sucesso" });
      }
    } catch (error) {
      res.status(500).json({ error: "Erro ao remover tier" });
    }
  });

  apiRouter.post("/admin/tiers/:id/duplicate", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const original = await db.get("SELECT * FROM tiers WHERE id = ?", [req.params.id]);
      if (!original) return res.status(404).json({ error: "Tier não encontrado" });

      const id = uuidv4();
      const newSlug = `${original.slug}-COPY-${generateShortId(4)}`;
      const newName = `${original.name} (Cópia)`;
      
      await db.run(
        `INSERT INTO tiers (
          id, name, slug, description, timer_limit, group_limit, 
          participant_limit, mission_limit, timer_cadence_seconds,
          can_delete_timers, can_delete_groups, restrict_modifications, 
          feature_flags, account_type, icon_color, has_groups, has_missions,
          price, price_yearly
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, newName, newSlug, original.description, 
          original.timer_limit, original.group_limit, 
          original.participant_limit, original.mission_limit, 
          original.timer_cadence_seconds,
          original.can_delete_timers, original.can_delete_groups,
          original.restrict_modifications,
          JSON.stringify(original.feature_flags),
          original.account_type, original.icon_color,
          original.has_groups, original.has_missions,
          original.price, original.price_yearly
        ]
      );
      
      const duplicated = await db.get("SELECT * FROM tiers WHERE id = ?", [id]);
      res.json(duplicated);
    } catch (error) {
      res.status(500).json({ error: "Erro ao duplicar tier" });
    }
  });

  // --- Blog API ---
  apiRouter.post("/admin/upload", authenticateToken, isAnyAdmin, upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "Nenhum ficheiro enviado" });
    
    try {
      const rawSlug = req.body.slug || 'temp';
      const safeSlug = slugify(rawSlug);
      const timestamp = Date.now();
      const baseDir = `./uploads/blog/${safeSlug}/${timestamp}`;
      
      if (!fs.existsSync(baseDir)) {
        fs.mkdirSync(baseDir, { recursive: true });
      }

      const heroPath = path.join(baseDir, `hero.webp`);
      const thumbPath = path.join(baseDir, `thumb.webp`);
      const originalPath = req.file.path;

      // 1. Convert to Hero (1200px max side, WebP)
      await sharp(originalPath)
        .resize(1200, 1200, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .webp({ quality: 80 })
        .toFile(heroPath);

      // 2. Convert to Thumb (450px proportional, WebP)
      await sharp(originalPath)
        .resize(450, 450, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .webp({ quality: 70 })
        .toFile(thumbPath);

      // 3. Generate Base64 placeholder (blur 20px, very small)
      const placeholderBuffer = await sharp(originalPath)
        .resize(20, 20, { fit: 'inside' })
        .blur(10)
        .toBuffer();
      
      const placeholder = `data:image/webp;base64,${placeholderBuffer.toString('base64')}`;

      // Clean up original file
      try {
        fs.unlinkSync(originalPath);
      } catch (unlinkErr) {
        console.warn("⚠️ [UPLOAD] Failed to delete temp file:", originalPath);
      }

      // Return relative URLs for better portability
      res.json({ 
        url: `/uploads/blog/${safeSlug}/${timestamp}/hero.webp`,
        thumb: `/uploads/blog/${safeSlug}/${timestamp}/thumb.webp`,
        placeholder: placeholder
      });
    } catch (error: any) {
      console.error("❌ [UPLOAD] Error processing image:", error);
      res.status(500).json({ error: "Erro ao processar imagem" });
    }
  });

  apiRouter.get("/blog", async (req, res) => {
    console.log(`📝 [BLOG] Fetching posts. Admin mode: ${req.query.admin || 'false'}`);
    try {
      if (!db) {
        console.error("❌ [BLOG] Database not initialized");
        return res.status(503).json({ error: "Database not ready" });
      }
      const { admin } = req.query;
      let sql = "SELECT * FROM blog_posts WHERE is_published = TRUE AND published_at <= CURRENT_TIMESTAMP ORDER BY published_at DESC";
      if (admin === 'true') {
        sql = "SELECT * FROM blog_posts ORDER BY published_at DESC";
      }
      const posts = await db.all(sql);
      const formattedPosts = posts.map((p: any) => {
        try {
          return {
            ...p,
            content_images: typeof p.content_images === 'string' && p.content_images.trim() !== '' 
              ? JSON.parse(p.content_images) 
              : (Array.isArray(p.content_images) ? p.content_images : [])
          };
        } catch (e) {
          console.error(`⚠️ [BLOG] Failed to parse images for post ${p.id}:`, e);
          return { ...p, content_images: [] };
        }
      });
      res.json(formattedPosts);
    } catch (err: any) {
      console.error("❌ [BLOG] Error listing posts:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.get("/blog/:slugOrId", async (req, res) => {
    try {
      const { slugOrId } = req.params;
      console.log(`📝 [BLOG] Fetching post: ${slugOrId}`);
      let post;
      
      // Improved UUID detection (8-4-4-4-12 format)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(slugOrId)) {
        post = await db.get("SELECT * FROM blog_posts WHERE id = ?", [slugOrId]);
      }
      
      if (!post) {
        post = await db.get("SELECT * FROM blog_posts WHERE slug = ?", [slugOrId]);
      }

      if (!post) {
        console.warn(`⚠️ [BLOG] Post not found: ${slugOrId}`);
        return res.status(404).json({ error: "Post não encontrado" });
      }
      
      const formattedPost = {
        ...post,
        content_images: typeof post.content_images === 'string' && post.content_images.trim() !== ''
          ? JSON.parse(post.content_images) 
          : (Array.isArray(post.content_images) ? post.content_images : [])
      };
      
      res.json(formattedPost);
    } catch (err: any) {
      console.error(`❌ [BLOG] Error fetching post ${req.params.slugOrId}:`, err.message);
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.post("/admin/blog", authenticateToken, isAnyAdmin, async (req, res) => {
    const { title, subtitle, author, content, image_url, content_images, published_at, is_published } = req.body;
    try {
      const id = uuidv4();
      const finalSlug = slugify(title);
      const finalPublishedAt = published_at || new Date().toISOString();
      const imagesJson = JSON.stringify(content_images || []);
      
      await db.run(
        "INSERT INTO blog_posts (id, title, subtitle, author, content, image_url, content_images, slug, published_at, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, title, subtitle, author, content, image_url, imagesJson, finalSlug, finalPublishedAt, is_published === undefined ? true : is_published]
      );
      
      const post = await db.get("SELECT * FROM blog_posts WHERE id = ?", [id]);
      res.status(201).json(post);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.put("/admin/blog/:id", authenticateToken, isAnyAdmin, async (req, res) => {
    const { id } = req.params;
    const { title, subtitle, author, content, image_url, content_images, published_at, is_published } = req.body;
    try {
      const finalSlug = slugify(title);
      const imagesJson = JSON.stringify(content_images || []);
      
      await db.run(
        "UPDATE blog_posts SET title = ?, subtitle = ?, author = ?, content = ?, image_url = ?, content_images = ?, slug = ?, published_at = ?, is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [title, subtitle, author, content, image_url, imagesJson, finalSlug, published_at, is_published, id]
      );
      
      const post = await db.get("SELECT * FROM blog_posts WHERE id = ?", [id]);
      res.json(post);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  apiRouter.delete("/admin/blog/:id", authenticateToken, isAnyAdmin, async (req, res) => {
    try {
      await db.run("DELETE FROM blog_posts WHERE id = ?", [req.params.id]);
      res.json({ message: "Post eliminado" });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // User details for Admin modal
  apiRouter.get("/admin/users/:id/details", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const user = await db.get("SELECT id, email, tier, user_type, role, profile_meta, created_at FROM users WHERE id = ?", [req.params.id]);
      if (!user) return res.status(404).json({ error: "Utilizador não encontrado" });

      const profile = mergeProfile(user.profile_meta);
      
      const timersCount = await db.get('SELECT COUNT(*) as count FROM timers WHERE user_id = ?', [user.id]);
      const tierInfo = await db.get('SELECT * FROM tiers WHERE slug = ?', [user.tier]);

      res.json({
        ...user,
        profile,
        stats: {
          timers_count: parseInt(timersCount.count),
          timer_limit: tierInfo?.timer_limit || 10
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter detalhes do utilizador" });
    }
  });

  apiRouter.put("/admin/users/:id/update-role-tier", authenticateToken, checkSuperAdmin, async (req, res) => {
    try {
      const { tier, userType, role } = req.body;
      const targetUserType = userType || req.body.user_type;
      
      const currentUser = await db.get("SELECT tier, user_type, role FROM users WHERE id = ?", [req.params.id]);
      if (!currentUser) return res.status(404).json({ error: "Utilizador não encontrado" });

      const finalTier = tier !== undefined ? tier : currentUser.tier;
      const finalUserType = targetUserType !== undefined ? targetUserType : currentUser.user_type;
      const finalRole = role !== undefined ? role : currentUser.role;

      await db.run(
        "UPDATE users SET tier = ?, user_type = ?, role = ? WHERE id = ?",
        [finalTier, finalUserType, finalRole, req.params.id]
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ error: "Erro ao atualizar utilizador" });
    }
  });

  // Get User Profile
  apiRouter.get("/auth/me", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const user = await db.get(`
        SELECT u.id, u.email, u.tier, u.user_type, u.role, u.profile_meta,
               t.timer_limit, t.group_limit, t.participant_limit, t.mission_limit, 
               t.timer_cadence_seconds, t.can_delete_timers, t.can_delete_groups, 
               t.restrict_modifications, t.has_groups, t.has_missions
        FROM users u 
        LEFT JOIN tiers t ON u.tier = t.slug
        WHERE u.id = ?
      `, [req.user.id]);
      
      if (!user) return res.status(404).json({ error: "Utilizador não encontrado" });
      
      const profile = mergeProfile(user.profile_meta);
      res.json({
        id: user.id,
        email: user.email,
        fullName: profile.fullName,
        profile_meta: profile,
        tier: user.tier,
        userType: user.user_type,
        role: user.role,
        tier_info: {
          timer_limit: user.timer_limit,
          group_limit: user.group_limit,
          participant_limit: user.participant_limit,
          mission_limit: user.mission_limit,
          timer_cadence_seconds: user.timer_cadence_seconds,
          can_delete_timers: !!user.can_delete_timers,
          can_delete_groups: !!user.can_delete_groups,
          restrict_modifications: !!user.restrict_modifications,
          has_groups: !!user.has_groups,
          has_missions: !!user.has_missions
        }
      });
    } catch (error) {
       res.status(500).json({ error: "Erro ao carregar perfil" });
    }
  });

  // Update User Profile
  apiRouter.patch("/auth/profile", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const { fullName, phone, address, bio, avatarUrl } = req.body;
      
      const user = await db.get("SELECT profile_meta FROM users WHERE id = ?", [req.user.id]);
      if (!user) return res.status(404).json({ error: "Utilizador não encontrado" });
      
      const metaFromDb = user.profile_meta;
      let currentMeta = {};
      if (typeof metaFromDb === 'string') {
        try { currentMeta = JSON.parse(metaFromDb); } catch { currentMeta = {}; }
      } else if (metaFromDb && typeof metaFromDb === 'object') {
        currentMeta = metaFromDb;
      }

      const newMeta = {
        ...currentMeta,
        ...(fullName !== undefined && { fullName }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address }),
        ...(bio !== undefined && { bio }),
        ...(avatarUrl !== undefined && { avatarUrl })
      };
      
      await db.run(
        "UPDATE users SET profile_meta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [JSON.stringify(newMeta), req.user.id]
      );
      
      const updatedUser = await db.get(`
        SELECT u.id, u.email, u.tier, u.user_type, u.role, u.profile_meta,
               t.timer_limit, t.group_limit, t.participant_limit, t.mission_limit, 
               t.timer_cadence_seconds, t.can_delete_timers, t.can_delete_groups, 
               t.restrict_modifications, t.has_groups, t.has_missions
        FROM users u
        LEFT JOIN tiers t ON u.tier = t.slug
        WHERE u.id = ?
      `, [req.user.id]);
      const profile = mergeProfile(updatedUser.profile_meta);
      
      res.json({
        id: updatedUser.id,
        email: updatedUser.email,
        fullName: profile.fullName,
        profile_meta: profile,
        tier: updatedUser.tier,
        userType: updatedUser.user_type,
        role: updatedUser.role,
        tier_info: {
          timer_limit: updatedUser.timer_limit,
          group_limit: updatedUser.group_limit,
          participant_limit: updatedUser.participant_limit,
          mission_limit: updatedUser.mission_limit,
          timer_cadence_seconds: updatedUser.timer_cadence_seconds,
          can_delete_timers: !!updatedUser.can_delete_timers,
          can_delete_groups: !!updatedUser.can_delete_groups,
          restrict_modifications: !!updatedUser.restrict_modifications,
          has_groups: !!updatedUser.has_groups,
          has_missions: !!updatedUser.has_missions
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar perfil" });
    }
  });

  // Missions API
  apiRouter.post("/missions", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    const { name, description, password, timerSettings, timerValue, is_timer, duration_mode } = req.body;
    try {
      if (!req.user) return res.sendStatus(401);
      const missionId = "MIS-" + Math.random().toString(36).substring(2, 8).toUpperCase();
      await db.run(
        "INSERT INTO missions (id, owner_id, name, description, password, timer_settings, timer_value, is_timer, duration_mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [missionId, req.user.id, name, description, password, JSON.stringify(timerSettings || { mode: "DOWN", type: "SIMULTANEOUS" }), timerValue || 300, is_timer !== false, duration_mode || 'SAME_AS_MISSION']
      );
      res.status(201).json({ id: missionId });
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar missão" });
    }
  });

  apiRouter.put("/missions/:id", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    const { id } = req.params;
    const { name, description, password, timerSettings, timerValue, is_timer, duration_mode, status } = req.body;
    try {
      if (!req.user) return res.sendStatus(401);
      const mission = await db.get("SELECT * FROM missions WHERE id = ? AND owner_id = ?", [id, req.user.id]);
      if (!mission) return res.status(404).json({ error: "Missão não encontrada" });

      await db.run(
        `UPDATE missions SET name = ?, description = ?, password = ?, timer_settings = ?, timer_value = ?, is_timer = ?, duration_mode = ?, status = ? WHERE id = ?`,
        [
          name || mission.name, 
          description !== undefined ? description : mission.description, 
          password !== undefined ? password : mission.password, 
          timerSettings ? JSON.stringify(timerSettings) : mission.timer_settings, 
          timerValue || mission.timer_value,
          is_timer !== undefined ? is_timer : mission.is_timer,
          duration_mode || mission.duration_mode,
          status || mission.status, 
          id
        ]
      );

      // Log audit
      await db.run(
        "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
        [uuidv4(), req.user.id, "UPDATE_MISSION", "MISSION", id, JSON.stringify({ updated_at: new Date().toISOString() })]
      );

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar missão" });
    }
  });

  apiRouter.delete("/missions/:id", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    const { id } = req.params;
    try {
      if (!req.user) return res.sendStatus(401);
      await db.run("DELETE FROM missions WHERE id = ? AND owner_id = ?", [id, req.user.id]);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao eliminar missão" });
    }
  });

  // Universal Join with Mission Password
  apiRouter.post("/missions/join", validateTierLimits, async (req, res) => {
    const { missionId, password, participantName, photoUrl } = req.body;
    try {
      const mission = await db.get("SELECT * FROM missions WHERE id = ?", [missionId]);
      if (!mission || (mission.password && mission.password !== password)) {
        return res.status(401).json({ error: "Credencial de missão inválida" });
      }

      // Find or create an available active group for this mission
      // Simple logic: find a group that is NOT full, or join a specific group if provided
      const groupId = req.body.groupId;
      let targetGroupId = groupId;

      if (!targetGroupId) {
         const existingGroup = await db.get("SELECT id FROM timer_groups WHERE mission_id = ? ORDER BY created_at DESC LIMIT 1", [missionId]);
         if (existingGroup) {
            targetGroupId = existingGroup.id;
         } else {
            // Create a default group for this mission if none exists
            targetGroupId = generateShortId(8);
            await db.run(
              "INSERT INTO timer_groups (id, owner_id, mission_id, name, control_mode, max_time_per_user) VALUES (?, ?, ?, ?, ?, ?)",
              [targetGroupId, mission.owner_id, missionId, `Grupo Missão ${mission.name}`, 'SHARED', mission.timer_value]
            );
         }
      }

      const participantId = uuidv4();
      const timerId = uuidv4();
      
      await db.run(
        'INSERT INTO timers (id, group_id, name, duration, "current_seconds") VALUES (?, ?, ?, ?, ?)',
        [timerId, targetGroupId, participantName, mission.timer_value, mission.timer_value]
      );

      await db.run(
        "INSERT INTO participants (id, group_id, mission_id, name, photo_url, timer_id) VALUES (?, ?, ?, ?, ?, ?)",
        [participantId, targetGroupId, missionId, participantName, photoUrl, timerId]
      );

      res.json({ participantId, timerId, groupId: targetGroupId, missionId });
    } catch (error) {
      res.status(500).json({ error: "Erro ao entrar na missão" });
    }
  });

  apiRouter.get("/missions", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const missions = await db.all("SELECT * FROM missions WHERE owner_id = ?", [req.user.id]);
      res.json(missions);
    } catch (error) {
      res.status(500).json({ error: "Erro ao listar missões" });
    }
  });

  // Participants Registry API
  apiRouter.get("/participants", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const participants = await db.all("SELECT * FROM participants WHERE owner_id = ? ORDER BY joined_at DESC", [req.user.id]);
      res.json(participants);
    } catch (error) {
      res.status(500).json({ error: "Erro ao listar participantes" });
    }
  });

  apiRouter.post("/participants", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const { name, photo_url, role, email, phone } = req.body;
      const id = uuidv4();
      await db.run(
        "INSERT INTO participants (id, owner_id, name, photo_url, role, email, phone) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, req.user.id, name, photo_url, role, email, phone]
      );
      const newParticipant = await db.get("SELECT * FROM participants WHERE id = ?", [id]);
      res.status(201).json(newParticipant);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar participante" });
    }
  });

  apiRouter.put("/participants/:id", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const { name, photo_url, role, email, phone } = req.body;
      const id = req.params.id;
      await db.run(
        "UPDATE participants SET name = ?, photo_url = ?, role = ?, email = ?, phone = ? WHERE id = ? AND owner_id = ?",
        [name, photo_url, role, email, phone, id, req.user.id]
      );

      // Log audit for edits limit
      await db.run(
        "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
        [uuidv4(), req.user.id, "UPDATE_PARTICIPANT", "PARTICIPANT", id, JSON.stringify({ updated_at: new Date().toISOString() })]
      );

      const updated = await db.get("SELECT * FROM participants WHERE id = ?", [id]);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar participante" });
    }
  });

  apiRouter.delete("/participants/:id", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      await db.run("DELETE FROM participants WHERE id = ? AND owner_id = ?", [req.params.id, req.user.id]);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao eliminar participante" });
    }
  });

  apiRouter.post("/participants/delete-batch", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const { ids, all } = req.body;
      
      if (all) {
        await db.run("DELETE FROM participants WHERE owner_id = ?", [req.user.id]);
      } else if (Array.isArray(ids) && ids.length > 0) {
        const placeholders = ids.map(() => "?").join(",");
        await db.run(`DELETE FROM participants WHERE owner_id = ? AND id IN (${placeholders})`, [req.user.id, ...ids]);
      }
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao eliminar participantes" });
    }
  });

  // Groups in Mission
  apiRouter.get("/missions/:missionId/leaderboard", authenticateToken, async (req, res) => {
    const { missionId } = req.params;
    try {
      const stats = await db.all(`
        SELECT g.name as groupName, COUNT(p.id) as participantCount, 
               AVG(t.current_seconds) as avgTime, MIN(t.current_seconds) as minTime
        FROM timer_groups g
        LEFT JOIN participants p ON g.id = p.group_id
        LEFT JOIN timers t ON p.timer_id = t.id
        WHERE g.mission_id = ?
        GROUP BY g.id
      `, [missionId]);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter leaderboard" });
    }
  });

  // Groups: List
  apiRouter.get("/groups", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const groups = await db.all("SELECT * FROM timer_groups WHERE owner_id = ?", [req.user.id]);
      res.json(groups);
    } catch (error) {
      res.status(500).json({ error: "Erro ao listar grupos" });
    }
  });

  // Groups: Create (updated for sessions/missions)
  apiRouter.post("/groups", authenticateToken, validateTierLimits, async (req: AuthRequest, res) => {
    const { name, password, controlMode, runMode, maxTimePerUser, numBlocks, blockDuration } = req.body;
    
    // Generate unique 8-char ID
    let groupId = generateShortId(8);
    let isUnique = false;
    let attempts = 0;
    while (!isUnique && attempts < 5) {
      const existing = await db.get("SELECT id FROM timer_groups WHERE id = ?", [groupId]);
      if (!existing) isUnique = true;
      else groupId = generateShortId(8);
      attempts++;
    }

    try {
      if (!req.user) return res.sendStatus(401);

      let finalControlMode = controlMode;
      let finalRunMode = runMode;
      let finalMaxTime = maxTimePerUser;

      const missionId = req.body.missionId;
      if (missionId) {
        const mission = await db.get("SELECT timer_settings, timer_value FROM missions WHERE id = ?", [missionId]);
        if (mission) {
          const settings = typeof mission.timer_settings === 'string' ? JSON.parse(mission.timer_settings) : mission.timer_settings;
          finalControlMode = settings.type === 'SIMULTANEOUS' ? 'SHARED' : 'INDIVIDUAL';
          finalMaxTime = mission.timer_value;
        }
      }

      await db.run(
        "INSERT INTO timer_groups (id, owner_id, mission_id, name, password, control_mode, run_mode, max_time_per_user, num_blocks, block_duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [groupId, req.user.id, missionId || null, name, password, finalControlMode, finalRunMode || 'ONCE', finalMaxTime, numBlocks || 1, blockDuration || 300]
      );
      res.status(201).json({ id: groupId });
    } catch (error) {
      console.error("Error creating group:", error);
      res.status(500).json({ error: "Erro ao criar grupo" });
    }
  });

  // Groups: Get detail
  apiRouter.get("/groups/:id", async (req, res) => {
    const { id } = req.params;
    try {
      const group = await db.get("SELECT id, name, control_mode, run_mode, max_time_per_user FROM timer_groups WHERE id = ?", [id]);
      if (!group) return res.status(404).json({ error: "Grupo não encontrado" });

      const participants = await db.all(`
        SELECT p.id, p.name, p.photo_url as "photoUrl", t.current_seconds as "currentTime", t.duration, t.status, t.id as "timerId"
        FROM participants p
        LEFT JOIN timers t ON p.timer_id = t.id
        WHERE p.group_id = ?
      `, [id]);

      res.json({ group, participants });
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter detalhes do grupo" });
    }
  });

  // Groups: Join (Participant)
  apiRouter.post("/groups/join", validateTierLimits, async (req, res) => {
    const { groupId, password, participantName, photoUrl } = req.body;
    try {
      const group = await db.get("SELECT * FROM timer_groups WHERE id = ?", [groupId]);
      if (!group || group.password !== password) {
        return res.status(401).json({ error: "ID de grupo ou password incorretos" });
      }

      const participantId = uuidv4();
      const timerId = uuidv4();
      
      // Create a timer for this participant
      await db.run(
        'INSERT INTO timers (id, group_id, name, duration, "current_seconds") VALUES (?, ?, ?, ?, ?)',
        [timerId, groupId, participantName, group.max_time_per_user || 300, group.max_time_per_user || 300]
      );

      await db.run(
        "INSERT INTO participants (id, group_id, name, photo_url, timer_id) VALUES (?, ?, ?, ?, ?)",
        [participantId, groupId, participantName, photoUrl, timerId]
      );

      res.json({ participantId, timerId, groupId, groupName: group.name });
    } catch (error) {
      res.status(500).json({ error: "Erro ao entrar no grupo" });
    }
  });

  app.use("/api", apiRouter);

  // --- Socket.io Real-time Logic ---
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("join-group", (data) => {
      const gId = typeof data === 'string' ? data : data.groupId;
      const mId = typeof data === 'object' ? data.missionId : null;
      
      socket.join(`group:${gId}`);
      if (mId) {
        socket.join(`mission:${mId}`);
      }
      console.log(`Socket ${socket.id} joined group:${gId} ${mId ? `(mission:${mId})` : ''}`);
    });

    socket.on("timer-update", (data) => {
      const { groupId, missionId, timerId, currentTime, status } = data;
      const syncData = { 
        timerId, 
        currentTime, // Use currentTime to match client expectations
        status, 
        serverTimestamp: Date.now() 
      };

      // Broadcast to group members
      io.to(`group:${groupId}`).emit("timer-synced", syncData);
      
      if (missionId) {
        // Also sync to mission room for centralized monitoring and leaderboard
        io.to(`mission:${missionId}`).emit("mission-update", { 
          groupId, 
          ...syncData 
        });
      }
    });

    socket.on("mission-event", (data) => {
       const { missionId, type, payload } = data;
       // Broadcast sensory events like PULSE or GLOW to every group in the mission
       io.to(`mission:${missionId}`).emit("mission-pulse", { type, payload });
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });

  // --- Vite Integration ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = process.env.PORT || 3000;
  httpServer.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`🚀 [BOOT] Server listening on port ${PORT}`);
  });
}

console.log("⚡ [BOOT] Calling startServer()...");
startServer().catch(err => {
  console.error("🚨 [BOOT] Fatal error during startServer():", err);
});
