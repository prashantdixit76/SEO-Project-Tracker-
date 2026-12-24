import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validHttpUrl } from "@/lib/validate";

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProjectLink(id))) return error("Link not found.", 404);
  const body = await readBody(request);
  const title = cleanString(body.title, 200);
  if (!title) return error("Please enter a title for this link.");
  const url = validHttpUrl(body.url);
  if (!url) return error("Please enter a valid link starting with http:// or https://");
  const link = await store.updateProjectLink(id, {
    title,
    url,
    purpose: cleanString(body.purpose, 500),
  });
  return json({ link });
}

export async function DELETE(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const deleted = await store.deleteProjectLink(id);
  if (!deleted) return error("Link not found.", 404);
  return json({ ok: true });
}
