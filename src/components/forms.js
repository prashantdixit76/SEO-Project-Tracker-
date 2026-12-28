"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { CATEGORIES, STATUSES, PRIORITIES, todayIST, istDateString, istTimeString } from "@/lib/util";
import { AlertIcon, ClockIcon, CheckIcon, PlusIcon } from "./icons";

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

function FormError({ error }) {
  if (!error) return null;
  return (
    <div className="error-box" role="alert">
      <AlertIcon size={17} />
      <span>{error}</span>
    </div>
  );
}

function FormActions({ busy, submitLabel, onCancel }) {
  return (
    <div className="form-actions">
      <button className="btn btn-ghost" type="button" onClick={onCancel}>
        Cancel
      </button>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? (
          "Saving…"
        ) : (
          <>
            <CheckIcon size={16} strokeWidth={2.6} />
            {submitLabel}
          </>
        )}
      </button>
    </div>
  );
}

/**
 * Category dropdown with custom categories. Selecting "+ Add New Category"
 * reveals an inline input; adding saves it permanently (API) and selects it,
 * so it appears in every future dropdown.
 */
export function CategorySelect({ value, onChange }) {
  const [categories, setCategories] = useState(CATEGORIES);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/api/categories")
      .then((data) => {
        if (!cancelled && data.categories?.length) setCategories(data.categories);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function addCategory() {
    const name = newName.trim();
    if (!name) {
      setError("Please enter a category name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/categories", { method: "POST", body: { name } });
      setCategories((prev) =>
        prev.some((c) => c.toLowerCase() === data.category.toLowerCase())
          ? prev
          : [...prev, data.category]
      );
      onChange(data.category);
      setAdding(false);
      setNewName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const options = categories.includes(value) ? categories : [...categories, value];

  return (
    <>
      <select
        value={adding ? "__add__" : value}
        onChange={(e) => {
          if (e.target.value === "__add__") {
            setAdding(true);
            setError("");
          } else {
            onChange(e.target.value);
          }
        }}
        aria-label="Category"
      >
        {options.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
        <option value="__add__">+ Add New Category</option>
      </select>
      {adding && (
        <div className="add-category">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCategory();
              }
            }}
            placeholder="New category name, e.g. Local Citations"
            maxLength={60}
            autoFocus
            aria-label="New category name"
          />
          <button type="button" className="btn btn-sm btn-primary" onClick={addCategory} disabled={busy}>
            {busy ? "Adding…" : "Add"}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              setAdding(false);
              setNewName("");
              setError("");
            }}
          >
            Cancel
          </button>
        </div>
      )}
      {error && <span className="field-error">{error}</span>}
    </>
  );
}

export function ProjectForm({ project, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    name: project?.name || "",
    website: project?.website || "",
    client: project?.client || "",
    location: project?.location || "",
    notes: project?.notes || "",
    assigned_date: project?.assigned_date || todayIST(),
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
          project ? "Project updated successfully" : "Project added successfully"
        );
      }}
    >
      <FormError error={error} />
      <label className="field">
        <span>
          Project name <span className="req">*</span>
        </span>
        <input type="text" value={form.name} onChange={set("name")} placeholder="e.g. Sharma Dental Clinic" required autoFocus />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Website</span>
          <input type="text" value={form.website} onChange={set("website")} placeholder="https://example.com" />
        </label>
        <label className="field">
          <span>Client / Company</span>
          <input type="text" value={form.client} onChange={set("client")} placeholder="e.g. Sharma Dental" />
        </label>
        <label className="field">
          <span>Location</span>
          <input type="text" value={form.location} onChange={set("location")} placeholder="e.g. Georgetown, USA" />
        </label>
        <label className="field">
          <span>Assigned Date</span>
          <input type="date" value={form.assigned_date} onChange={set("assigned_date")} />
        </label>
      </div>
      <label className="field">
        <span>Notes</span>
        <textarea value={form.notes} onChange={set("notes")} placeholder="Key details about this project…" />
      </label>
      <FormActions
        busy={busy}
        submitLabel={project ? "Save changes" : "Add project"}
        onCancel={onCancel}
      />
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
          task ? "Task updated successfully" : "Task added successfully"
        );
      }}
    >
      <FormError error={error} />
      <label className="field">
        <span>
          Task <span className="req">*</span>
        </span>
        <input type="text" value={form.title} onChange={set("title")} placeholder="e.g. Complete on-page SEO for the homepage" required autoFocus />
      </label>
      <div className="form-grid">
        <div className="field">
          <span>Category</span>
          <CategorySelect
            value={form.category}
            onChange={(category) => setForm({ ...form, category })}
          />
        </div>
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
        <textarea value={form.notes} onChange={set("notes")} placeholder="Any extra details about this task…" />
      </label>
      <FormActions
        busy={busy}
        submitLabel={task ? "Save changes" : "Add task"}
        onCancel={onCancel}
      />
    </form>
  );
}

export function LogForm({ log, projects, defaultProjectId, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    project_id: log?.project_id || defaultProjectId || projects[0]?.id || "",
    category: log?.category || "Other",
    description: log?.description || "",
    work_date: log ? istDateString(log.created_at) : todayIST(),
    work_time: log ? istTimeString(log.created_at) : istTimeString(),
  });
  const { busy, error, run } = useSubmit(onDone, showToast);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (projects.length === 0) {
    return (
      <p className="muted">
        Please add a project first, then you can log your work.
      </p>
    );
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
          log ? "Work log entry updated successfully" : "Work entry added successfully"
        );
      }}
    >
      <FormError error={error} />
      <div className="form-grid">
        <label className="field">
          <span>Project</span>
          <select value={form.project_id} onChange={set("project_id")}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>Category</span>
          <CategorySelect
            value={form.category}
            onChange={(category) => setForm({ ...form, category })}
          />
        </div>
      </div>
      <label className="field">
        <span>
          Work completed <span className="req">*</span>
        </span>
        <textarea
          value={form.description}
          onChange={set("description")}
          placeholder={"e.g.\n1. Published 2 location pages for Austin and Dallas\n2. Checked rankings — 5 keywords are now in the top 10"}
          rows={7}
          required
          autoFocus
        />
        <span className="field-hint">
          Write or paste it exactly as you want it to appear — line breaks
          and numbering are kept as written.
        </span>
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Work date</span>
          <input
            type="date"
            value={form.work_date}
            max={todayIST()}
            onChange={set("work_date")}
            required
          />
        </label>
        <label className="field">
          <span>Work time</span>
          <input type="time" value={form.work_time} onChange={set("work_time")} required />
        </label>
      </div>
      <p className="form-hint">
        <ClockIcon size={14} />
        Defaults to today and the current time (India time). Change the date to
        add work for a day you missed.
      </p>
      <div className="form-actions">
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? (
            "Saving…"
          ) : (
            <>
              <PlusIcon size={16} strokeWidth={2.4} />
              {log ? "Save changes" : "Add work entry"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
