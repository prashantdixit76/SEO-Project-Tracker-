/**
 * Smoke test against a running server with a FRESH (empty) database.
 * Usage: BASE_URL=http://localhost:3000 node scripts/smoke.mjs
 */
const BASE = process.env.BASE_URL || "http://localhost:3000";
let cookie = "";
let failures = 0;

function check(name, condition, extra = "") {
  if (condition) {
    console.log(`  PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name} ${extra}`);
  }
}

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data, headers: res.headers };
}

console.log(`Smoke test against ${BASE}`);

// 1. Home redirects to login when logged out
{
  const res = await fetch(`${BASE}/`, { redirect: "manual" });
  check("GET / redirects to /login when logged out", [307, 308].includes(res.status) && (res.headers.get("location") || "").includes("/login"), `status=${res.status}`);
}

// 2. API protected
{
  const { status } = await call("/api/projects");
  check("GET /api/projects without login -> 401", status === 401, `status=${status}`);
}

// 3. First-time setup state
{
  const { data } = await call("/api/me");
  check("GET /api/me hasUser=false on fresh DB", data.hasUser === false && data.user === null, JSON.stringify(data));
}

// 4. Setup creates user + session
{
  const { status, data } = await call("/api/setup", {
    method: "POST",
    body: { email: "Kartic-Test@Example.com", password: "test-password-123" },
  });
  check("POST /api/setup creates user (email normalised)", status === 201 && data.user?.email === "kartic-test@example.com", `status=${status}`);
  check("Session cookie set", cookie.startsWith("seo_crm_session="));
}

// 5. Setup blocked second time
{
  const { status } = await call("/api/setup", {
    method: "POST",
    body: { email: "other@example.com", password: "whatever-123" },
  });
  check("POST /api/setup again -> 409", status === 409, `status=${status}`);
}

// 6. Add project
let projectId;
{
  const { status, data } = await call("/api/projects", {
    method: "POST",
    body: { name: "Test Dental Clinic", website: "https://example.com", client: "Test Client", location: "Mathura", notes: "smoke" },
  });
  projectId = data.project?.id;
  check("POST /api/projects", status === 201 && Boolean(projectId), `status=${status}`);
}

// 7. Add tasks
let taskId;
{
  const { status, data } = await call("/api/tasks", {
    method: "POST",
    body: { project_id: projectId, title: "Complete the website audit", category: "Website Audit", priority: "high" },
  });
  taskId = data.task?.id;
  check("POST /api/tasks (pending by default)", status === 201 && data.task?.status === "pending", `status=${status}`);
  const second = await call("/api/tasks", {
    method: "POST",
    body: { project_id: projectId, title: "GBP post publish", category: "GBP Post" },
  });
  check("POST /api/tasks second task", second.status === 201);
}

// 8. Status flow pending -> in_progress -> done
{
  const a = await call(`/api/tasks/${taskId}`, { method: "PUT", body: { status: "in_progress" } });
  check("Task -> in_progress", a.data.task?.status === "in_progress");
  const b = await call(`/api/tasks/${taskId}`, { method: "PUT", body: { status: "done" } });
  check("Task -> done with completed_at", b.data.task?.status === "done" && Boolean(b.data.task?.completed_at));
}

// 9. Work log with auto timestamp
{
  const { status, data } = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "GBP Post", description: "Published 2 Google Business Profile posts" },
  });
  check("POST /api/logs auto date-time", status === 201 && Boolean(data.log?.created_at), `status=${status}`);
  const list = await call(`/api/logs?projectId=${projectId}`);
  check("GET /api/logs?projectId", list.data.logs?.length === 1);
}

// 10. Dashboard
{
  const { status, data } = await call("/api/dashboard");
  check(
    "GET /api/dashboard counts + today logs",
    status === 200 && data.stats?.projects === 1 && data.stats?.done === 1 && data.stats?.todayLogs === 1,
    JSON.stringify(data.stats)
  );
}

// 11. Monthly report
{
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date());
  const { status, data } = await call(`/api/report?projectId=${projectId}&month=${month}`);
  check(
    "GET /api/report has English report text",
    status === 200 &&
      data.text?.includes("Monthly SEO Work Report") &&
      data.text?.includes("Published 2 Google Business Profile posts") &&
      data.text?.includes("Tasks Completed"),
    `status=${status}`
  );
}

// 12. Logout + wrong password + correct login
{
  await call("/api/logout", { method: "POST" });
  cookie = "";
  const wrong = await call("/api/login", { method: "POST", body: { email: "kartic-test@example.com", password: "wrong-password" } });
  check("Login with wrong password -> 401", wrong.status === 401, `status=${wrong.status}`);
  const right = await call("/api/login", { method: "POST", body: { email: "kartic-test@example.com", password: "test-password-123" } });
  check("Login with correct password", right.status === 200 && right.data.user?.email === "kartic-test@example.com");
  const home = await fetch(`${BASE}/`, { headers: { Cookie: cookie }, redirect: "manual" });
  check("GET / after login -> 200 dashboard", home.status === 200, `status=${home.status}`);
}

// 13. Forgot password (generic response, token row created, no token leaked)
//     + reset password + login with new password, old password rejected.
//     Only the token HASH is stored, so the smoke test inserts its own
//     known-token reset row into the local JSON DB to exercise /api/reset-password.
{
  const fs = await import("fs");
  const crypto = await import("crypto");
  const dbPath = process.env.LOCAL_DB_PATH;
  check("LOCAL_DB_PATH set for reset smoke test", Boolean(dbPath));

  const unknown = await call("/api/forgot-password", { method: "POST", body: { email: "nobody@example.com" } });
  check("Forgot password (unknown email) -> generic message",
    unknown.status === 200 && unknown.data.message?.includes("If an account exists"), `status=${unknown.status}`);

  const known = await call("/api/forgot-password", { method: "POST", body: { email: "kartic-test@example.com" } });
  check("Forgot password (known email) -> same generic message, no token leaked",
    known.status === 200 && known.data.message === unknown.data.message && !JSON.stringify(known.data).includes("token"));

  const db = JSON.parse(fs.readFileSync(dbPath, "utf8"));
  const resets = db.password_resets || [];
  check("Reset token hash stored in DB (hash only, unused, future expiry)",
    resets.length === 1 && /^[0-9a-f]{64}$/.test(resets[0].token_hash) && !resets[0].used_at &&
    new Date(resets[0].expires_at).getTime() > Date.now());

  // Insert a reset row for a token the test knows, then reset via the API.
  const knownToken = crypto.randomBytes(32).toString("base64url");
  db.password_resets.push({
    id: crypto.randomUUID(),
    user_id: db.users[0].id,
    token_hash: crypto.createHash("sha256").update(knownToken).digest("hex"),
    expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    used_at: null,
    created_at: new Date().toISOString(),
  });
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

  const badReset = await call("/api/reset-password", { method: "POST", body: { token: "invalid-token", password: "new-password-456" } });
  check("Reset with invalid token -> 400", badReset.status === 400, `status=${badReset.status}`);

  const reset = await call("/api/reset-password", { method: "POST", body: { token: knownToken, password: "new-password-456" } });
  check("Reset password with valid token", reset.status === 200, `status=${reset.status}`);

  const reuse = await call("/api/reset-password", { method: "POST", body: { token: knownToken, password: "another-password-789" } });
  check("Reset token cannot be reused -> 400", reuse.status === 400, `status=${reuse.status}`);

  await call("/api/logout", { method: "POST" });
  cookie = "";
  const oldLogin = await call("/api/login", { method: "POST", body: { email: "kartic-test@example.com", password: "test-password-123" } });
  check("Login with old password after reset -> 401", oldLogin.status === 401, `status=${oldLogin.status}`);
  const newLogin = await call("/api/login", { method: "POST", body: { email: "kartic-test@example.com", password: "new-password-456" } });
  check("Login with new password after reset", newLogin.status === 200, `status=${newLogin.status}`);
}

console.log(failures === 0 ? "\nAll smoke tests passed ✓" : `\n${failures} smoke test(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
