import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { istDateString, parseWorkDateTime } from "@/lib/util";
import { resolveCategory } from "@/lib/validate";

export async function GET(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const params = new URL(request.url).searchParams;
  const projectId = params.get("projectId");
  const date = params.get("date"); // YYYY-MM-DD (IST)
  const search = (params.get("search") || "").toLowerCase();
  let logs = await store.listLogs(projectId || undefined);
  if (date) logs = logs.filter((l) => istDateString(l.created_at) === date);
  if (search) {
    logs = logs.filter(
      (l) =>
        l.description.toLowerCase().includes(search) ||
        l.category.toLowerCase().includes(search)
    );
  }
  return json({ logs });
}

export async function POST(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const body = await readBody(request);
  const description = cleanString(body.description, 10000);
  if (!description) return error("Please describe the work completed.");
  const projectId = cleanString(body.project_id, 100);
  if (!projectId || !(await store.getProject(projectId))) return error("Please select a project.", 400);
  const category = (await resolveCategory(body.category)) || "Other";
  // Optional chosen work date/time (Asia/Kolkata) for adding a missed day's
  // work; defaults to now when not sent.
  let createdAt;
  if (body.work_date || body.work_time) {
    const parsed = parseWorkDateTime(body.work_date, body.work_time);
    if (parsed.error) return error(parsed.error, 400);
    createdAt = parsed.iso;
  }
  const log = await store.createLog({ project_id: projectId, category, description, created_at: createdAt });
  return json({ log }, 201);
}
