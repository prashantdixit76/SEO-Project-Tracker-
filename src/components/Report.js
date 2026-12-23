"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { currentMonthIST, monthLabel } from "@/lib/util";
import { Empty } from "./ui";

export default function Report({ projects, showToast }) {
  const [projectId, setProjectId] = useState("");
  const [month, setMonth] = useState(currentMonthIST());
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!projectId && projects.length > 0) setProjectId(projects[0].id);
  }, [projects, projectId]);

  useEffect(() => {
    if (!projectId || !month) return;
    let cancelled = false;
    setBusy(true);
    api(`/api/report?projectId=${encodeURIComponent(projectId)}&month=${month}`)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, month]);

  async function copyReport() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.text);
      showToast("Report copy ho gayi ✓ Ab kahin bhi paste kar do");
    } catch {
      showToast("Copy nahi hua. Report select karke manually copy karo.");
    }
  }

  function downloadReport() {
    if (!report) return;
    const safeName = report.project.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
    const blob = new Blob([report.text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}-SEO-Report-${month}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Report download ho gayi ✓");
  }

  if (projects.length === 0) {
    return <Empty>Report ke liye pehle ek project add karo.</Empty>;
  }

  return (
    <div>
      <div className="card">
        <h2>Monthly Report banao</h2>
        <p className="muted small">
          Project aur month chuno — report apne aap ban jayegi (date-wise kaam, category summary,
          done tasks). Report professional English me hogi, seedha bhej sakte ho.
        </p>
        <div className="filters" style={{ marginTop: 12, marginBottom: 0 }}>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          <button className="btn btn-primary" onClick={copyReport} disabled={!report || busy}>
            📋 Copy karo
          </button>
          <button className="btn" onClick={downloadReport} disabled={!report || busy}>
            ⬇ Download (.md)
          </button>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      {report && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>
              {report.project.name} — {monthLabel(month)}
            </h2>
            <div className="row small">
              <span className="badge badge-category">{report.summary.totalEntries} work entries</span>
              <span className="badge badge-done">{report.summary.doneTasks} tasks done</span>
              <span className="badge badge-pending">{report.summary.openTasks} pending</span>
            </div>
          </div>
          <div className="report-text">{report.text}</div>
        </div>
      )}
      {busy && !report && <p className="muted">Report ban rahi hai…</p>}
    </div>
  );
}
