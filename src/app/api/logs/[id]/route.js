import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { parseWorkDateTime } from "@/lib/util";
import { resolveCategory } from "@/lib/validate";

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const existing = await store.getLog(id);
  if (!existing) return error("Work log entry not found.", 404);
  const body = await readBody(request);
  const description = cleanString(body.description ?? existing.description, 10000);
  if (!description) return error("Please describe the work completed.");
  const projectId = cleanString(body.project_id ?? existing.project_id, 100);
  if (!(await store.getProject(projectId))) return error("Please select a project.", 400);
  const category = (await resolveCategory(body.category)) || existing.category;
  let createdAt = existing.created_at;
  if (body.work_date || body.work_time) {
    const parsed = parseWorkDateTime(body.work_date, body.work_time);
    if (parsed.error) return error(parsed.error, 400);
    createdAt = parsed.iso;
  }
  const log = await store.updateLog(id, { project_id: projectId, category, description, created_at: createdAt });
  return json({ log });
}

export async function DELETE(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const deleted = await store.deleteLog(id);
  if (!deleted) return error("Work log entry not found.", 404);
  return json({ ok: true });
}
