import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validHttpUrl } from "@/lib/validate";
import { encryptSecret } from "@/lib/crypto";
import { presentCredential } from "@/lib/present";

export async function GET(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  const credentials = await store.listProjectCredentials(id);
  return json({ credentials: credentials.map(presentCredential) });
}

export async function POST(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  if (!(await store.getProject(id))) return error("Project not found.", 404);
  const body = await readBody(request);
  const label = cleanString(body.label, 200);
  if (!label) return error("Please enter a label, for example WordPress Admin.");
  const loginUrl = body.login_url ? validHttpUrl(body.login_url) : "";
  if (loginUrl === null) {
    return error("Please enter a valid login link starting with http:// or https://");
  }
  const password = typeof body.password === "string" ? body.password.slice(0, 500) : "";
  const credential = await store.createProjectCredential({
    project_id: id,
    label,
    login_id: cleanString(body.login_id, 300),
    password_encrypted: password ? encryptSecret(password) : "",
    login_url: loginUrl || "",
    note: cleanString(body.note, 1000),
  });
  return json({ credential: presentCredential(credential) }, 201);
}
