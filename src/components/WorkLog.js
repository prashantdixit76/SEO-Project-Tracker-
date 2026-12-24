"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { formatDateOnly, istDateString, todayIST } from "@/lib/util";
import {
  Modal,
  CategoryBadge,
  Empty,
  Loading,
  SearchInput,
  formatTimeIST,
} from "./ui";
import { LogForm } from "./forms";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  CalendarIcon,
  ClipboardIcon,
  AlertIcon,
  XIcon,
} from "./icons";

export default function WorkLog({ projects, showToast, refreshKey }) {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [allCategories, setAllCategories] = useState([]);
  const [modal, setModal] = useState(null); // {type:'add'} | {type:'edit', log}

  const projectName = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects]
  );

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (projectFilter) params.set("projectId", projectFilter);
    if (dateFilter) params.set("date", dateFilter);
    if (search.trim()) params.set("search", search.trim());
    try {
      const data = await api(`/api/logs?${params.toString()}`);
      setLogs(data.logs);
    } catch (err) {
      setError(err.message);
    }
  }, [projectFilter, dateFilter, search]);

  useEffect(() => {
    api("/api/categories")
      .then((d) => setAllCategories(d.categories || []))
      .catch(() => {});
  }, [refreshKey]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, refreshKey, search]);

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

  const grouped = useMemo(() => {
    if (!logs) return [];
    const map = new Map();
    for (const log of logs) {
      if (categoryFilter && log.category !== categoryFilter) continue;
      const date = istDateString(log.created_at);
      if (!map.has(date)) map.set(date, []);
      map.get(date).push(log);
    }
    return [...map.entries()];
  }, [logs, categoryFilter]);

  const today = todayIST();
  const hasFilters = Boolean(projectFilter || dateFilter || search || categoryFilter);

  return (
    <div>
      <div className="card filter-card">
        <div className="filters">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
          />
          <SearchInput
            className="grow"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search work entries…"
          />
          {hasFilters && (
            <button
              className="btn"
              onClick={() => {
                setProjectFilter("");
                setDateFilter("");
                setSearch("");
                setCategoryFilter("");
              }}
            >
              <XIcon size={15} />
              Clear Filters
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
            <PlusIcon size={16} strokeWidth={2.4} />
            Add Work
          </button>
        </div>
      </div>

      {error && (
        <div className="error-box" role="alert">
          <AlertIcon size={17} />
          <span>{error}</span>
        </div>
      )}
      {!logs ? (
        <Loading label="Loading work log…" />
      ) : logs.length === 0 || grouped.length === 0 ? (
        <Empty
          icon={<ClipboardIcon size={24} />}
          title={hasFilters ? "No matching entries" : "No work logged yet"}
          action={
            !hasFilters ? (
              <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
                <PlusIcon size={16} strokeWidth={2.4} />
                Add today&apos;s first entry
              </button>
            ) : undefined
          }
        >
          {hasFilters
            ? "No entries match the selected filters. Try clearing a filter."
            : "Your daily work entries will appear here, grouped by date."}
        </Empty>
      ) : (
        grouped.map(([date, entries]) => (
          <div className="card" key={date}>
            <div className="day-head">
              <span className="day-icon">
                <CalendarIcon size={18} />
              </span>
              <h2>{formatDateOnly(date)}</h2>
              {date === today && <span className="today-tag">Today</span>}
              <span className="muted small">
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <ul className="timeline">
              {entries.map((l) => (
                <li key={l.id}>
                  <span className="t-dot" />
                  <div className="t-head">
                    <span className="t-time">{formatTimeIST(l.created_at)}</span>
                    <span className="t-project">
                      {projectName.get(l.project_id) || "Project"}
                    </span>
                    <CategoryBadge category={l.category} />
                  </div>
                  <p className="t-desc">{l.description}</p>
                  <div className="t-actions">
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => setModal({ type: "edit", log: l })}
                    >
                      <PencilIcon size={13} />
                      Edit
                    </button>
                    <button
                      className="btn btn-sm btn-danger-ghost"
                      onClick={() => deleteLog(l)}
                    >
                      <TrashIcon size={13} />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      {modal && (
        <Modal
          title={modal.type === "add" ? "Add Work" : "Edit Work Log Entry"}
          subtitle={
            modal.type === "add"
              ? "Record what you worked on. Date and time are saved automatically."
              : "Update this work log entry."
          }
          onClose={() => setModal(null)}
        >
          <LogForm
            log={modal.log}
            projects={projects}
            defaultProjectId={projectFilter || undefined}
            onDone={() => {
              setModal(null);
              load();
            }}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
    </div>
  );
}
