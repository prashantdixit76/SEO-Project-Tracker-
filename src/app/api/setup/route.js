import { hashPassword, setSessionCookie } from "@/lib/auth";
import { store } from "@/lib/db";
import { json, error, readBody, cleanString } from "@/lib/api";

/** First-time setup: only works while no user exists in the DB. */
export async function POST(request) {
  if ((await store.countUsers()) > 0) {
    return error("Setup already done hai. Login karo.", 409);
  }
  const body = await readBody(request);
  const loginId = cleanString(body.loginId, 100);
  const password = typeof body.password === "string" ? body.password : "";
  if (!loginId) return error("Login ID likho.");
  if (password.length < 6) return error("Password kam se kam 6 characters ka rakho.");

  const user = await store.createUser(loginId, hashPassword(password));
  await setSessionCookie(user);
  return json({ user: { loginId: user.login_id } }, 201);
}
