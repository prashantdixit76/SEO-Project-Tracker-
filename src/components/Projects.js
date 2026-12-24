"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { formatIST, formatDateOnly, todayIST, STATUSES } from "@/lib/util";
import {
  Modal,
  StatusBadge,
  CategoryBadge,
  PriorityBadge,
  Empty,
  Loading,
  Avatar,
  ProgressRow,
  CountPills,
  SearchInput,
  StatusDot,
} from "./ui";
import { ProjectForm, TaskForm, LogForm } from "./forms";
import { SheetsAndLinks, AboutProject } from "./ProjectExtras";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ExternalIcon,
  ArrowLeftIcon,
  CheckIcon,
  PlayIcon,
  RotateIcon,
  FolderIcon,
  ClipboardIcon,
  ListIcon,
  MapPinIcon,
  GlobeIcon,
  UserIcon,
  AlertIcon,
  ChevronRightIcon,
  CalendarIcon,
} from "./icons";

function websiteHref(website) {
  return website.startsWith("http") ? website : `https://${website}`;
}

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
    if (!confirm(`Delete the project "${project.name}"? All of its tasks and work log entries will also be deleted.`)) return;
    try {
      await api(`/api/projects/${project.id}`, { method: "DELETE" });
      showToast("Project deleted successfully");
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by project, client, website or location…"
        />
        <span className="spacer" />
        <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
          <PlusIcon size={16} strokeWidth={2.4} />
          Add Project
        </button>
      </div>

      {filtered.length === 0 ? (
        <Empty
          icon={<FolderIcon size={24} />}
          title={projects.length === 0 ? "No projects yet" : "No matching projects"}
          action={
            projects.length === 0 ? (
              <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
                <PlusIcon size={16} strokeWidth={2.4} />
                Add your first project
              </button>
            ) : undefined
          }
        >
          {projects.length === 0
            ? "Add your first SEO project to start tracking its tasks, daily work and monthly reports."
            : "No projects match your search. Try a different name, client or location."}
        </Empty>
      ) : (
        <div className="grid grid-projects">
          {filtered.map((p) => {
            const pct = p.counts.total ? Math.round((p.counts.done / p.counts.total) * 100) : 0;
            return (
              <article className="project-list-card" key={p.id}>
                <div className="project-card-head">
                  <Avatar name={p.name} size="lg" />
                  <div className="who">
                    <div className="project-card-name" style={{ fontSize: 16 }}>
                      {p.name}
                    </div>
                    <div className="project-card-meta">
                      {[p.client, p.location].filter(Boolean).join(" · ") ||
                        "No client details added"}
                    </div>
                    {p.assigned_date && (
                      <div className="assigned-line">
                        <CalendarIcon size={13} />
                        Assigned on {formatDateOnly(p.assigned_date)}
                      </div>
                    )}
                    {p.website && (
                      <a
                        className="website-link"
                        href={websiteHref(p.website)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <GlobeIcon size={13} />
                        <span className="truncate">{p.website}</span>
                        <ExternalIcon size={12} />
                      </a>
                    )}
                  </div>
                </div>
                <ProgressRow pct={pct} />
                <div style={{ marginTop: 11 }}>
                  <CountPills counts={p.counts} />
                </div>
                <div className="card-foot">
                  <button className="btn btn-sm btn-soft" onClick={() => openProject(p.id)}>
                    Open project
                    <ChevronRightIcon size={14} />
                  </button>
                  <span className="spacer" />
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => setModal({ type: "edit", project: p })}
                  >
                    <PencilIcon size={14} />
                    Edit
                  </button>
                  <button
                    className="btn btn-sm btn-danger-ghost"
                    onClick={() => deleteProject(p)}
                  >
                    <TrashIcon size={14} />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal && (
        <Modal
          title={modal.type === "add" ? "Add New Project" : "Edit Project"}
          subtitle={
            modal.type === "add"
              ? "Add a client project to start tracking its SEO work."
              : "Update this project's details."
          }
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
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [allCategories, setAllCategories] = useState([]);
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

  useEffect(() => {
    api("/api/categories")
      .then((d) => setAllCategories(d.categories || []))
      .catch(() => {});
  }, [refreshKey]);

  function afterChange() {
    setModal(null);
    load();
    reloadProjects();
  }

  async function changeStatus(task, status) {
    try {
      await api(`/api/tasks/${task.id}`, { method: "PUT", body: { status } });
      showToast("Task status updated successfully");
      load();
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteTask(task) {
    if (!confirm(`Delete the task "${task.title}"?`)) return;
    try {
      await api(`/api/tasks/${task.id}`, { method: "DELETE" });
      showToast("Task deleted successfully");
      load();
      reloadProjects();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteLog(log) {
    if (!confirm("Delete this work log entry?")) return;
    try {
      await api(`/api/logs/${log.id}`, { method: "DELETE" });
      showToast("Entry deleted successfully");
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
  if (!data) return <Loading label="Loading project…" />;

  const { project, tasks, logs, links = [], about, credentials = [] } = data;
  const counts = {
    total: tasks.length,
    pending: tasks.filter((t) => t.status === "pending").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
  };
  const pct = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const today = todayIST();

  const visibleTasks = tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
    const q = taskSearch.trim().toLowerCase();
    if (q && !`${t.title} ${t.category} ${t.notes}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div>
      <button className="btn btn-sm btn-ghost back-link" onClick={goBack}>
        <ArrowLeftIcon size={15} />
        All Projects
      </button>

      {/* ---------- project header ---------- */}
      <div className="card">
        <div className="detail-head">
          <Avatar name={project.name} size="lg" />
          <div className="who">
            <h2>{project.name}</h2>
            {(project.client || project.location || project.website) && (
              <div className="meta-chips">
                {project.client && (
                  <span className="meta-chip">
                    <UserIcon size={13} />
                    {project.client}
                  </span>
                )}
                {project.location && (
                  <span className="meta-chip">
                    <MapPinIcon size={13} />
                    {project.location}
                  </span>
                )}
                {project.website && (
                  <span className="meta-chip">
                    <GlobeIcon size={13} />
                    <a href={websiteHref(project.website)} target="_blank" rel="noreferrer">
                      {project.website}
                      <ExternalIcon size={11} />
                    </a>
                  </span>
                )}
                {project.assigned_date && (
                  <span className="meta-chip meta-chip-assigned">
                    <CalendarIcon size={13} />
                    Assigned on {formatDateOnly(project.assigned_date)}
                  </span>
                )}
              </div>
            )}
            {!project.client && !project.location && !project.website && project.assigned_date && (
              <div className="meta-chips">
                <span className="meta-chip meta-chip-assigned">
                  <CalendarIcon size={13} />
                  Assigned on {formatDateOnly(project.assigned_date)}
                </span>
              </div>
            )}
            {project.notes && <p className="detail-notes">{project.notes}</p>}
          </div>
          <div className="row">
            <button className="btn" onClick={() => setModal({ type: "addLog" })}>
              <PlusIcon size={16} strokeWidth={2.4} />
              Add Work
            </button>
            <button className="btn" onClick={() => setModal({ type: "editProject" })}>
              <PencilIcon size={15} />
              Edit project
            </button>
          </div>
        </div>
        <div className="detail-progress">
          <ProgressRow pct={pct} />
          <CountPills counts={counts} />
        </div>
      </div>

      {/* ---------- sheets & links ---------- */}
      <SheetsAndLinks
        projectId={project.id}
        links={links}
        reload={load}
        showToast={showToast}
      />

      {/* ---------- about + credentials ---------- */}
      <AboutProject
        project={project}
        about={about}
        credentials={credentials}
        reload={load}
        showToast={showToast}
      />

      {/* ---------- tasks ---------- */}
      <div className="card">
        <div className="card-head">
          <div className="head-text">
            <h2>
              Tasks
              <span className="count-chip">{tasks.length}</span>
            </h2>
            <p>Pending, in-progress and done / approved work for this project.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setModal({ type: "addTask" })}>
            <PlusIcon size={16} strokeWidth={2.4} />
            Add Task
          </button>
        </div>

        <div className="filters">
          <SearchInput
            className="grow"
            value={taskSearch}
            onChange={(e) => setTaskSearch(e.target.value)}
            placeholder="Search tasks…"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {visibleTasks.length === 0 ? (
          <Empty
            icon={<ListIcon size={24} />}
            title={tasks.length === 0 ? "No tasks yet" : "No matching tasks"}
            action={
              tasks.length === 0 ? (
                <button className="btn btn-primary" onClick={() => setModal({ type: "addTask" })}>
                  <PlusIcon size={16} strokeWidth={2.4} />
                  Add the first task
                </button>
              ) : undefined
            }
          >
            {tasks.length === 0
              ? "This project has no tasks yet. Add the first task to start tracking progress."
              : "No tasks match the selected filter. Try a different status or search."}
          </Empty>
        ) : (
          visibleTasks.map((t) => {
            const overdue = t.status !== "done" && t.due_date && t.due_date < today;
            return (
              <div className="list-item" key={t.id}>
                <StatusDot status={t.status} />
                <div className="list-main">
                  <div className="list-title-row">
                    <span className={`list-title ${t.status === "done" ? "done" : ""}`}>
                      {t.title}
                    </span>
                    <CategoryBadge category={t.category} />
                    <PriorityBadge priority={t.priority} />
                    {overdue && <span className="badge badge-overdue">Overdue</span>}
                  </div>
                  <p className="list-meta">
                    {t.due_date ? `Due ${formatDateOnly(t.due_date)} · ` : ""}
                    {`Added ${formatIST(t.created_at)}`}
                    {t.completed_at ? ` · Done ${formatIST(t.completed_at)}` : ""}
                  </p>
                  {t.notes && <p className="list-notes">{t.notes}</p>}
                  {t.link && (
                    <p className="list-notes">
                      <a
                        href={websiteHref(t.link)}
                        target="_blank"
                        rel="noreferrer"
                        className="break"
                      >
                        {t.link}
                      </a>
                    </p>
                  )}
                </div>
                <div className="list-actions">
                  <StatusBadge status={t.status} />
                  <div className="row">
                    {t.status === "pending" && (
                      <button className="btn btn-sm" onClick={() => changeStatus(t, "in_progress")}>
                        <PlayIcon size={13} />
                        Start
                      </button>
                    )}
                    {t.status !== "done" && (
                      <button className="btn btn-sm btn-primary" onClick={() => changeStatus(t, "done")}>
                        <CheckIcon size={13} strokeWidth={2.6} />
                        Done
                      </button>
                    )}
                    {t.status === "done" && (
                      <button className="btn btn-sm" onClick={() => changeStatus(t, "pending")}>
                        <RotateIcon size={13} />
                        Move to Pending
                      </button>
                    )}
                    {t.status === "in_progress" && (
                      <button className="btn btn-sm" onClick={() => changeStatus(t, "pending")}>
                        <RotateIcon size={13} />
                        Pending
                      </button>
                    )}
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => setModal({ type: "editTask", task: t })}
                    >
                      <PencilIcon size={13} />
                      Edit
                    </button>
                    <button className="btn btn-sm btn-danger-ghost" onClick={() => deleteTask(t)}>
                      <TrashIcon size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ---------- work history ---------- */}
      <div className="card">
        <div className="card-head">
          <div className="head-text">
            <h2>
              Work History
              <span className="count-chip">{logs.length}</span>
            </h2>
            <p>Every work entry logged for this project, latest first.</p>
          </div>
          <button className="btn" onClick={() => setModal({ type: "addLog" })}>
            <PlusIcon size={16} strokeWidth={2.4} />
            Add Work Entry
          </button>
        </div>
        {logs.length === 0 ? (
          <Empty icon={<ClipboardIcon size={24} />} title="No work logged yet">
            No work has been logged for this project yet. Add today&apos;s entry
            to start the history.
          </Empty>
        ) : (
          logs.map((l) => (
            <div className="list-item" key={l.id}>
              <span className="status-dot status-dot-done" aria-hidden="true">
                <CheckIcon size={12} strokeWidth={3.2} />
              </span>
              <div className="list-main">
                <div className="list-title-row">
                  <CategoryBadge category={l.category} />
                  <span className="small muted">{formatIST(l.created_at)}</span>
                </div>
                <p className="list-notes" style={{ marginTop: 5 }}>{l.description}</p>
              </div>
              <div className="list-actions">
                <div className="row">
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => setModal({ type: "editLog", log: l })}
                  >
                    <PencilIcon size={13} />
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger-ghost" onClick={() => deleteLog(l)}>
                    <TrashIcon size={13} />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {modal?.type === "editProject" && (
        <Modal title="Edit Project" subtitle="Update this project's details." onClose={() => setModal(null)}>
          <ProjectForm project={project} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {modal?.type === "addTask" && (
        <Modal title="Add Task" subtitle={`New task for ${project.name}.`} onClose={() => setModal(null)}>
          <TaskForm projectId={project.id} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {modal?.type === "editTask" && (
        <Modal title="Edit Task" subtitle="Update the task details and status." onClose={() => setModal(null)}>
          <TaskForm task={modal.task} projectId={project.id} onDone={afterChange} onCancel={() => setModal(null)} showToast={showToast} />
        </Modal>
      )}
      {(modal?.type === "addLog" || modal?.type === "editLog") && (
        <Modal
          title={modal.type === "addLog" ? "Add Work" : "Edit Work Log Entry"}
          subtitle={
            modal.type === "addLog"
              ? "Record what you worked on. Date and time are saved automatically."
              : "Update this work log entry."
          }
          onClose={() => setModal(null)}
        >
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
