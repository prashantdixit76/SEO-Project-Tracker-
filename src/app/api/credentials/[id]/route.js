import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validHttpUrl } from "@/lib/validate";
import { encryptSecret } from "@/lib/crypto";
import { presentCredential } from "@/lib/present";

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const existing = await store.getProjectCredential(id);
  if (!existing) return error("Credential not found.", 404);
  const body = await readBody(request);
  const label = cleanString(body.label ?? existing.label, 200);
  if (!label) return error("Please enter a label, for example WordPress Admin.");
  const loginUrl = body.login_url ? validHttpUrl(body.login_url) : "";
  if (loginUrl === null) {
    return error("Please enter a valid login link starting with http:// or https://");
  }
  // Password: only re-encrypt when a new one is sent; empty string clears it
  // only when explicitly sent as "" with password_changed flag from the UI.
  let passwordEncrypted = existing.password_encrypted;
  if (typeof body.password === "string" && body.password_changed) {
    passwordEncrypted = body.password ? encryptSecret(body.password.slice(0, 500)) : "";
  }
  const credential = await store.updateProjectCredential(id, {
    label,
    login_id: cleanString(body.login_id ?? existing.login_id, 300),
    password_encrypted: passwordEncrypted,
    login_url: loginUrl || "",
    note: cleanString(body.note ?? existing.note, 1000),
  });
  return json({ credential: presentCredential(credential) });
}

export async function DELETE(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const deleted = await store.deleteProjectCredential(id);
  if (!deleted) return error("Credential not found.", 404);
  return json({ ok: true });
}
