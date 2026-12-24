"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatDateOnly } from "@/lib/util";
import {
  StatusBadge,
  CategoryBadge,
  PriorityBadge,
  Empty,
  Loading,
  Avatar,
  ProgressRow,
  CountPills,
  formatTimeIST,
} from "./ui";
import {
  BriefcaseIcon,
  ClockIcon,
  PlayIcon,
  CheckCircleIcon,
  ClipboardIcon,
  AlertIcon,
  CheckIcon,
  ChevronRightIcon,
  FolderIcon,
  CalendarIcon,
} from "./icons";

const KPIS = [
  {
    key: "projects",
    label: "Total Projects",
    Icon: BriefcaseIcon,
    color: "#4f46e5",
    soft: "#eef2ff",
  },
  {
    key: "pending",
    label: "Pending Tasks",
    Icon: ClockIcon,
    color: "#b45309",
    soft: "#fef3c7",
  },
  {
    key: "in_progress",
    label: "In Progress",
    Icon: PlayIcon,
    color: "#2563eb",
    soft: "#eff6ff",
  },
  {
    key: "done",
    label: "Done / Approved",
    Icon: CheckCircleIcon,
    color: "#15803d",
    soft: "#f0fdf4",
  },
  {
    key: "todayLogs",
    label: "Today's Work Entries",
    Icon: ClipboardIcon,
    color: "#0f766e",
    soft: "#f0fdfa",
  },
];

function CompletionRing({ pct }) {
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const filled = (pct / 100) * circumference;
  return (
    <div className="ring-wrap" role="img" aria-label={`Overall completion ${pct}%`}>
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#eceef2" strokeWidth="10" />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="#4f46e5"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <div className="ring-center">
        <span className="ring-pct">{pct}%</span>
        <span className="ring-sub">COMPLETE</span>
      </div>
    </div>
  );
}

export default function Dashboard({ openProject, refreshKey, showToast }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api("/api/dashboard"));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function changeStatus(task, status) {
    try {
      await api(`/api/tasks/${task.id}`, { method: "PUT", body: { status } });
      showToast("Task status updated successfully");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (error) {
    return (
      <div className="error-box" role="alert">
        <AlertIcon size={17} />
        <span>{error}</span>
      </div>
    );
  }
  if (!data) return <Loading label="Loading your dashboard…" />;

  const { stats, projects, todayLogs, stuckTasks } = data;
  const totalTasks = stats.pending + stats.in_progress + stats.done;
  const completionPct = totalTasks ? Math.round((stats.done / totalTasks) * 100) : 0;

  return (
    <div>
      {/* ---------- KPI row ---------- */}
      <div className="grid grid-stats">
        {KPIS.map(({ key, label, Icon, color, soft }) => (
          <div
            className="kpi-card"
            key={key}
            style={{ "--kpi-color": color, "--kpi-soft": soft }}
          >
            <span className="kpi-icon">
              <Icon size={20} />
            </span>
            <div className="kpi-num">{stats[key]}</div>
            <div className="kpi-label">{label}</div>
          </div>
        ))}
      </div>

      <div className="dash-grid">
        {/* ---------- My Projects ---------- */}
        <section className="dash-projects">
          <div className="card">
            <div className="card-head">
              <div className="head-text">
                <h2>
                  My Projects
                  <span className="count-chip">{projects.length}</span>
                </h2>
                <p>Select a project to view its tasks and work history.</p>
              </div>
            </div>
            {projects.length === 0 ? (
              <Empty icon={<FolderIcon size={24} />} title="No projects yet">
                Go to the Projects section to add your first project and start
                tracking its tasks.
              </Empty>
            ) : (
              <div className="project-cards">
                {projects.map((p) => {
                  const pct = p.counts.total
                    ? Math.round((p.counts.done / p.counts.total) * 100)
                    : 0;
                  return (
                    <article
                      key={p.id}
                      className="project-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => openProject(p.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openProject(p.id);
                        }
                      }}
                      aria-label={`Open project ${p.name}`}
                    >
                      <div className="project-card-head">
                        <Avatar name={p.name} />
                        <div className="who">
                          <div className="project-card-name">{p.name}</div>
                          <div className="project-card-meta">
                            {[p.client, p.location].filter(Boolean).join(" · ") ||
                              p.website ||
                              "No client details added"}
                          </div>
                          {p.assigned_date && (
                            <div className="assigned-line">
                              <CalendarIcon size={13} />
                              Assigned on {formatDateOnly(p.assigned_date)}
                            </div>
                          )}
                        </div>
                        <ChevronRightIcon size={18} className="open-hint" />
                      </div>
                      <ProgressRow pct={pct} />
                      <div style={{ marginTop: 11 }}>
                        <CountPills counts={p.counts} />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ---------- Aside: completion + today's work ---------- */}
        <aside className="dash-aside">
          <div className="card">
            <div className="card-head">
              <div className="head-text">
                <h2>Overall Completion</h2>
                <p>
                  {stats.done} of {totalTasks} tasks completed
                </p>
              </div>
            </div>
            <div className="completion">
              <CompletionRing pct={completionPct} />
              <div className="legend grow">
                <div className="legend-row">
                  <span className="dot" style={{ background: "#f59e0b" }} />
                  Pending
                  <strong>{stats.pending}</strong>
                </div>
                <div className="legend-row">
                  <span className="dot" style={{ background: "#2563eb" }} />
                  In Progress
                  <strong>{stats.in_progress}</strong>
                </div>
                <div className="legend-row">
                  <span className="dot" style={{ background: "#22c55e" }} />
                  Done / Approved
                  <strong>{stats.done}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div className="head-text">
                <h2>
                  Today&apos;s Work
                  <span className="count-chip">{todayLogs.length}</span>
                </h2>
                <p>Entries logged today, latest first.</p>
              </div>
            </div>
            {todayLogs.length === 0 ? (
              <Empty icon={<ClipboardIcon size={24} />} title="Nothing logged today">
                Use the &ldquo;Add Work&rdquo; button above to add
                your first entry for today.
              </Empty>
            ) : (
              <ul className="timeline">
                {todayLogs.map((l) => (
                  <li key={l.id}>
                    <span className="t-dot" />
                    <div className="t-head">
                      <span className="t-time">{formatTimeIST(l.created_at)}</span>
                      <span className="t-project">{l.project_name}</span>
                      <CategoryBadge category={l.category} />
                    </div>
                    <p className="t-desc">{l.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* ---------- Tasks needing attention ---------- */}
        <section className="dash-attention">
          <div className="card attention-card">
            <div className="card-head">
              <div className="attention-title">
                <span className="attention-icon">
                  <AlertIcon size={19} />
                </span>
                <div className="head-text">
                  <h2>
                    Tasks Needing Attention
                    <span className="count-chip">{stuckTasks.length}</span>
                  </h2>
                  <p>Overdue tasks, or tasks without an update for 3+ days.</p>
                </div>
              </div>
            </div>
            {stuckTasks.length === 0 ? (
              <div className="all-clear">
                <CheckCircleIcon size={21} />
                <span>
                  <strong>All clear.</strong> No tasks are overdue or stuck.
                  Great work.
                </span>
              </div>
            ) : (
              stuckTasks.map((t) => (
                <div className="attention-row" key={t.id}>
                  <div className="list-main">
                    <div className="list-title-row">
                      <span className="list-title">{t.title}</span>
                      <CategoryBadge category={t.category} />
                      <PriorityBadge priority={t.priority} />
                      {t.overdue && <span className="badge badge-overdue">Overdue</span>}
                    </div>
                    <p className="list-meta">
                      {t.project_name}
                      {t.due_date ? ` · Due ${formatDateOnly(t.due_date)}` : ""}
                      {` · ${t.age_days} day(s) without an update`}
                    </p>
                  </div>
                  <div className="list-actions">
                    <StatusBadge status={t.status} />
                    <div className="row">
                      {t.status === "pending" && (
                        <button
                          className="btn btn-sm"
                          onClick={() => changeStatus(t, "in_progress")}
                        >
                          <PlayIcon size={14} />
                          Start
                        </button>
                      )}
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => changeStatus(t, "done")}
                      >
                        <CheckIcon size={14} strokeWidth={2.6} />
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
