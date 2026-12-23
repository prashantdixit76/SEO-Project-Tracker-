import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { store } from "@/lib/db";
import { json, error, readBody } from "@/lib/api";
import { normalizeEmail } from "@/lib/validate";

export async function POST(request) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return error("Please enter both your email address and password.");

  const user = await store.getUserByEmail(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return error("Incorrect email address or password.", 401);
  }
  await setSessionCookie(user);
  return json({ user: { email: user.email } });
}
