"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { formatIST, formatDateOnly, STATUSES } from "@/lib/util";
import { Modal, StatusBadge, CategoryBadge, PriorityBadge, Empty } from "./ui";
import { ProjectForm, TaskForm, LogForm } from "./forms";

export function ProjectList({ projects, reloadProjects, openProject, showToast }) {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null); // {type:'add'} | {type:'edit', project}

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) =>
      [p.name, p.client, p.website, p.location].join(" ").toLowerCase().includes(q)
    );
  }, [projects, search]);

  async function deleteProject(project) {
    if (!confirm(`"${project.name}" delete kar dein? Uske saare tasks aur work log bhi delete ho jayenge.`)) return;
    try {
      await api(`/api/projects/${project.id}`, { method: "DELETE" });
      showToast("Project delete ho gaya");
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div>
      <div className="filters">
        <input
          type="search"
          className="grow"
          placeholder="Project search karo…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
          + Project add karo
        </button>
      </div>

      {filtered.length === 0 ? (
        <Empty>
          {projects.length === 0
            ? "Abhi koi project nahi hai. Upar se pehla project add karo."
            : "Search se koi project nahi mila."}
        </Empty>
      ) : (
        <div className="grid grid-projects">
          {filtered.map((p) => {
            const pct = p.counts.total ? Math.round((p.counts.done / p.counts.total) * 100) : 0;
            return (
              <div className="card" key={p.id} style={{ marginBottom: 0 }}>
                <h3 style={{ marginBottom: 2 }}>{p.name}</h3>
                <p className="small muted" style={{ marginBottom: 4 }}>
                  {[p.client, p.location].filter(Boolean).join(" · ") || "—"}
                </p>
                {p.website && (
                  <p className="small" style={{ marginBottom: 10 }}>
                    <a href={p.website.startsWith("http") ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">
                      {p.website}
                    </a>
                  </p>
                )}
                <div className="progress" style={{ marginBottom: 10 }}>
                  <div style={{ width: `${pct}%` }} />
                </div>
                <div className="row small" style={{ marginBottom: 12 }}>
                  <span className="badge badge-pending">{p.counts.pending} Pending</span>
                  <span className="badge badge-in_progress">{p.counts.in_progress} In Progress</span>
                  <span className="badge badge-done">{p.counts.done} Done</span>
                </div>
                <div className="row">
                  <button className="btn btn-sm btn-primary" onClick={() => openProject(p.id)}>
                    Kholo
                  </button>
                  <button className="btn btn-sm" onClick={() => setModal({ type: "edit", project: p })}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteProject(p)}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <Modal
          title={modal.type === "add" ? "Naya project add karo" : "Project edit karo"}
          onClose={() => setModal(null)}
        >
          <ProjectForm
            project={modal.project}
            onDone={() => {
              setModal(null);
              reloadProjects();
            }}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
    </div>
  );
}

export function ProjectDetail({ projectId, projects, reloadProjects, goBack, showToast, refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [modal, setModal] = useState(null);
  // modal: {type:'editProject'} | {type:'addTask'} | {type:'editTask',task} | {type:'addLog'} | {type:'editLog',log}

  const load = useCallback(async () => {
    try {
      setData(await api(`/api/projects/${projectId}`));
    } catch (err) {
      setError(err.message);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  function afterChange() {
    setModal(null);
    load();
    reloadProjects();
  }

  async function changeStatus(task, status) {
    try {
      await api(`/api/tasks/${task.id}`, { method: "PUT", body: { status } });
      showToast("Task status update ho gaya ✓");
      load();
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteTask(task) {
    if (!confirm(`Task "${task.title}" delete kar dein?`)) return;
    try {
      await api(`/api/tasks/${task.id}`, { method: "DELETE" });
      showToast("Task delete ho gaya");
      load();
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteLog(log) {
    if (!confirm("Ye work log entry delete kar dein?")) return;
    try {
      await api(`/api/logs/${log.id}`, { method: "DELETE" });
      showToast("Entry delete ho gayi");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (error) return <div className="error-box">{error}</div>;
  if (!data) return <p className="muted">Project load ho raha hai…</p>;

  const { project, tasks, logs } = data;
  const visibleTasks = tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    const q = taskSearch.trim().toLowerCase();
    if (q && !`${t.title} ${t.category} ${t.notes}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div>
      <button className="btn btn-sm" onClick={goBack} style={{ marginBottom: 12 }}>
        ← Saare projects
      </button>

      <div className="card">
        <div className="row-between">
          <div>
            <h1>{project.name}</h1>
            <p className="muted" style={{ margin: 0 }}>
              {[project.client, project.location].filter(Boolean).join(" · ")}
              {project.website && (
                <>
                  {" · "}
                  <a href={project.website.startsWith("http") ? project.website : `https://${project.website}`} target="_blank" rel="noreferrer">
                    {project.website}
                  </a>
                </>
              )}
            </p>
            {project.notes && <p className="small" style={{ marginTop: 6 }}>{project.notes}</p>}
          </div>
          <div className="row">
            <button className="btn" onClick={() => setModal({ type: "addLog" })}>
              + Aaj ka kaam
            </button>
            <button className="btn" onClick={() => setModal({ type: "editProject" })}>
              Edit project
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Tasks ({tasks.length})</h2>
          <button className="btn btn-primary" onClick={() => setModal({ type: "addTask" })}>
            + Task add karo
          </button>
        </div>

        <div className="filters">
          <input
            type="search"
            className="grow"
            placeholder="Task search karo…"
            value={taskSearch}
            onChange={(e) => setTaskSearch(e.target.value)}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Saare status</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        {visibleTasks.length === 0 ? (
          <Empty>
            {tasks.length === 0
              ? "Is project me abhi koi task nahi hai. Pehla task add karo."
              : "Filter se koi task nahi mila."}
          </Empty>
        ) : (
          visibleTasks.map((t) => (
            <div className="list-item" key={t.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <strong style={t.status === "done" ? { textDecoration: "line-through", color: "var(--muted)" } : undefined}>
                    {t.title}
                  </strong>
                  <CategoryBadge category={t.category} />
                  <PriorityBadge priority={t.priority} />
                </div>
                <p className="small muted" style={{ margin: "3px 0 0" }}>
                  {t.due_date ? `Due ${formatDateOnly(t.due_date)} · ` : ""}
                  {`Add hua ${formatIST(t.created_at)}`}
                  {t.completed_at ? ` · Done ${formatIST(t.completed_at)}` : ""}
                </p>
                {t.notes && <p className="small" style={{ margin: "3px 0 0" }}>{t.notes}</p>}
                {t.link && (
                  <p className="small" style={{ margin: "3px 0 0" }}>
                    <a href={t.link.startsWith("http") ? t.link : `https://${t.link}`} target="_blank" rel="noreferrer">
                      {t.link}
                    </a>
                  </p>
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                <StatusBadge status={t.status} />
                <div className="row" style={{ gap: 6 }}>
                  {t.status === "pending" && (
                    <button className="btn btn-sm" onClick={() => changeStatus(t, "in_progress")}>Start</button>
                  )}
                  {t.status !== "done" && (
                    <button className="btn btn-sm btn-primary" onClick={() => changeStatus(t, "done")}>Done ✓</button>
                  )}
                  {t.status === "done" && (
                    <button className="btn btn-sm" onClick={() => changeStatus(t, "pending")}>Wapas Pending</button>
                  )}
                  {t.status === "in_progress" && (
                    <button className="btn btn-sm" onClick={() => changeStatus(t, "pending")}>Pending</button>
                  )}
                  <button className="btn btn-sm" onClick={() => setModal({ type: "editTask", task: t })}>Edit</button>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteTask(t)}>Delete</button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Work History ({logs.length})</h2>
          <button className="btn" onClick={() => setModal({ type: "addLog" })}>
            + Kaam add karo
          </button>
        </div>
        {logs.length === 0 ? (
          <Empty>Is project me abhi koi kaam log nahi hua.</Empty>
        ) : (
          logs.map((l) => (
            <div className="list-item" key={l.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <CategoryBadge category={l.category} />
                  <span className="small muted">{formatIST(l.created_at)}</span>
                </div>
                <p style={{ margin: "4px 0 0" }}>{l.description}</p>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-sm" onClick={() => setModal({ type: "editLog", log: l })}>Edit</button>
                <button className="btn btn-sm btn-danger" onClick={() => deleteLog(l)}>Delete</button>
              </div>
            </div>
          ))
        )}
      </div>

      {modal?.type === "editProject" && (
        <Modal title="Project edit karo" onClose={() => setModal(null)}>
          <ProjectForm project={project} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {modal?.type === "addTask" && (
        <Modal title="Task add karo" onClose={() => setModal(null)}>
          <TaskForm projectId={project.id} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {modal?.type === "editTask" && (
        <Modal title="Task edit karo" onClose={() => setModal(null)}>
          <TaskForm task={modal.task} projectId={project.id} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {(modal?.type === "addLog" || modal?.type === "editLog") && (
        <Modal title={modal.type === "addLog" ? "Aaj ka kaam add karo" : "Work log edit karo"} onClose={() => setModal(null)}>
          <LogForm
            log={modal.log}
            projects={projects}
            defaultProjectId={project.id}
            onDone={afterChange}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
    </div>
  );
}
