import crypto from "crypto";
import { store } from "@/lib/db";
import { json, readBody } from "@/lib/api";
import { normalizeEmail } from "@/lib/validate";
import { sendPasswordResetEmail } from "@/lib/email";

const GENERIC_MESSAGE =
  "If an account exists for this email, a password reset link has been sent.";
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FALLBACK_ORIGIN = "https://seo-project-tracker.vercel.app";

function requestOrigin(request) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") || "https";
    return `${proto}://${host}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return FALLBACK_ORIGIN;
  }
}

/**
 * Always returns the same generic success message, whether or not the
 * email belongs to the account, so account existence is never revealed.
 */
export async function POST(request) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);

  if (email) {
    try {
      const user = await store.getUserByEmail(email);
      if (user) {
        const token = crypto.randomBytes(32).toString("base64url");
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
        await store.createPasswordReset(user.id, tokenHash, expiresAt);
        const resetUrl = `${requestOrigin(request)}/reset-password?token=${encodeURIComponent(token)}`;
        await sendPasswordResetEmail(email, resetUrl);
      }
    } catch (err) {
      // Log server-side only; the client response stays generic.
      console.error("[forgot-password] Failed to process reset request:", err?.message || err);
    }
  }

  return json({ message: GENERIC_MESSAGE });
}
