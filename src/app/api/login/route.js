import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { store } from "@/lib/db";
import { json, error, readBody, cleanString } from "@/lib/api";

export async function POST(request) {
  const body = await readBody(request);
  const loginId = cleanString(body.loginId, 100);
  const password = typeof body.password === "string" ? body.password : "";
  if (!loginId || !password) return error("Please enter both your Login ID and password.");

  const user = await store.getUserByLogin(loginId);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return error("Incorrect Login ID or password.", 401);
  }
  await setSessionCookie(user);
  return json({ user: { loginId: user.login_id } });
}
