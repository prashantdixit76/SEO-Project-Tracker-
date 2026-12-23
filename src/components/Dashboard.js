"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatIST, formatDateOnly } from "@/lib/util";
import { StatusBadge, CategoryBadge, PriorityBadge, Empty } from "./ui";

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
      showToast("Task status updated successfully ✓");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (error) return <div className="error-box">{error}</div>;
  if (!data) return <p className="muted">Loading dashboard…</p>;

  const { stats, projects, todayLogs, stuckTasks } = data;

  return (
    <div>
      <div className="grid grid-stats" style={{ marginBottom: 16 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="stat-num">{stats.projects}</div>
          <div className="stat-label">Total Projects</div>
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="stat-num">{stats.pending}</div>
          <div className="stat-label">Pending Tasks</div>
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="stat-num">{stats.in_progress}</div>
          <div className="stat-label">In Progress</div>
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="stat-num">{stats.done}</div>
          <div className="stat-label">Done / Approved</div>
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="stat-num">{stats.todayLogs}</div>
          <div className="stat-label">Today's Work (entries)</div>
        </div>
      </div>

      <div className="card">
        <h2>My Projects</h2>
        {projects.length === 0 ? (
          <Empty>No projects yet. Go to the Projects tab to add your first project.</Empty>
        ) : (
          <div className="grid grid-projects">
            {projects.map((p) => {
              const pct = p.counts.total ? Math.round((p.counts.done / p.counts.total) * 100) : 0;
              return (
                <div
                  key={p.id}
                  className="card"
                  style={{ marginBottom: 0, cursor: "pointer" }}
                  onClick={() => openProject(p.id)}
                >
                  <h3 style={{ marginBottom: 2 }}>{p.name}</h3>
                  <p className="small muted" style={{ marginBottom: 10 }}>
                    {[p.client, p.location].filter(Boolean).join(" · ") || p.website || "—"}
                  </p>
                  <div className="progress" style={{ marginBottom: 10 }}>
                    <div style={{ width: `${pct}%` }} />
                  </div>
                  <div className="row small">
                    <span className="badge badge-pending">{p.counts.pending} Pending</span>
                    <span className="badge badge-in_progress">{p.counts.in_progress} In Progress</span>
                    <span className="badge badge-done">{p.counts.done} Done</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card">
        <h2>⚠ Tasks Needing Attention</h2>
        {stuckTasks.length === 0 ? (
          <p className="muted">No tasks are stuck. Great work! ✓</p>
        ) : (
          stuckTasks.map((t) => (
            <div className="list-item" key={t.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <strong>{t.title}</strong>
                  <CategoryBadge category={t.category} />
                  <PriorityBadge priority={t.priority} />
                  {t.overdue && <span className="badge badge-overdue">Overdue</span>}
                </div>
                <p className="small muted" style={{ margin: "3px 0 0" }}>
                  {t.project_name}
                  {t.due_date ? ` · Due ${formatDateOnly(t.due_date)}` : ""}
                  {` · ${t.age_days} day(s) without an update`}
                </p>
              </div>
              <div className="row">
                <StatusBadge status={t.status} />
                {t.status === "pending" && (
                  <button className="btn btn-sm" onClick={() => changeStatus(t, "in_progress")}>
                    Start
                  </button>
                )}
                <button className="btn btn-sm btn-primary" onClick={() => changeStatus(t, "done")}>
                  Done ✓
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h2>Today's Work</h2>
        {todayLogs.length === 0 ? (
          <p className="muted">No work has been logged today. Use “+ Add Today's Work” above to add an entry.</p>
        ) : (
          todayLogs.map((l) => (
            <div className="list-item" key={l.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <strong>{l.project_name}</strong>
                  <CategoryBadge category={l.category} />
                </div>
                <p style={{ margin: "3px 0 0" }}>{l.description}</p>
                <p className="small muted" style={{ margin: "2px 0 0" }}>{formatIST(l.created_at)}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
