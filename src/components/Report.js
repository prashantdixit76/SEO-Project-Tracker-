"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { currentMonthIST, monthLabel } from "@/lib/util";
import { Empty, Loading } from "./ui";
import {
  CopyIcon,
  DownloadIcon,
  ChartIcon,
  AlertIcon,
  FolderIcon,
} from "./icons";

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
      showToast("Report copied successfully. You can now paste it anywhere.");
    } catch {
      showToast("Copy failed. Please select the report text and copy it manually.");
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
    showToast("Report downloaded successfully");
  }

  if (projects.length === 0) {
    return (
      <Empty icon={<FolderIcon size={24} />} title="No projects yet">
        Please add a project first, then you can generate its monthly report
        here.
      </Empty>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-head">
          <div className="head-text">
            <h2>Generate Monthly Report</h2>
            <p>
              Select a project and month — the report is generated automatically
              with date-wise work details, a category summary and completed
              tasks, ready to send.
            </p>
          </div>
        </div>
        <div className="report-controls">
          <label className="field">
            <span>Project</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Month</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          <button className="btn btn-primary" onClick={copyReport} disabled={!report || busy}>
            <CopyIcon size={16} />
            Copy Report
          </button>
          <button className="btn" onClick={downloadReport} disabled={!report || busy}>
            <DownloadIcon size={16} />
            Download (.md)
          </button>
        </div>
      </div>

      {error && (
        <div className="error-box" role="alert">
          <AlertIcon size={17} />
          <span>{error}</span>
        </div>
      )}

      {busy && !report && <Loading label="Generating report…" />}

      {report && (
        <div className="card report-doc">
          <div className="report-doc-head">
            <div>
              <div className="doc-kicker">Monthly SEO Work Report</div>
              <h2>{report.project.name}</h2>
            </div>
            <div className="doc-month">{monthLabel(month)}</div>
          </div>
          <div className="summary-chips">
            <span className="badge badge-category">
              <ChartIcon size={12} />
              {report.summary.totalEntries} work entries
            </span>
            <span className="badge badge-done">
              <span className="dot" />
              {report.summary.doneTasks} tasks done
            </span>
            <span className="badge badge-pending">
              <span className="dot" />
              {report.summary.openTasks} pending
            </span>
          </div>
          <div className="report-text">{report.text}</div>
        </div>
      )}
    </div>
  );
}
