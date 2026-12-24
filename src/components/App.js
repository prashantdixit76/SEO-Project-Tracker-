"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Modal, initials } from "./ui";
import { LogForm } from "./forms";
import Dashboard from "./Dashboard";
import { ProjectList, ProjectDetail } from "./Projects";
import WorkLog from "./WorkLog";
import Report from "./Report";
import {
  LogoMark,
  GridIcon,
  BriefcaseIcon,
  ClipboardIcon,
  ChartIcon,
  PlusIcon,
  LogoutIcon,
  CalendarIcon,
  CheckIcon,
} from "./icons";

const NAV = [
  { key: "dashboard", label: "Dashboard", short: "Dashboard", Icon: GridIcon },
  { key: "projects", label: "Projects", short: "Projects", Icon: BriefcaseIcon },
  { key: "logs", label: "Work Log", short: "Work Log", Icon: ClipboardIcon },
  { key: "report", label: "Monthly Report", short: "Report", Icon: ChartIcon },
];

const TITLES = {
  dashboard: ["Dashboard", "All your projects and today's work at a glance"],
  projects: ["Projects", "Manage your SEO projects, tasks and progress"],
  project: ["Project", "Tasks and work history for this project"],
  logs: ["Daily Work Log", "What you worked on, on which project, and on which day"],
  report: ["Monthly Report", "Your month-end report, ready in one click"],
};

function todayLabelIST() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
}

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

  function goTo(name) {
    setView({ name });
    window.scrollTo({ top: 0 });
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
          <LogoMark size={40} />
          <div>
            <div className="brand-name">SEO Project Tracker</div>
            <div className="brand-sub">Projects, tasks &amp; daily work</div>
          </div>
        </div>

        <div className="nav-label">MENU</div>
        <nav className="nav-list" aria-label="Main">
          {NAV.map(({ key, label, Icon }) => (
            <button
              key={key}
              className={`nav-btn ${activeNav === key ? "active" : ""}`}
              onClick={() => goTo(key)}
              aria-current={activeNav === key ? "page" : undefined}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar avatar-sm avatar-user" aria-hidden="true">
              {initials(loginId)}
            </span>
            <div className="who">
              <div className="who-name">{loginId}</div>
              <div className="who-role">Workspace owner</div>
            </div>
            <button
              className="icon-btn-dark"
              onClick={logout}
              aria-label="Log out"
              title="Log out"
            >
              <LogoutIcon size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="row" style={{ gap: 12, flexWrap: "nowrap", minWidth: 0 }}>
              <div className="topbar-brand">
                <LogoMark size={34} />
              </div>
              <div className="topbar-title">
                <h1>{title}</h1>
                <p>{subtitle}</p>
              </div>
            </div>
            <div className="topbar-actions">
              <span className="date-chip">
                <CalendarIcon size={15} />
                {todayLabelIST()}
              </span>
              <button
                className="btn btn-primary"
                onClick={() => setQuickLogOpen(true)}
                aria-label="Add today's work"
              >
                <PlusIcon size={17} strokeWidth={2.4} />
                <span className="btn-label">Add Today&apos;s Work</span>
              </button>
              <button
                className="logout-mobile"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
              >
                <LogoutIcon size={18} />
              </button>
            </div>
          </div>
        </header>

        <div className="content">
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
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Main">
        {NAV.map(({ key, short, Icon }) => (
          <button
            key={key}
            className={activeNav === key ? "active" : ""}
            onClick={() => goTo(key)}
            aria-current={activeNav === key ? "page" : undefined}
          >
            <Icon size={21} />
            {short}
          </button>
        ))}
      </nav>

      {quickLogOpen && (
        <Modal
          title="Add Today's Work"
          subtitle="Record what you worked on. Date and time are saved automatically."
          onClose={() => setQuickLogOpen(false)}
        >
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

      {toast && (
        <div className="toast" role="status">
          <span className="toast-check">
            <CheckIcon size={13} strokeWidth={3.2} />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
