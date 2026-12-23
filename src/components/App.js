"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Modal } from "./ui";
import { LogForm } from "./forms";
import Dashboard from "./Dashboard";
import { ProjectList, ProjectDetail } from "./Projects";
import WorkLog from "./WorkLog";
import Report from "./Report";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: "🏠" },
  { key: "projects", label: "Projects", icon: "📁" },
  { key: "logs", label: "Work Log", icon: "📝" },
  { key: "report", label: "Monthly Report", icon: "📊" },
];

const TITLES = {
  dashboard: ["Dashboard", "All your projects and today's work at a glance"],
  projects: ["Projects", "Manage your SEO projects here"],
  project: ["Project", "Tasks and work history"],
  logs: ["Daily Work Log", "What you worked on, on which project, and on which day"],
  report: ["Monthly Report", "Your month-end report in one click"],
};

export default function App({ loginId }) {
  const router = useRouter();
  const [view, setView] = useState({ name: "dashboard" });
  const [projects, setProjects] = useState([]);
  const [toast, setToast] = useState("");
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  const reloadProjects = useCallback(async () => {
    try {
      const data = await api("/api/projects");
      setProjects(data.projects);
    } catch {
      /* 401 handled in api() */
    }
  }, []);

  useEffect(() => {
    reloadProjects();
  }, [reloadProjects]);

  async function logout() {
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  function openProject(projectId) {
    setView({ name: "project", projectId });
    window.scrollTo({ top: 0 });
  }

  const activeNav = view.name === "project" ? "projects" : view.name;
  const [title, subtitle] = TITLES[view.name] || TITLES.dashboard;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-name">SEO Project CRM</div>
          <div className="brand-sub">Kartic's SEO work tracker</div>
        </div>
        {NAV.map((item) => (
          <button
            key={item.key}
            className={`nav-btn ${activeNav === item.key ? "active" : ""}`}
            onClick={() => setView({ name: item.key })}
          >
            <span>{item.icon}</span> {item.label}
          </button>
        ))}
        <div className="sidebar-foot">
          <div style={{ marginBottom: 8 }}>Account: {loginId}</div>
          <button className="btn btn-sm" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h1>{title}</h1>
            <p className="muted" style={{ margin: 0 }}>{subtitle}</p>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => setQuickLogOpen(true)}>
              + Add Today's Work
            </button>
            <button className="btn" onClick={logout}>
              Logout
            </button>
          </div>
        </div>

        {view.name === "dashboard" && (
          <Dashboard openProject={openProject} refreshKey={refreshKey} showToast={showToast} />
        )}
        {view.name === "projects" && (
          <ProjectList
            projects={projects}
            reloadProjects={reloadProjects}
            openProject={openProject}
            showToast={showToast}
          />
        )}
        {view.name === "project" && (
          <ProjectDetail
            projectId={view.projectId}
            projects={projects}
            reloadProjects={reloadProjects}
            goBack={() => setView({ name: "projects" })}
            showToast={showToast}
            refreshKey={refreshKey}
          />
        )}
        {view.name === "logs" && (
          <WorkLog projects={projects} showToast={showToast} refreshKey={refreshKey} />
        )}
        {view.name === "report" && <Report projects={projects} showToast={showToast} />}
      </main>

      <nav className="mobile-nav">
        {NAV.map((item) => (
          <button
            key={item.key}
            className={activeNav === item.key ? "active" : ""}
            onClick={() => setView({ name: item.key })}
          >
            <span className="icon">{item.icon}</span>
            {item.key === "report" ? "Report" : item.label}
          </button>
        ))}
      </nav>

      {quickLogOpen && (
        <Modal title="Add Today's Work" onClose={() => setQuickLogOpen(false)}>
          <LogForm
            projects={projects}
            defaultProjectId={view.name === "project" ? view.projectId : undefined}
            onDone={() => {
              setQuickLogOpen(false);
              setRefreshKey((k) => k + 1);
            }}
            onCancel={() => setQuickLogOpen(false)}
            showToast={showToast}
          />
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
