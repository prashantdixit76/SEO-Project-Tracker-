"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "./PasswordField";
import {
  LogoMark,
  BriefcaseIcon,
  ClipboardIcon,
  ChartIcon,
  TargetIcon,
  ShieldIcon,
  AlertIcon,
} from "./icons";

const FEATURES = [
  {
    Icon: BriefcaseIcon,
    title: "Projects & tasks",
    text: "Every client project with pending, in-progress and approved tasks in one place.",
  },
  {
    Icon: ClipboardIcon,
    title: "Daily work log",
    text: "Record each day's work with automatic date and time, project by project.",
  },
  {
    Icon: ChartIcon,
    title: "Monthly reports",
    text: "Generate a clean month-end report for any project in a single click.",
  },
  {
    Icon: TargetIcon,
    title: "Progress at a glance",
    text: "Completion, overdue tasks and today's work — visible the moment you log in.",
  },
];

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
      setError("The passwords do not match. Please check and try again.");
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
        setError(data.error || "Something went wrong. Please try again.");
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
      {/* ------- brand panel (desktop) ------- */}
      <aside className="login-brand">
        <div className="login-brand-top">
          <LogoMark size={44} />
          <div>
            <div className="brand-name">SEO Project Tracker</div>
            <div className="brand-sub">Personal SEO workspace</div>
          </div>
        </div>

        <div className="login-brand-hero">
          <h2>Every SEO project, task and workday — organised.</h2>
          <p>
            One professional workspace to plan client work, track progress and
            produce monthly reports without the spreadsheet chaos.
          </p>
          <ul className="login-features">
            {FEATURES.map(({ Icon, title, text }) => (
              <li key={title}>
                <span className="feature-icon">
                  <Icon size={20} />
                </span>
                <div>
                  <div className="f-title">{title}</div>
                  <div className="f-text">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="login-brand-foot">
          <ShieldIcon size={15} />
          Private workspace — your data stays protected behind your login.
        </div>
      </aside>

      {/* ------- form panel ------- */}
      <main className="login-panel">
        <div className="login-mobile-brand">
          <LogoMark size={52} />
          <div className="brand-name">SEO Project Tracker</div>
          <div className="brand-sub">
            Projects, tasks, daily work log and monthly reports — in one place.
          </div>
        </div>

        <div className="login-form-wrap">
          {mode === "loading" && (
            <div className="loading" style={{ padding: "36px 0" }}>
              <div className="spinner" aria-hidden="true" />
              <span>Loading your workspace…</span>
            </div>
          )}

          {mode === "setup" && (
            <>
              <h1>Set up your account</h1>
              <p className="login-sub">
                Create your <strong>Login ID and password</strong> to get
                started. You will use these every time you log in, so please
                keep them safe.
              </p>
            </>
          )}
          {mode === "login" && (
            <>
              <h1>Welcome back</h1>
              <p className="login-sub">
                Log in with your Login ID and password to open your dashboard.
              </p>
            </>
          )}

          {mode !== "loading" && (
            <form onSubmit={submit}>
              {error && (
                <div className="error-box" role="alert">
                  <AlertIcon size={17} />
                  <span>{error}</span>
                </div>
              )}
              <label className="field">
                <span>Login ID</span>
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your Login ID"
                  autoFocus
                  required
                />
              </label>
              <PasswordField
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "setup" ? "new-password" : "current-password"}
                placeholder={mode === "setup" ? "Create a password" : "Enter your password"}
              />
              {mode === "setup" && (
                <PasswordField
                  label="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                />
              )}
              <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : mode === "setup"
                    ? "Create account and open dashboard"
                    : "Log in to dashboard"}
              </button>
            </form>
          )}

          <div className="login-secure">
            <ShieldIcon size={15} />
            Secure login — only you can access this workspace.
          </div>
        </div>
      </main>
    </div>
  );
}
