import { decryptSecret } from "./crypto";

/** Credential as sent to the logged-in owner (password decrypted for reveal). */
export function presentCredential(c) {
  return {
    id: c.id,
    project_id: c.project_id,
    label: c.label,
    login_id: c.login_id,
    password: decryptSecret(c.password_encrypted),
    login_url: c.login_url,
    note: c.note,
    created_at: c.created_at,
    updated_at: c.updated_at,
  };
}
