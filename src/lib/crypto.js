import crypto from "crypto";

/**
 * Encryption for stored project credentials (IDs & passwords).
 * AES-256-GCM with a key derived from SESSION_SECRET via HKDF.
 * Ciphertext format: v1:<iv b64>:<authTag b64>:<ciphertext b64>
 * Plaintext passwords are never stored or logged.
 */

function getKey() {
  let secret = process.env.SESSION_SECRET;
  if (!secret && process.env.DATABASE_URL) {
    // Same fallback as auth.js so encryption still works if SESSION_SECRET
    // was not set; production should always set SESSION_SECRET.
    secret = crypto
      .createHash("sha256")
      .update(`seo-crm:${process.env.DATABASE_URL}`)
      .digest("hex");
  }
  if (!secret) {
    // Local dev only. Stable per-process value would lose data on restart,
    // so use a fixed local-only secret (never used in production).
    secret = "seo-crm-local-dev-secret";
  }
  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      secret,
      "seo-project-tracker",
      "project-credentials-v1",
      32
    )
  );
}

export function encryptSecret(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plaintext), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    "v1",
    iv.toString("base64"),
    tag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptSecret(stored) {
  if (!stored || typeof stored !== "string") return "";
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return "";
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}
