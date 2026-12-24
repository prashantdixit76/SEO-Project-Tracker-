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
    body: { loginId: "kartic-test", password: "test-password-123" },
  });
  check("POST /api/setup creates user", status === 201 && data.user?.loginId === "kartic-test", `status=${status}`);
  check("Session cookie set", cookie.startsWith("seo_crm_session="));
}

// 5. Setup blocked second time
{
  const { status } = await call("/api/setup", {
    method: "POST",
    body: { loginId: "dusra", password: "whatever-123" },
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

// 11b. Backdated work entry (missed day) + edit date + future rejected
{
  const istToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const shift = (ymd, days) => {
    const d = new Date(`${ymd}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const backDate = shift(istToday, -3);
  const { status, data } = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "Content", description: "Backdated missed-day work entry", work_date: backDate, work_time: "11:30" },
  });
  // 11:30 IST = 06:00 UTC
  check("POST /api/logs backdated date+time stored", status === 201 && data.log?.created_at === `${backDate}T06:00:00.000Z`, `status=${status} created_at=${data.log?.created_at}`);
  const backLogId = data.log?.id;
  const byDate = await call(`/api/logs?date=${backDate}`);
  check("Backdated entry groups under its date", byDate.data.logs?.some((l) => l.id === backLogId));
  const dash = await call("/api/dashboard");
  check("Backdated entry not in Today's Work", dash.data.stats?.todayLogs === 1, JSON.stringify(dash.data.stats));
  const rep = await call(`/api/report?projectId=${projectId}&month=${backDate.slice(0, 7)}`);
  check("Backdated entry in its month report", rep.data.text?.includes("Backdated missed-day work entry"));
  // Edit: move it to 2 days ago, 3:45 PM IST (= 10:15 UTC)
  const moveDate = shift(istToday, -2);
  const edited = await call(`/api/logs/${backLogId}`, {
    method: "PUT",
    body: { project_id: projectId, category: "Content", description: "Backdated missed-day work entry", work_date: moveDate, work_time: "15:45" },
  });
  check("PUT /api/logs edit moves date+time", edited.status === 200 && edited.data.log?.created_at === `${moveDate}T10:15:00.000Z`, `status=${edited.status} created_at=${edited.data.log?.created_at}`);
  const oldDateList = await call(`/api/logs?date=${backDate}`);
  check("Moved entry no longer under old date", !oldDateList.data.logs?.some((l) => l.id === backLogId));
  const future = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "Content", description: "Future work should be rejected", work_date: shift(istToday, 1), work_time: "10:00" },
  });
  check("Future work date -> 400", future.status === 400, `status=${future.status}`);
  const invalid = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "Content", description: "Invalid date should be rejected", work_date: "2026-02-31", work_time: "10:00" },
  });
  check("Invalid work date -> 400", invalid.status === 400, `status=${invalid.status}`);
}

// 12. Logout + wrong password + correct login
{
  await call("/api/logout", { method: "POST" });
  cookie = "";
  const wrong = await call("/api/login", { method: "POST", body: { loginId: "kartic-test", password: "wrong-password" } });
  check("Login with wrong password -> 401", wrong.status === 401, `status=${wrong.status}`);
  const right = await call("/api/login", { method: "POST", body: { loginId: "kartic-test", password: "test-password-123" } });
  check("Login with correct password", right.status === 200 && right.data.user?.loginId === "kartic-test");
  const home = await fetch(`${BASE}/`, { headers: { Cookie: cookie }, redirect: "manual" });
  check("GET / after login -> 200 dashboard", home.status === 200, `status=${home.status}`);
}

// 13. Email/forgot-password feature removed: routes must not exist
{
  const forgot = await call("/api/forgot-password", { method: "POST", body: { email: "kartic-test" } });
  check("POST /api/forgot-password -> 404", forgot.status === 404, `status=${forgot.status}`);
  const reset = await call("/api/reset-password", { method: "POST", body: { token: "x", password: "whatever-123" } });
  check("POST /api/reset-password -> 404", reset.status === 404, `status=${reset.status}`);
  const resetPage = await fetch(`${BASE}/reset-password`, { redirect: "manual" });
  check("GET /reset-password -> 404", resetPage.status === 404, `status=${resetPage.status}`);
}

console.log(failures === 0 ? "\nAll smoke tests passed ✓" : `\n${failures} smoke test(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
