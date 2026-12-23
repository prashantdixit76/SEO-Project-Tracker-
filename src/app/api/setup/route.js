import { hashPassword, setSessionCookie } from "@/lib/auth";
import { store } from "@/lib/db";
import { json, error, readBody } from "@/lib/api";
import { normalizeEmail } from "@/lib/validate";

/** First-time setup: only works while no user exists in the DB. */
export async function POST(request) {
  if ((await store.countUsers()) > 0) {
    return error("Setup is already complete. Please log in.", 409);
  }
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email) return error("Please enter a valid email address.");
  if (password.length < 6) return error("Password must be at least 6 characters long.");

  const user = await store.createUser(email, hashPassword(password));
  await setSessionCookie(user);
  return json({ user: { email: user.email } }, 201);
}
