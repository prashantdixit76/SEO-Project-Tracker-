import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "seo_crm_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/* ---------- password hashing (scrypt, salted; never plaintext) ---------- */

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

/* ---------- session token (HMAC-signed, httpOnly cookie) ---------- */

let processSecret = null;

function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  // Fallback handling (documented in README): SESSION_SECRET should always be
  // set in production. If it is missing, derive a stable secret from the
  // (private) DATABASE_URL so sessions still work and are not forgeable from
  // public information. Locally, fall back to a per-process random secret.
  if (process.env.DATABASE_URL) {
    console.warn("[auth] SESSION_SECRET is not set; deriving session secret from DATABASE_URL. Please set SESSION_SECRET.");
    return crypto.createHash("sha256").update(`seo-crm:${process.env.DATABASE_URL}`).digest("hex");
  }
  if (!processSecret) {
    processSecret = crypto.randomBytes(32).toString("hex");
    console.warn("[auth] SESSION_SECRET is not set; using a temporary local secret. Sessions reset on restart.");
  }
  return processSecret;
}

function sign(payloadB64) {
  return crypto.createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

export function createSessionToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, email: user.email || user.login_id, loginId: user.email || user.login_id, exp: Date.now() + SESSION_MAX_AGE * 1000 })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");
  const expected = sign(payload);
  const a = Buffer.from(signature || "");
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user) {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/** Returns { uid, email, loginId } for the logged-in user, or null. */
export async function getSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}
