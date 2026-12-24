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
      // Assigned date (when the project was assigned to Kartic).
      await sql`ALTER TABLE projects ADD COLUMN IF NOT EXISTS assigned_date TEXT`;
      await sql`CREATE TABLE IF NOT EXISTS custom_categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        name_lower TEXT UNIQUE NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS project_links (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        purpose TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS project_about (
        project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
        about_business TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        external_info TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS project_credentials (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        login_id TEXT NOT NULL DEFAULT '',
        password_encrypted TEXT NOT NULL DEFAULT '',
        login_url TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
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
      INSERT INTO projects (id, name, website, client, location, notes, assigned_date)
      VALUES (${newId()}, ${data.name}, ${data.website || ""}, ${data.client || ""},
              ${data.location || ""}, ${data.notes || ""}, ${data.assigned_date || null})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateProject(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE projects SET name = ${data.name}, website = ${data.website || ""},
        client = ${data.client || ""}, location = ${data.location || ""},
        notes = ${data.notes || ""}, assigned_date = ${data.assigned_date || null},
        updated_at = now()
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

  /* ----- custom categories ----- */
  async listCustomCategories() {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM custom_categories ORDER BY created_at ASC`;
    return rows.map(normalizeRow);
  },
  async createCustomCategory(name) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO custom_categories (id, name, name_lower)
      VALUES (${newId()}, ${name}, ${name.toLowerCase()})
      ON CONFLICT (name_lower) DO NOTHING
      RETURNING *`;
    if (rows[0]) return normalizeRow(rows[0]);
    const existing = await sql`
      SELECT * FROM custom_categories WHERE name_lower = ${name.toLowerCase()} LIMIT 1`;
    return existing[0] ? normalizeRow(existing[0]) : null;
  },

  /* ----- project sheets & links ----- */
  async listProjectLinks(projectId) {
    const sql = await getSql();
    const rows = await sql`
      SELECT * FROM project_links WHERE project_id = ${projectId}
      ORDER BY created_at ASC`;
    return rows.map(normalizeRow);
  },
  async getProjectLink(id) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM project_links WHERE id = ${id} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createProjectLink(data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO project_links (id, project_id, title, url, purpose)
      VALUES (${newId()}, ${data.project_id}, ${data.title}, ${data.url}, ${data.purpose || ""})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateProjectLink(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE project_links SET title = ${data.title}, url = ${data.url},
        purpose = ${data.purpose || ""}, updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async deleteProjectLink(id) {
    const sql = await getSql();
    const rows = await sql`DELETE FROM project_links WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  },

  /* ----- about the project ----- */
  async getProjectAbout(projectId) {
    const sql = await getSql();
    const rows = await sql`
      SELECT * FROM project_about WHERE project_id = ${projectId} LIMIT 1`;
    return rows[0]
      ? normalizeRow(rows[0])
      : { project_id: projectId, about_business: "", notes: "", external_info: "" };
  },
  async upsertProjectAbout(projectId, data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO project_about (project_id, about_business, notes, external_info, updated_at)
      VALUES (${projectId}, ${data.about_business || ""}, ${data.notes || ""},
              ${data.external_info || ""}, now())
      ON CONFLICT (project_id) DO UPDATE SET
        about_business = EXCLUDED.about_business,
        notes = EXCLUDED.notes,
        external_info = EXCLUDED.external_info,
        updated_at = now()
      RETURNING *`;
    return normalizeRow(rows[0]);
  },

  /* ----- project credentials (password stored encrypted) ----- */
  async listProjectCredentials(projectId) {
    const sql = await getSql();
    const rows = await sql`
      SELECT * FROM project_credentials WHERE project_id = ${projectId}
      ORDER BY created_at ASC`;
    return rows.map(normalizeRow);
  },
  async getProjectCredential(id) {
    const sql = await getSql();
    const rows = await sql`SELECT * FROM project_credentials WHERE id = ${id} LIMIT 1`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async createProjectCredential(data) {
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO project_credentials
        (id, project_id, label, login_id, password_encrypted, login_url, note)
      VALUES (${newId()}, ${data.project_id}, ${data.label}, ${data.login_id || ""},
              ${data.password_encrypted || ""}, ${data.login_url || ""}, ${data.note || ""})
      RETURNING *`;
    return normalizeRow(rows[0]);
  },
  async updateProjectCredential(id, data) {
    const sql = await getSql();
    const rows = await sql`
      UPDATE project_credentials SET label = ${data.label},
        login_id = ${data.login_id || ""},
        password_encrypted = ${data.password_encrypted || ""},
        login_url = ${data.login_url || ""}, note = ${data.note || ""},
        updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return rows[0] ? normalizeRow(rows[0]) : null;
  },
  async deleteProjectCredential(id) {
    const sql = await getSql();
    const rows = await sql`DELETE FROM project_credentials WHERE id = ${id} RETURNING id`;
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
      custom_categories: parsed.custom_categories || [],
      project_links: parsed.project_links || [],
      project_about: parsed.project_about || [],
      project_credentials: parsed.project_credentials || [],
    };
  } catch {
    return {
      users: [],
      projects: [],
      tasks: [],
      work_logs: [],
      custom_categories: [],
      project_links: [],
      project_about: [],
      project_credentials: [],
    };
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
      assigned_date: data.assigned_date || null,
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
      assigned_date: data.assigned_date || null,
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
    db.project_links = db.project_links.filter((l) => l.project_id !== id);
    db.project_about = db.project_about.filter((a) => a.project_id !== id);
    db.project_credentials = db.project_credentials.filter((c) => c.project_id !== id);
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

  /* ----- custom categories ----- */
  async listCustomCategories() {
    return readJsonDb().custom_categories;
  },
  async createCustomCategory(name) {
    const db = readJsonDb();
    const lower = name.toLowerCase();
    const existing = db.custom_categories.find((c) => c.name_lower === lower);
    if (existing) return existing;
    const category = { id: newId(), name, name_lower: lower, created_at: nowIso() };
    db.custom_categories.push(category);
    writeJsonDb(db);
    return category;
  },

  /* ----- project sheets & links ----- */
  async listProjectLinks(projectId) {
    return readJsonDb().project_links.filter((l) => l.project_id === projectId);
  },
  async getProjectLink(id) {
    return readJsonDb().project_links.find((l) => l.id === id) || null;
  },
  async createProjectLink(data) {
    const db = readJsonDb();
    const link = {
      id: newId(),
      project_id: data.project_id,
      title: data.title,
      url: data.url,
      purpose: data.purpose || "",
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.project_links.push(link);
    writeJsonDb(db);
    return link;
  },
  async updateProjectLink(id, data) {
    const db = readJsonDb();
    const link = db.project_links.find((l) => l.id === id);
    if (!link) return null;
    Object.assign(link, {
      title: data.title,
      url: data.url,
      purpose: data.purpose || "",
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return link;
  },
  async deleteProjectLink(id) {
    const db = readJsonDb();
    const before = db.project_links.length;
    db.project_links = db.project_links.filter((l) => l.id !== id);
    writeJsonDb(db);
    return db.project_links.length < before;
  },

  /* ----- about the project ----- */
  async getProjectAbout(projectId) {
    return (
      readJsonDb().project_about.find((a) => a.project_id === projectId) || {
        project_id: projectId,
        about_business: "",
        notes: "",
        external_info: "",
      }
    );
  },
  async upsertProjectAbout(projectId, data) {
    const db = readJsonDb();
    let about = db.project_about.find((a) => a.project_id === projectId);
    if (!about) {
      about = { project_id: projectId };
      db.project_about.push(about);
    }
    Object.assign(about, {
      about_business: data.about_business || "",
      notes: data.notes || "",
      external_info: data.external_info || "",
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return about;
  },

  /* ----- project credentials (password stored encrypted) ----- */
  async listProjectCredentials(projectId) {
    return readJsonDb().project_credentials.filter((c) => c.project_id === projectId);
  },
  async getProjectCredential(id) {
    return readJsonDb().project_credentials.find((c) => c.id === id) || null;
  },
  async createProjectCredential(data) {
    const db = readJsonDb();
    const credential = {
      id: newId(),
      project_id: data.project_id,
      label: data.label,
      login_id: data.login_id || "",
      password_encrypted: data.password_encrypted || "",
      login_url: data.login_url || "",
      note: data.note || "",
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.project_credentials.push(credential);
    writeJsonDb(db);
    return credential;
  },
  async updateProjectCredential(id, data) {
    const db = readJsonDb();
    const credential = db.project_credentials.find((c) => c.id === id);
    if (!credential) return null;
    Object.assign(credential, {
      label: data.label,
      login_id: data.login_id || "",
      password_encrypted: data.password_encrypted || "",
      login_url: data.login_url || "",
      note: data.note || "",
      updated_at: nowIso(),
    });
    writeJsonDb(db);
    return credential;
  },
  async deleteProjectCredential(id) {
    const db = readJsonDb();
    const before = db.project_credentials.length;
    db.project_credentials = db.project_credentials.filter((c) => c.id !== id);
    writeJsonDb(db);
    return db.project_credentials.length < before;
  },
};

export const store = useNeon ? neonStore : jsonStore;
export const storageMode = useNeon ? "neon" : "local-json";
