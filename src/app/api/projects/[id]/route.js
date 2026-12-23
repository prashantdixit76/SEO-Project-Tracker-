import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";

export async function GET(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const project = await store.getProject(id);
  if (!project) return error("Project not found.", 404);
  const [tasks, logs] = await Promise.all([store.listTasks(id), store.listLogs(id)]);
  return json({ project, tasks, logs });
}

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const body = await readBody(request);
  const name = cleanString(body.name, 200);
  if (!name) return error("Please enter the project name.");
  const project = await store.updateProject(id, {
    name,
    website: cleanString(body.website, 300),
    client: cleanString(body.client, 200),
    location: cleanString(body.location, 200),
    notes: cleanString(body.notes),
  });
  if (!project) return error("Project not found.", 404);
  return json({ project });
}

export async function DELETE(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const deleted = await store.deleteProject(id);
  if (!deleted) return error("Project not found.", 404);
  return json({ ok: true });
}
