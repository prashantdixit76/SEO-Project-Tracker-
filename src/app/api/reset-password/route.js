import crypto from "crypto";
import { hashPassword } from "@/lib/auth";
import { store } from "@/lib/db";
import { json, error, readBody } from "@/lib/api";

const INVALID_LINK =
  "This password reset link is invalid or has expired. Please request a new link from the login page.";

export async function POST(request) {
  const body = await readBody(request);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!token) return error(INVALID_LINK, 400);
  if (password.length < 6) return error("Password must be at least 6 characters long.");

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const reset = await store.getPasswordResetByHash(tokenHash);
  if (!reset || reset.used_at || new Date(reset.expires_at).getTime() < Date.now()) {
    return error(INVALID_LINK, 400);
  }

  const marked = await store.markPasswordResetUsed(reset.id);
  if (!marked) return error(INVALID_LINK, 400);

  await store.updateUserPassword(reset.user_id, hashPassword(password));
  return json({ message: "Your password has been reset successfully." });
}
