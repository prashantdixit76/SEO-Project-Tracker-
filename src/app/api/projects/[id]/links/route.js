import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validHttpUrl } from "@/lib/validate";

export async function GET(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  return json({ links: await store.listProjectLinks(id) });
}

export async function POST(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  const body = await readBody(request);
  const title = cleanString(body.title, 200);
  if (!title) return error("Please enter a title for this link.");
  const url = validHttpUrl(body.url);
  if (!url) return error("Please enter a valid link starting with http:// or https://");
  const link = await store.createProjectLink({
    project_id: id,
    title,
    url,
    purpose: cleanString(body.purpose, 500),
  });
  return json({ link }, 201);
}
