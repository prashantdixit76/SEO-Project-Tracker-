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
  for (const path of ["/api/categories", "/api/report?projectId=all"]) {
    const r = await call(path);
    check(`GET ${path} without login -> 401`, r.status === 401, `status=${r.status}`);
  }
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
    body: { name: "Test Dental Clinic", website: "https://example.com", client: "Test Client", location: "Mathura", notes: "smoke", assigned_date: "2026-12-01" },
  });
  projectId = data.project?.id;
  check("POST /api/projects with assigned date", status === 201 && Boolean(projectId) && data.project?.assigned_date === "2026-12-01", `status=${status} assigned=${data.project?.assigned_date}`);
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
    "GET /api/report (legacy month) has English report text",
    status === 200 &&
      data.text?.includes("SEO Work Report") &&
      data.text?.includes("Published 2 Google Business Profile posts") &&
      data.text?.includes("Tasks Completed") &&
      data.text?.includes("Project assigned on: 1 Dec 2026"),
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
  const rep = await call(`/api/report?projectId=${projectId}&from=${backDate}&to=${backDate}`);
  check("Backdated entry in its date-range report", rep.data.text?.includes("Backdated missed-day work entry") && rep.data.summary?.totalEntries === 1);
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


// 11c. Custom categories: add, dedupe, reuse in task + log
{
  const created = await call("/api/categories", { method: "POST", body: { name: "Local Citations" } });
  check("POST /api/categories creates custom category", created.status === 201 && created.data.category === "Local Citations", `status=${created.status}`);
  const dupe = await call("/api/categories", { method: "POST", body: { name: "local citations" } });
  check("Custom category deduped case-insensitively", dupe.data.category === "Local Citations" && dupe.data.created === false);
  const dupeDefault = await call("/api/categories", { method: "POST", body: { name: "content" } });
  check("Default category deduped", dupeDefault.data.category === "Content" && dupeDefault.data.created === false);
  const list = await call("/api/categories");
  check("GET /api/categories includes custom", list.data.categories?.includes("Local Citations") && list.data.categories?.includes("Other"));
  const task = await call("/api/tasks", { method: "POST", body: { project_id: projectId, title: "Submit 20 local citations", category: "Local Citations" } });
  check("Task accepts custom category", task.status === 201 && task.data.task?.category === "Local Citations", `status=${task.status} cat=${task.data.task?.category}`);
  const log = await call("/api/logs", { method: "POST", body: { project_id: projectId, category: "local citations", description: "Submitted citations on 10 directories" } });
  check("Work log accepts custom category (canonical name)", log.status === 201 && log.data.log?.category === "Local Citations", `status=${log.status} cat=${log.data.log?.category}`);
}

// 11d. Project sheets & links CRUD + URL validation
let linkId;
{
  const created = await call(`/api/projects/${projectId}/links`, {
    method: "POST",
    body: { title: "Keyword Ranking Sheet", url: "https://docs.google.com/spreadsheets/d/test", purpose: "Weekly ranking tracker" },
  });
  linkId = created.data.link?.id;
  check("POST project link", created.status === 201 && Boolean(linkId) && Boolean(created.data.link?.created_at), `status=${created.status}`);
  const bad = await call(`/api/projects/${projectId}/links`, {
    method: "POST",
    body: { title: "Bad", url: "javascript:alert(1)", purpose: "" },
  });
  check("Non-http link rejected -> 400", bad.status === 400, `status=${bad.status}`);
  const edited = await call(`/api/links/${linkId}`, {
    method: "PUT",
    body: { title: "Ranking Sheet (Updated)", url: "https://docs.google.com/spreadsheets/d/test2", purpose: "Updated purpose" },
  });
  check("PUT project link", edited.status === 200 && edited.data.link?.title === "Ranking Sheet (Updated)");
  const detail = await call(`/api/projects/${projectId}`);
  check("Project detail includes links", detail.data.links?.some((l) => l.id === linkId));
}

// 11e. About the project + credentials (encrypted at rest)
{
  const saved = await call(`/api/projects/${projectId}/about`, {
    method: "PUT",
    body: { about_business: "Dental clinic in Mathura", notes: "Focus on implants", external_info: "Competitor: SmileCare" },
  });
  check("PUT project about", saved.status === 200 && saved.data.about?.about_business === "Dental clinic in Mathura");
  const secret = "WpSecret!234";
  const cred = await call(`/api/projects/${projectId}/credentials`, {
    method: "POST",
    body: { label: "WordPress Admin", login_id: "admin@test.com", password: secret, login_url: "https://example.com/wp-admin", note: "Main site" },
  });
  const credId = cred.data.credential?.id;
  check("POST credential", cred.status === 201 && Boolean(credId), `status=${cred.status}`);
  check("Credential reveal returns original password", cred.data.credential?.password === secret);
  if (process.env.SMOKE_DB_PATH) {
    const fs = await import("fs");
    const raw = fs.readFileSync(process.env.SMOKE_DB_PATH, "utf8");
    check("Password NOT stored in plaintext", !raw.includes(secret));
    check("Password stored encrypted (v1: format)", raw.includes("v1:"));
  }
  const second = await call(`/api/projects/${projectId}/credentials`, {
    method: "POST",
    body: { label: "Google Business Profile", login_id: "gbp@test.com", password: "GbpSecret!567" },
  });
  check("Multiple credentials allowed", second.status === 201);
  const detail = await call(`/api/projects/${projectId}`);
  check(
    "Project detail includes about + credentials",
    detail.data.about?.notes === "Focus on implants" && detail.data.credentials?.length === 2
  );
  const edited = await call(`/api/credentials/${credId}`, {
    method: "PUT",
    body: { label: "WordPress Admin", login_id: "admin2@test.com", password: "NewSecret!890", password_changed: true, login_url: "https://example.com/wp-admin", note: "" },
  });
  check("PUT credential updates password", edited.status === 200 && edited.data.credential?.password === "NewSecret!890" && edited.data.credential?.login_id === "admin2@test.com");
  const removed = await call(`/api/credentials/${second.data.credential.id}`, { method: "DELETE" });
  check("DELETE credential", removed.status === 200);
  const removedLink = await call(`/api/links/${linkId}`, { method: "DELETE" });
  check("DELETE project link", removedLink.status === 200);
}

// 11f. Report: date range filtering, all projects, PDF/DOC generation
{
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const range = await call(`/api/report?projectId=${projectId}&from=${today}&to=${today}`);
  check(
    "Report date-range includes today's entries only",
    range.status === 200 && range.data.summary?.totalEntries >= 2 && range.data.from === today && range.data.to === today,
    `entries=${range.data.summary?.totalEntries}`
  );
  const empty = await call(`/api/report?projectId=${projectId}&from=2020-01-01&to=2020-01-31`);
  check("Report empty range", empty.status === 200 && empty.data.summary?.totalEntries === 0);
  const badRange = await call(`/api/report?projectId=${projectId}&from=${today}&to=2020-01-01`);
  check("Report from>to -> 400", badRange.status === 400, `status=${badRange.status}`);
  const all = await call(`/api/report?projectId=all&from=${today}&to=${today}`);
  check("Report all projects", all.status === 200 && all.data.isAll === true && all.data.title === "All Projects");

  const { buildReportPdf, buildReportDocHtml, reportFilename } = await import("../src/lib/reportExport.js");
  const doc = await buildReportPdf(range.data);
  const pdfBlob = doc.output("blob");
  check("PDF generation produces non-empty file", pdfBlob.size > 3000, `size=${pdfBlob.size}`);
  check("PDF filename format", /^Test-Dental-Clinic-SEO-Report-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.pdf$/.test(reportFilename(range.data, "pdf")), reportFilename(range.data, "pdf"));
  const html = buildReportDocHtml(range.data);
  check(
    "DOC generation has header, stats, bars, table",
    html.includes("SEO PROJECT TRACKER") && html.includes("Work Entries") &&
      html.includes("Work by Category") && html.includes("Date-wise Work Details") &&
      html.includes("Assigned on") === false && html.includes("Project assigned on")
  );
  const evil = buildReportDocHtml({
    ...range.data,
    title: "<script>alert(1)</script>",
    logs: [{ id: "x", created_at: new Date().toISOString(), category: "Content", description: "<img src=x onerror=alert(1)>", project_name: "" }],
  });
  check("DOC escapes user content", !evil.includes("<script>alert(1)") && !evil.includes("<img src=x"));
}

// 11g. Multi-line work entry: line breaks kept exactly as written everywhere
{
  const multi =
    "1. Completed content rewriting for three service pages:\n" +
    "   - Web Design Services\n" +
    "   - Web Application Development\n\n" +
    "2. Updated SEO meta titles and descriptions.\n" +
    "3. Submitted pages for indexing in Google Search Console.";
  const created = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "Content", description: multi },
  });
  check("Multi-line entry stored verbatim with line breaks", created.status === 201 && created.data.log?.description === multi,
    `status=${created.status} desc=${JSON.stringify(created.data.log?.description)}`);
  const list = await call(`/api/logs?projectId=${projectId}`);
  check("Multi-line entry returned verbatim in list", list.data.logs?.some((l) => l.description === multi));
  // Edit round-trip keeps breaks
  const edited = await call(`/api/logs/${created.data.log.id}`, {
    method: "PUT",
    body: { project_id: projectId, category: "Content", description: multi + "\n4. Shared the audit report." },
  });
  check("Edited multi-line entry keeps line breaks", edited.data.log?.description === multi + "\n4. Shared the audit report.");
  // Long pasted entry (>2000 chars) is not truncated
  const longText = ("Line of detailed work.\n").repeat(150).trim();
  const longLog = await call("/api/logs", {
    method: "POST",
    body: { project_id: projectId, category: "Content", description: longText },
  });
  check("Long pasted entry not truncated", longLog.status === 201 && longLog.data.log?.description === longText,
    `len=${longLog.data.log?.description?.length} expected=${longText.length}`);
  // Report copy text + DOC keep the breaks
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const rep = await call(`/api/report?projectId=${projectId}&from=${today}&to=${today}`);
  check("Report copy text keeps line breaks", rep.data.text?.includes("1. Completed content rewriting for three service pages:\n   - Web Design Services"));
  const { buildReportDocHtml, buildReportPdf } = await import("../src/lib/reportExport.js");
  const html = buildReportDocHtml(rep.data);
  check("DOC keeps line breaks as <br>", html.includes("three service pages:<br>   - Web Design Services<br>   - Web Application Development<br><br>2. Updated SEO meta titles"));
  const pdfDoc = await buildReportPdf(rep.data);
  check("PDF with multi-line entry generates", pdfDoc.output("blob").size > 3000);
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
