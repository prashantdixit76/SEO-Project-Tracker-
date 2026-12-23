"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "./PasswordField";

export default function ResetPassword() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("token") || "";
    setToken(value);
    if (!value) {
      setError("This password reset link is invalid. Please request a new link.");
    }
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("The passwords do not match. Please check and try again.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      router.replace("/login?reset=success");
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
        <h1>Reset your password</h1>
        <p className="muted">Choose a new password for your SEO Project CRM account.</p>
        <form onSubmit={submit} style={{ marginTop: 16 }}>
          {error && <div className="error-box">{error}</div>}
          <PasswordField
            label="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            autoFocus
          />
          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
          <button className="btn btn-primary btn-block" type="submit" disabled={busy || !token}>
            {busy ? "Please wait…" : "Reset password"}
          </button>
          <p className="small" style={{ marginTop: 14, textAlign: "center" }}>
            <a href="/login">Back to login</a>
          </p>
        </form>
      </div>
    </div>
  );
}
