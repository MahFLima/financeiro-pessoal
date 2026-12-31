import { createClient } from "@libsql/client";
import fs from "fs";
import path from "path";
import { schemaOf } from "./plan-schema.mjs";
import { buildSeedPlan, SEED_IDS } from "./seed.mjs";

let clientInstance = null;

export function getDb() {
  if (!clientInstance) {
    const url = process.env.TURSO_DATABASE_URL || "file:data/financeiro.db";
    const authToken = process.env.TURSO_AUTH_TOKEN;

    if (url.startsWith("file:")) {
      const dbFile = url.replace("file:", "");
      const dir = path.dirname(path.resolve(dbFile));
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }

    clientInstance = createClient({
      url,
      authToken,
    });
  }
  return clientInstance;
}

let schemaInitialized = false;

export async function initSchema() {
  if (schemaInitialized) return;
  const db = getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      focus TEXT,
      data TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  // Cópia de cada plano antes de ser convertido para um formato novo (ver lib/plan-schema.mjs)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS plan_backups (
      user_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_plans_user ON plans(user_id);`);
  schemaInitialized = true;
}

// ---- Funções de Usuário ----

export async function findUserByEmail(email) {
  await initSchema();
  const db = getDb();
  const res = await db.execute({
    sql: "SELECT * FROM users WHERE email = ?",
    args: [email.trim().toLowerCase()],
  });
  return res.rows[0] || null;
}

export async function findUserById(id) {
  await initSchema();
  const db = getDb();
  const res = await db.execute({
    sql: "SELECT id, name, email, created_at FROM users WHERE id = ?",
    args: [id],
  });
  return res.rows[0] || null;
}

// O app é de uma pessoa só: o cadastro fica aberto apenas enquanto não existe nenhuma conta.
export async function isRegistrationOpen() {
  await initSchema();
  const res = await getDb().execute("SELECT 1 FROM users LIMIT 1");
  return res.rows.length === 0;
}

// Cria a primeira conta. Devolve null se já existe alguma (a checagem é feita no próprio
// INSERT, para que dois cadastros simultâneos não passem os dois).
export async function createFirstUser({ id, name, email, passwordHash }) {
  await initSchema();
  const db = getDb();
  const res = await db.execute({
    sql: `INSERT INTO users (id, name, email, password_hash)
          SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM users)`,
    args: [id, name.trim(), email.trim().toLowerCase(), passwordHash],
  });
  if (res.rowsAffected === 0) return null;
  return { id, name: name.trim(), email: email.trim().toLowerCase() };
}

// ---- Funções de Planos por Usuário ----

function planSortKey(id) {
  const m = /^plan([A-Z]+)$/.exec(id);
  if (m) {
    // A=0, B=1, ... Z=25, AA=26 etc (ordem natural por letras)
    return [0, m[1].length, m[1]];
  }
  const n = /^plan(\d+)$/.exec(id);
  if (n) return [1, Number(n[1]), ""];
  return [2, 0, id];
}

function sortPlans(rows) {
  return [...rows].sort((a, b) => {
    const ka = planSortKey(String(a.id));
    const kb = planSortKey(String(b.id));
    if (ka[0] !== kb[0]) return ka[0] - kb[0];
    if (ka[1] !== kb[1]) return ka[1] - kb[1];
    if (ka[2] < kb[2]) return -1;
    if (ka[2] > kb[2]) return 1;
    return 0;
  });
}

export async function listUserPlans(userId) {
  await initSchema();
  await ensureUserSeeds(userId);
  const db = getDb();
  const res = await db.execute({
    sql: "SELECT id, name, focus, updated_at FROM plans WHERE user_id = ?",
    args: [userId],
  });
  return sortPlans(res.rows).map(({ id, name, focus }) => ({ id, name, focus }));
}

export async function readUserPlan(userId, planId) {
  await initSchema();
  await ensureUserSeeds(userId);
  const db = getDb();
  const res = await db.execute({
    sql: "SELECT data FROM plans WHERE user_id = ? AND id = ?",
    args: [userId, planId],
  });
  const row = res.rows[0];
  if (!row) return null;
  try {
    return typeof row.data === "string" ? JSON.parse(row.data) : row.data;
  } catch {
    return null;
  }
}

// Cria um plano. Falha se o id já existe, para nunca sobrescrever um plano existente.
export async function insertUserPlan(userId, plan) {
  await initSchema();
  await getDb().execute({
    sql: "INSERT INTO plans (user_id, id, name, focus, data, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
    args: [userId, plan.id, plan.name, plan.focus || "", JSON.stringify(plan)],
  });
}

// Salva o plano só se ele ainda está na revisão em que a edição se baseou (plan.rev).
// Devolve a nova revisão, ou null se o plano mudou nesse meio-tempo (ou não existe).
// Se o formato do plano vai mudar, guarda antes uma cópia do que está no banco.
export async function updateUserPlan(userId, plan) {
  await initSchema();
  const baseRev = plan.rev ?? 0;
  const next = { ...plan, rev: baseRev + 1 };
  const [, res] = await getDb().batch(
    [
      {
        sql: `
          INSERT INTO plan_backups (user_id, plan_id, data)
          SELECT user_id, id, data FROM plans
          WHERE user_id = ? AND id = ? AND COALESCE(json_extract(data, '$.rev'), 0) = ?
            AND COALESCE(json_extract(data, '$.schema'), 1) < ?
        `,
        args: [userId, plan.id, baseRev, schemaOf(plan)],
      },
      {
        sql: `
          UPDATE plans SET name = ?, focus = ?, data = ?, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ? AND id = ? AND COALESCE(json_extract(data, '$.rev'), 0) = ?
        `,
        args: [plan.name, plan.focus || "", JSON.stringify(next), userId, plan.id, baseRev],
      },
    ],
    "write"
  );
  return res.rowsAffected === 0 ? null : next.rev;
}

export async function readLatestBackup(userId, planId) {
  await initSchema();
  const res = await getDb().execute({
    sql: "SELECT data FROM plan_backups WHERE user_id = ? AND plan_id = ? ORDER BY rowid DESC LIMIT 1",
    args: [userId, planId],
  });
  return res.rows[0] ? JSON.parse(res.rows[0].data) : null;
}

export async function deleteUserPlan(userId, planId) {
  await initSchema();
  const db = getDb();
  await db.execute({
    sql: "DELETE FROM plans WHERE user_id = ? AND id = ?",
    args: [userId, planId],
  });
}

const seedingUsers = new Set();

export async function ensureUserSeeds(userId) {
  const db = getDb();
  const res = await db.execute({
    sql: "SELECT COUNT(*) as count FROM plans WHERE user_id = ?",
    args: [userId],
  });
  const count = Number(res.rows[0]?.count || 0);
  if (count > 0) return;

  // evita trabalho duplicado em chamadas concorrentes no mesmo processo
  if (seedingUsers.has(userId)) return;
  seedingUsers.add(userId);
  try {
    for (const id of SEED_IDS) {
      // recheck por id (idempotente / seguro em corrida)
      const exists = await db.execute({
        sql: "SELECT 1 as ok FROM plans WHERE user_id = ? AND id = ? LIMIT 1",
        args: [userId, id],
      });
      if (exists.rows.length > 0) continue;

      let initialPlan = null;
      const jsonPath = path.join(process.cwd(), "data", `${id}.json`);
      if (fs.existsSync(jsonPath)) {
        try {
          initialPlan = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
        } catch {
          initialPlan = null;
        }
      }
      if (!initialPlan) {
        initialPlan = buildSeedPlan(id);
      }
      const data = JSON.stringify(initialPlan);
      await db.execute({
        sql: `
          INSERT OR IGNORE INTO plans (user_id, id, name, focus, data, updated_at)
          VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `,
        args: [userId, initialPlan.id, initialPlan.name, initialPlan.focus || "", data],
      });
    }
  } finally {
    seedingUsers.delete(userId);
  }
}
