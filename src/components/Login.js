"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "./PasswordField";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState("loading"); // loading | setup | login | forgot
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reset") === "success") {
      setNotice("Your password has been reset successfully. Please log in with your new password.");
    }
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) router.replace("/");
        else setMode(data.hasUser ? "login" : "setup");
      })
      .catch(() => setMode("login"));
  }, [router]);

  function switchMode(next) {
    setMode(next);
    setError("");
    setNotice("");
    setPassword("");
    setConfirmPassword("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (mode === "setup" && password !== confirmPassword) {
      setError("The passwords do not match. Please check and try again.");
      return;
    }
    setBusy(true);
    try {
      const endpoint =
        mode === "setup" ? "/api/setup" : mode === "forgot" ? "/api/forgot-password" : "/api/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "forgot"
            ? { email: email.trim().toLowerCase() }
            : { email: email.trim().toLowerCase(), password }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      if (mode === "forgot") {
        setNotice(
          data.message ||
            "If an account exists for this email, a password reset link has been sent."
        );
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>SEO Project CRM</h1>
        {mode === "loading" && <p className="muted">Loading…</p>}
        {mode === "setup" && (
          <p className="muted">
            Set up your account with your <strong>email address and password</strong>. You will use
            these to log in, and the email will be used if you ever need to reset your password.
          </p>
        )}
        {mode === "login" && <p className="muted">Log in with your email address and password.</p>}
        {mode === "forgot" && (
          <p className="muted">
            Enter the email address you used to set up your account, and we will send you a link to
            reset your password.
          </p>
        )}

        {mode !== "loading" && (
          <form onSubmit={submit} style={{ marginTop: 16 }}>
            {notice && <div className="success-box">{notice}</div>}
            {error && <div className="error-box">{error}</div>}
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                autoFocus
                required
              />
            </label>
            {mode !== "forgot" && (
              <PasswordField
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "setup" ? "new-password" : "current-password"}
              />
            )}
            {mode === "setup" && (
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            )}
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "setup"
                  ? "Create account and open dashboard"
                  : mode === "forgot"
                    ? "Send password reset link"
                    : "Login"}
            </button>
            {mode === "login" && (
              <p className="small" style={{ marginTop: 14, textAlign: "center" }}>
                <button type="button" className="link-btn" onClick={() => switchMode("forgot")}>
                  Forgot password?
                </button>
              </p>
            )}
            {mode === "forgot" && (
              <p className="small" style={{ marginTop: 14, textAlign: "center" }}>
                <button type="button" className="link-btn" onClick={() => switchMode("login")}>
                  Back to login
                </button>
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
