/**
 * Transactional email via the Resend API (https://resend.com).
 *
 * Requires RESEND_API_KEY in the environment. EMAIL_FROM is optional and
 * defaults to Resend's shared onboarding sender, which works without a
 * verified domain (it can only deliver to the Resend account owner's email
 * until a domain is verified — see README).
 *
 * Returns true if the email was sent, false if sending is not configured
 * or failed. Never throws: callers must not leak account existence or
 * configuration details to the client.
 */
export async function sendPasswordResetEmail(toEmail, resetUrl) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      "[email] RESEND_API_KEY is not set; password reset email was not sent. " +
        "Connect Resend on Vercel and set RESEND_API_KEY (see README)."
    );
    return false;
  }
  const from = process.env.EMAIL_FROM || "SEO Project CRM <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: "Reset your SEO Project CRM password",
        text: [
          "Hello,",
          "",
          "We received a request to reset the password for your SEO Project CRM account.",
          "",
          "Please open the link below to choose a new password. The link is valid for 30 minutes and can be used only once.",
          "",
          resetUrl,
          "",
          "If you did not request a password reset, you can safely ignore this email. Your password will not change.",
          "",
          "SEO Project CRM",
        ].join("\n"),
        html: [
          "<p>Hello,</p>",
          "<p>We received a request to reset the password for your SEO Project CRM account.</p>",
          "<p>Please use the button below to choose a new password. The link is valid for 30 minutes and can be used only once.</p>",
          `<p><a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#0f766e;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600;">Reset your password</a></p>`,
          `<p>If the button does not work, copy and paste this link into your browser:<br><a href="${resetUrl}">${resetUrl}</a></p>`,
          "<p>If you did not request a password reset, you can safely ignore this email. Your password will not change.</p>",
          "<p>SEO Project CRM</p>",
        ].join("\n"),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[email] Resend API error ${res.status}: ${detail.slice(0, 300)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] Failed to send password reset email:", err?.message || err);
    return false;
  }
}
