import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validDateString } from "@/lib/validate";
import { decryptSecret } from "@/lib/crypto";

export async function GET(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const project = await store.getProject(id);
  if (!project) return error("Project not found.", 404);
  const [tasks, logs, links, about, credentials] = await Promise.all([
    store.listTasks(id),
    store.listLogs(id),
    store.listProjectLinks(id),
    store.getProjectAbout(id),
    store.listProjectCredentials(id),
  ]);
  return json({
    project,
    tasks,
    logs,
    links,
    about,
    credentials: credentials.map((c) => ({
      id: c.id,
      project_id: c.project_id,
      label: c.label,
      login_id: c.login_id,
      password: decryptSecret(c.password_encrypted),
      login_url: c.login_url,
      note: c.note,
      created_at: c.created_at,
      updated_at: c.updated_at,
    })),
  });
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
    assigned_date: validDateString(body.assigned_date),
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
