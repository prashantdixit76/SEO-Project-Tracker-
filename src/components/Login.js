"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState("loading"); // loading | setup | login
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) router.replace("/");
        else setMode(data.hasUser ? "login" : "setup");
      })
      .catch(() => setMode("login"));
  }, [router]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (mode === "setup" && password !== confirmPassword) {
      setError("Dono password match nahi ho rahe. Dobara check karo.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(mode === "setup" ? "/api/setup" : "/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Kuch galat ho gaya. Dobara try karo.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Dobara try karo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>SEO Project CRM</h1>
        {mode === "loading" && <p className="muted">Load ho raha hai…</p>}
        {mode === "setup" && (
          <p className="muted">
            Pehli baar apna <strong>Login ID aur Password</strong> set karo. Isi se aage login hoga,
            isliye yaad rakhna.
          </p>
        )}
        {mode === "login" && <p className="muted">Apne Login ID aur password se login karo.</p>}

        {mode !== "loading" && (
          <form onSubmit={submit} style={{ marginTop: 16 }}>
            {error && <div className="error-box">{error}</div>}
            <label className="field">
              <span>Login ID</span>
              <input
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "setup" ? "new-password" : "current-password"}
                required
              />
            </label>
            {mode === "setup" && (
              <label className="field">
                <span>Password dobara likho (confirm)</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </label>
            )}
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? "Ruko…" : mode === "setup" ? "Set karo aur Dashboard kholo" : "Login"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
