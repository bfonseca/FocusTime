
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import v8 from "v8";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getDb, getDbType } from "./src/lib/db.js";
import { v4 as uuidv4 } from "uuid";
import { UserTier, UserType, UserRole, TIER_LIMITS } from "./src/types/tiers.js";
import { getLogs } from "./src/lib/logger.js";

// --- Global Error Handlers ---
process.on('unhandledRejection', (reason) => {
  console.error('🚨 [FATAL] Promessa rejeitada não capturada:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('🚨 [FATAL] Exceção não capturada:', err.message);
});

const JWT_SECRET = process.env.JWT_SECRET || "focustime-secret-key-123";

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
        "INSERT INTO users (id, email, password_hash, full_name, user_type, role, tier) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [userId, superAdminEmail, hashedPassword, "Bruno Fonseca", "COMPANY", "SUPERADMIN", "PRO"]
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

function generateShortId(length = 8) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function startServer() {
  const app = express();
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
        console.log("✅ [SYSTEM] Database ready and SuperAdmin checked.");
      } else {
        throw new Error("Database proxy returned null");
      }
    } catch (err: any) {
      dbError = err.message || "Unknown database error";
      console.error("❌ [SYSTEM] Failed to initialize database:", dbError);
    }
  };

  initDb();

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

    const limits = TIER_LIMITS[user.userType as UserType][user.tier as UserTier];
    
    // Check limits based on request type
    if (req.method === 'POST' && (req.path === '/groups' || req.originalUrl === '/api/groups')) {
       const groupCount = await db.get("SELECT COUNT(*) as count FROM timer_groups WHERE owner_id = ?", [user.id]);
       if (groupCount && groupCount.count >= limits.maxGroups) {
         return res.status(403).json({ error: "Limite de grupos atingido para o seu plano" });
       }
    }

    next();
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
    if (role === UserRole.SUPERADMIN || role === UserRole.ADMIN) return next();
    return res.status(403).json({ error: "Acesso negado. Apenas Administradores." });
  };

  // --- API Monitoring ---
  let totalRequests = 0;
  let eventLoopLag = 0;
  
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
  apiRouter.use(checkDb);

  // Admin: Get Users
  apiRouter.get("/admin/users", authenticateToken, isAnyAdmin, async (req, res) => {
    try {
      const users = await db.all("SELECT id, email, full_name, user_type, tier, role, created_at FROM users ORDER BY created_at DESC");
      res.json(users);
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

  // Admin: Stats
  apiRouter.get("/admin/stats", authenticateToken, isAnyAdmin, async (req, res) => {
    try {
      const userCount = await db.get("SELECT COUNT(*) as count FROM users");
      const groupCount = await db.get("SELECT COUNT(*) as count FROM timer_groups");
      const timerCount = await db.get("SELECT COUNT(*) as count FROM timers");
      res.json({
        users: userCount?.count || 0,
        groups: groupCount?.count || 0,
        timers: timerCount?.count || 0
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

      const dbStats = await db.get("SELECT count(*) as count FROM users");
      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      
      const metrics = {
        memory: {
          rss: Math.round(memoryUsage.rss / 1024 / 1024) + "MB",
          heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024) + "MB",
          heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024) + "MB",
          heapLimit: Math.round(v8.getHeapStatistics().heap_size_limit / 1024 / 1024) + "MB",
        },
        uptime: Math.round(process.uptime()) + "s",
        nodeVersion: process.version,
        platform: process.platform,
        dbStatus: getDbType(),
        totalUsers: dbStats?.count || 0,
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

  // Auth: Register
  apiRouter.post("/auth/register", async (req, res) => {
    const { email, password, fullName, userType } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const userId = uuidv4();
      await db.run(
        "INSERT INTO users (id, email, password_hash, full_name, user_type) VALUES (?, ?, ?, ?, ?)",
        [userId, email, hashedPassword, fullName, userType]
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
      const user = await db.get("SELECT * FROM users WHERE email = ?", [email]);
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return res.status(401).json({ error: "Credenciais inválidas" });
      }
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, tier: user.tier, userType: user.user_type },
        JWT_SECRET,
        { expiresIn: "24h" }
      );
      res.json({ token, user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role, tier: user.tier, userType: user.user_type } });
    } catch (error: any) {
      console.error("Login error:", error.message);
      res.status(500).json({ error: "Erro ao fazer login" });
    }
  });

  // Get User Profile
  apiRouter.get("/auth/me", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.sendStatus(401);
      const user = await db.get("SELECT id, email, full_name, tier, user_type, role FROM users WHERE id = ?", [req.user.id]);
      if (!user) return res.status(404).json({ error: "Utilizador não encontrado" });
      
      res.json({
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        tier: user.tier,
        userType: user.user_type,
        role: user.role
      });
    } catch (error) {
       res.status(500).json({ error: "Erro ao carregar perfil" });
    }
  });

  // Groups: Create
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
      await db.run(
        "INSERT INTO timer_groups (id, owner_id, name, group_password, control_mode, run_mode, max_time_per_user, num_blocks, block_duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [groupId, req.user.id, name, password, controlMode, runMode, maxTimePerUser, numBlocks, blockDuration]
      );
      res.status(201).json({ id: groupId });
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar grupo" });
    }
  });

  // Groups: Join (Participant)
  apiRouter.post("/groups/join", async (req, res) => {
    const { groupId, password, participantName, photoUrl } = req.body;
    try {
      const group = await db.get("SELECT * FROM timer_groups WHERE id = ?", [groupId]);
      if (!group || group.group_password !== password) {
        return res.status(401).json({ error: "ID de grupo ou password incorretos" });
      }

      const participantId = uuidv4();
      await db.run(
        "INSERT INTO participants (id, group_id, name, photo_url) VALUES (?, ?, ?, ?)",
        [participantId, groupId, participantName, photoUrl]
      );

      res.json({ participantId, groupId, groupName: group.name });
    } catch (error) {
      res.status(500).json({ error: "Erro ao entrar no grupo" });
    }
  });

  app.use("/api", apiRouter);

  // --- Socket.io Real-time Logic ---
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("join-group", (groupId) => {
      socket.join(`group:${groupId}`);
      console.log(`Socket ${socket.id} joined group:${groupId}`);
    });

    socket.on("timer-update", (data) => {
      // Broadcast timer changes to the room
      const { groupId, timerId, currentTime, status } = data;
      socket.to(`group:${groupId}`).emit("timer-synced", { timerId, currentTime, status });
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
