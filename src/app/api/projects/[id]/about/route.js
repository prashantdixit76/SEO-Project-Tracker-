import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";

export async function GET(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  return json({ about: await store.getProjectAbout(id) });
}

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  const body = await readBody(request);
  const about = await store.upsertProjectAbout(id, {
    about_business: cleanString(body.about_business, 5000),
    notes: cleanString(body.notes, 5000),
    external_info: cleanString(body.external_info, 5000),
  });
  return json({ about });
}
