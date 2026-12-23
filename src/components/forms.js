"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { CATEGORIES, STATUSES, PRIORITIES } from "@/lib/util";

function useSubmit(onDone, showToast) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn, successMessage) {
    setBusy(true);
    setError("");
    try {
      await fn();
      if (successMessage) showToast(successMessage);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function ProjectForm({ project, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    name: project?.name || "",
    website: project?.website || "",
    client: project?.client || "",
    location: project?.location || "",
    notes: project?.notes || "",
  });
  const { busy, error, run } = useSubmit(onDone, showToast);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            project
              ? api(`/api/projects/${project.id}`, { method: "PUT", body: form })
              : api("/api/projects", { method: "POST", body: form }),
          project ? "Project updated successfully ✓" : "Project added successfully ✓"
        );
      }}
    >
      {error && <div className="error-box">{error}</div>}
      <label className="field">
        <span>Project name *</span>
        <input type="text" value={form.name} onChange={set("name")} placeholder="e.g. Sharma Dental Clinic" required autoFocus />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Website</span>
          <input type="text" value={form.website} onChange={set("website")} placeholder="https://example.com" />
        </label>
        <label className="field">
          <span>Client / Company</span>
          <input type="text" value={form.client} onChange={set("client")} />
        </label>
        <label className="field">
          <span>Location</span>
          <input type="text" value={form.location} onChange={set("location")} placeholder="e.g. Georgetown, USA" />
        </label>
      </div>
      <label className="field">
        <span>Notes</span>
        <textarea value={form.notes} onChange={set("notes")} placeholder="Key details about this project…" />
      </label>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : project ? "Save changes" : "Add project"}
        </button>
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function TaskForm({ task, projectId, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    title: task?.title || "",
    category: task?.category || "Website Audit",
    status: task?.status || "pending",
    priority: task?.priority || "medium",
    due_date: task?.due_date || "",
    link: task?.link || "",
    notes: task?.notes || "",
  });
  const { busy, error, run } = useSubmit(onDone, showToast);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const body = { ...form, due_date: form.due_date || null };
        run(
          () =>
            task
              ? api(`/api/tasks/${task.id}`, { method: "PUT", body })
              : api("/api/tasks", { method: "POST", body: { ...body, project_id: projectId } }),
          task ? "Task updated successfully ✓" : "Task added successfully ✓"
        );
      }}
    >
      {error && <div className="error-box">{error}</div>}
      <label className="field">
        <span>Task *</span>
        <input type="text" value={form.title} onChange={set("title")} placeholder="e.g. Complete on-page SEO for the homepage" required autoFocus />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Category</span>
          <select value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select value={form.status} onChange={set("status")}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Priority</span>
          <select value={form.priority} onChange={set("priority")}>
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Due date</span>
          <input type="date" value={form.due_date} onChange={set("due_date")} />
        </label>
      </div>
      <label className="field">
        <span>Link (sheet / page / doc)</span>
        <input type="text" value={form.link} onChange={set("link")} placeholder="https://…" />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea value={form.notes} onChange={set("notes")} />
      </label>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : task ? "Save changes" : "Add task"}
        </button>
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function LogForm({ log, projects, defaultProjectId, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    project_id: log?.project_id || defaultProjectId || projects[0]?.id || "",
    category: log?.category || "Other",
    description: log?.description || "",
  });
  const { busy, error, run } = useSubmit(onDone, showToast);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (projects.length === 0) {
    return <p className="muted">Please add a project first, then you can log your work.</p>;
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            log
              ? api(`/api/logs/${log.id}`, { method: "PUT", body: form })
              : api("/api/logs", { method: "POST", body: form }),
          log ? "Work log entry updated successfully ✓" : "Today's work added successfully ✓"
        );
      }}
    >
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <label className="field">
          <span>Project</span>
          <select value={form.project_id} onChange={set("project_id")}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Category</span>
          <select value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Work completed *</span>
        <textarea
          value={form.description}
          onChange={set("description")}
          placeholder="e.g. Published 2 location pages for Austin and Dallas; checked rankings — 5 keywords are now in the top 10"
          required
          autoFocus
        />
      </label>
      <p className="small muted">The date and time will be recorded automatically (India time).</p>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : log ? "Save changes" : "Add work entry"}
        </button>
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
