import crypto from "crypto";
import fs from "fs";
import path from "path";

/**
 * Storage layer.
 *
 * Production: Neon Postgres via DATABASE_URL (@neondatabase/serverless).
 * Tables are auto-created on first use.
 *
 * Local fallback: if DATABASE_URL is not set, data is stored in a local JSON
 * file (data/db.json, or LOCAL_DB_PATH) so local dev/testing works.
 * NOTE: on Vercel the filesystem is ephemeral, so production MUST set
 * DATABASE_URL (Neon) for permanent data. See README.md.
 */

const useNeon = Boolean(process.env.DATABASE_URL);

function nowIso() {
  return new Date().toISOString();
}

function newId() {
  return crypto.randomUUID();
}

/* ------------------------------------------------------------------ */
/* Neon implementation                                                 */
/* ------------------------------------------------------------------ */

let sqlClient = null;
let tablesReady = null;

async function getSql() {
  if (!sqlClient) {
    const { neon } = await import("@neondatabase/serverless");
    sqlClient = neon(process.env.DATABASE_URL);
  }
  if (!tablesReady) {
    const sql = sqlClient;
    tablesReady = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        login_id TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        website TEXT NOT NULL DEFAULT '',
        client TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Other',
        status TEXT NOT NULL DEFAULT 'pending',
        priority TEXT NOT NULL DEFAULT 'medium',
        due_date TEXT,
        notes TEXT NOT NULL DEFAULT '',
        link TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        completed_at TIMESTAMPTZ
      )`;
      await sql`CREATE TABLE IF NOT EXISTS work_logs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        category TEXT NOT NULL DEFAULT 'Other',
        description TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    })();
  }
  await tablesReady;
  return sqlClient;
}

function normalizeRow(row) {
  if (!row) return row;
  const out = { ...row };
  for (const key of ["created_at", "updated_at", "completed_at"]) {
    if (out[key] instanceof Date) out[key] = out[key].toISOString();
  }
  return out;
}

const neonStore = {
  async countUsers() {
    const sql = await getSql();
    const rows = await sql`SELECT COUNT(*)::int AS count FROM users`;
    return rows[0].count;
  },
  async getUserByLogin(loginId) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM users WHERE login_id = ${loginId} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createUser(loginId, passwordHash) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO users (id, login_id, password_hash)
      VALUES (${newId()}, ${loginId}, ${passwordHash})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },

  async listProjects() {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM projects ORDER BY created_at ASC`;
    return rows.map(normalizeRow);
  },
  async getProject(id) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM projects WHERE id = ${id} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createProject(data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO projects (id, name, website, client, location, notes)
      VALUES (${newId()}, ${data.name}, ${data.website || ""}, ${data.client || ""},
              ${data.location || ""}, ${data.notes || ""})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateProject(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE projects SET name = ${data.name}, website = ${data.website || ""},
        client = ${data.client || ""}, location = ${data.location || ""},
        notes = ${data.notes || ""}, updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async deleteProject(id) {
    const sql = await getSql();
    const rows = await sql`DELETE FROM projects WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  },

  async listTasks(projectId) {
    const sql = await getSql();
    const rows = projectId
      ? await sql`SELECT * FROM tasks WHERE project_id = ${projectId} ORDER BY created_at ASC`
      : await sql`SELECT * FROM tasks ORDER BY created_at ASC`;
    return rows.map(normalizeRow);
  },
  async getTask(id) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM tasks WHERE id = ${id} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createTask(data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO tasks (id, project_id, title, category, status, priority, due_date, notes, link, completed_at)
      VALUES (${newId()}, ${data.project_id}, ${data.title}, ${data.category}, ${data.status},
              ${data.priority}, ${data.due_date || null}, ${data.notes || ""}, ${data.link || ""},
              ${data.status === "done" ? nowIso() : null})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateTask(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE tasks SET title = ${data.title}, category = ${data.category}, status = ${data.status},
        priority = ${data.priority}, due_date = ${data.due_date || null},
        notes = ${data.notes || ""}, link = ${data.link || ""},
        completed_at = ${data.completed_at || null}, updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async deleteTask(id) {
    const sql = await getSql();
    const rows = await sql`DELETE FROM tasks WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  },

  async listLogs(projectId) {
    const sql = await getSql();
    const rows = projectId
      ? await sql`SELECT * FROM work_logs WHERE project_id = ${projectId} ORDER BY created_at DESC`
      : await sql`SELECT * FROM work_logs ORDER BY created_at DESC`;
    return rows.map(normalizeRow);
  },
  async getLog(id) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM work_logs WHERE id = ${id} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createLog(data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO work_logs (id, project_id, category, description, created_at)
      VALUES (${newId()}, ${data.project_id}, ${data.category}, ${data.description},
              ${data.created_at || nowIso()})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateLog(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE work_logs SET project_id = ${data.project_id}, category = ${data.category},
        description = ${data.description},
        created_at = COALESCE(${data.created_at || null}::timestamptz, created_at), updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async deleteLog(id) {
    const sql = await getSql();
    const rows = await sql`DELETE FROM work_logs WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  },
};

/* ------------------------------------------------------------------ */
/* Local JSON fallback implementation                                  */
/* ------------------------------------------------------------------ */

function jsonDbPath() {
  return process.env.LOCAL_DB_PATH || path.join(process.cwd(), "data", "db.json");
}

function readJsonDb() {
  const file = jsonDbPath();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      users: parsed.users || [],
      projects: parsed.projects || [],
      tasks: parsed.tasks || [],
      work_logs: parsed.work_logs || [],
    };
  } catch {
    return { users: [], projects: [], tasks: [], work_logs: [] };
  }
}

function writeJsonDb(db) {
  const file = jsonDbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

const jsonStore = {
  async countUsers() {
    return readJsonDb().users.length;
  },
  async getUserByLogin(loginId) {
    return readJsonDb().users.find((u) => u.login_id === loginId) || null;
  },
  async createUser(loginId, passwordHash) {
    const db = readJsonDb();
    const user = { id: newId(), login_id: loginId, password_hash: passwordHash, created_at: nowIso() };
    db.users.push(user);
    writeJsonDb(db);
    return user;
  },

  async listProjects() {
    return readJsonDb().projects;
  },
  async getProject(id) {
    return readJsonDb().projects.find((p) => p.id === id) || null;
  },
  async createProject(data) {
    const db = readJsonDb();
    const project = {
      id: newId(),
      name: data.name,
      website: data.website || "",
      client: data.client || "",
      location: data.location || "",
      notes: data.notes || "",
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.projects.push(project);
    writeJsonDb(db);
    return project;
  },
  async updateProject(id, data) {
    const db = readJsonDb();
    const project = db.projects.find((p) => p.id === id);
    if (!project) return null;
    Object.assign(project, {
      name: data.name,
      website: data.website || "",
      client: data.client || "",
      location: data.location || "",
      notes: data.notes || "",
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return project;
  },
  async deleteProject(id) {
    const db = readJsonDb();
    const before = db.projects.length;
    db.projects = db.projects.filter((p) => p.id !== id);
    db.tasks = db.tasks.filter((t) => t.project_id !== id);
    db.work_logs = db.work_logs.filter((l) => l.project_id !== id);
    writeJsonDb(db);
    return db.projects.length < before;
  },

  async listTasks(projectId) {
    const tasks = readJsonDb().tasks;
    return projectId ? tasks.filter((t) => t.project_id === projectId) : tasks;
  },
  async getTask(id) {
    return readJsonDb().tasks.find((t) => t.id === id) || null;
  },
  async createTask(data) {
    const db = readJsonDb();
    const task = {
      id: newId(),
      project_id: data.project_id,
      title: data.title,
      category: data.category,
      status: data.status,
      priority: data.priority,
      due_date: data.due_date || null,
      notes: data.notes || "",
      link: data.link || "",
      created_at: nowIso(),
      updated_at: nowIso(),
      completed_at: data.status === "done" ? nowIso() : null,
    };
    db.tasks.push(task);
    writeJsonDb(db);
    return task;
  },
  async updateTask(id, data) {
    const db = readJsonDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) return null;
    Object.assign(task, {
      title: data.title,
      category: data.category,
      status: data.status,
      priority: data.priority,
      due_date: data.due_date || null,
      notes: data.notes || "",
      link: data.link || "",
      completed_at: data.completed_at || null,
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return task;
  },
  async deleteTask(id) {
    const db = readJsonDb();
    const before = db.tasks.length;
    db.tasks = db.tasks.filter((t) => t.id !== id);
    writeJsonDb(db);
    return db.tasks.length < before;
  },

  async listLogs(projectId) {
    const logs = readJsonDb().work_logs;
    const filtered = projectId ? logs.filter((l) => l.project_id === projectId) : logs;
    return [...filtered].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async getLog(id) {
    return readJsonDb().work_logs.find((l) => l.id === id) || null;
  },
  async createLog(data) {
    const db = readJsonDb();
    const log = {
      id: newId(),
      project_id: data.project_id,
      category: data.category,
      description: data.description,
      created_at: data.created_at || nowIso(),
      updated_at: nowIso(),
    };
    db.work_logs.push(log);
    writeJsonDb(db);
    return log;
  },
  async updateLog(id, data) {
    const db = readJsonDb();
    const log = db.work_logs.find((l) => l.id === id);
    if (!log) return null;
    Object.assign(log, {
      project_id: data.project_id,
      category: data.category,
      description: data.description,
      created_at: data.created_at || log.created_at,
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return log;
  },
  async deleteLog(id) {
    const db = readJsonDb();
    const before = db.work_logs.length;
    db.work_logs = db.work_logs.filter((l) => l.id !== id);
    writeJsonDb(db);
    return db.work_logs.length < before;
  },
};

export const store = useNeon ? neonStore : jsonStore;
export const storageMode = useNeon ? "neon" : "local-json";
