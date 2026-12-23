"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { formatIST, formatDateOnly, istDateString, todayIST } from "@/lib/util";
import { Modal, CategoryBadge, Empty } from "./ui";
import { LogForm } from "./forms";

export default function WorkLog({ projects, showToast, refreshKey }) {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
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
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, refreshKey, search]);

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

  const grouped = useMemo(() => {
    if (!logs) return [];
    const map = new Map();
    for (const log of logs) {
      const date = istDateString(log.created_at);
      if (!map.has(date)) map.set(date, []);
      map.get(date).push(log);
    }
    return [...map.entries()];
  }, [logs]);

  const today = todayIST();

  return (
    <div>
      <div className="filters">
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
          <option value="">Saare projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        <input
          type="search"
          className="grow"
          placeholder="Kaam search karo…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {(projectFilter || dateFilter || search) && (
          <button
            className="btn"
            onClick={() => {
              setProjectFilter("");
              setDateFilter("");
              setSearch("");
            }}
          >
            Filter hatao
          </button>
        )}
        <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
          + Aaj ka kaam add karo
        </button>
      </div>

      {error && <div className="error-box">{error}</div>}
      {!logs ? (
        <p className="muted">Work log load ho raha hai…</p>
      ) : logs.length === 0 ? (
        <Empty>
          {projectFilter || dateFilter || search
            ? "Filter se koi entry nahi mili."
            : "Abhi koi kaam log nahi hua. Aaj ka pehla kaam add karo."}
        </Empty>
      ) : (
        grouped.map(([date, entries]) => (
          <div className="card" key={date}>
            <h2>
              {date === today ? "Aaj — " : ""}
              {formatDateOnly(date)}
              <span className="muted small"> ({entries.length} {entries.length === 1 ? "entry" : "entries"})</span>
            </h2>
            {entries.map((l) => (
              <div className="list-item" key={l.id}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <strong>{projectName.get(l.project_id) || "Project"}</strong>
                    <CategoryBadge category={l.category} />
                    <span className="small muted">{formatIST(l.created_at)}</span>
                  </div>
                  <p style={{ margin: "4px 0 0" }}>{l.description}</p>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-sm" onClick={() => setModal({ type: "edit", log: l })}>Edit</button>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteLog(l)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        ))
      )}

      {modal && (
        <Modal
          title={modal.type === "add" ? "Aaj ka kaam add karo" : "Work log edit karo"}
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
