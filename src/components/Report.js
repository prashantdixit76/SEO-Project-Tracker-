"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { todayIST, currentMonthIST, formatDateOnly, istDateString } from "@/lib/util";
import { downloadReportPdf, downloadReportDoc } from "@/lib/reportExport";
import { Empty, Loading, CategoryBadge, formatTimeIST } from "./ui";
import {
  CopyIcon,
  DownloadIcon,
  AlertIcon,
  FolderIcon,
  FileTextIcon,
  CalendarIcon,
} from "./icons";

function shiftDate(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function monthRange(yyyyMm) {
  const [y, m] = yyyyMm.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${yyyyMm}-01`, to: `${yyyyMm}-${String(last).padStart(2, "0")}` };
}

export default function Report({ projects, showToast }) {
  const today = todayIST();
  const [projectId, setProjectId] = useState("");
  const [from, setFrom] = useState(`${currentMonthIST()}-01`);
  const [to, setTo] = useState(today);
  const [preset, setPreset] = useState("this-month");
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    if (!projectId && projects.length > 0) setProjectId(projects[0].id);
  }, [projects, projectId]);

  useEffect(() => {
    if (!projectId || !from || !to) return;
    if (from > to) {
      setError("The From date cannot be after the To date.");
      return;
    }
    let cancelled = false;
    setBusy(true);
    api(
      `/api/report?projectId=${encodeURIComponent(projectId)}&from=${from}&to=${to}`
    )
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
  }, [projectId, from, to]);

  function applyPreset(key) {
    setPreset(key);
    if (key === "this-month") {
      setFrom(`${currentMonthIST()}-01`);
      setTo(today);
    } else if (key === "last-month") {
      const [y, m] = currentMonthIST().split("-").map(Number);
      const prev = new Date(Date.UTC(y, m - 2, 1));
      const key2 = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
      const range = monthRange(key2);
      setFrom(range.from);
      setTo(range.to);
    } else if (key === "last-30") {
      setFrom(shiftDate(today, -29));
      setTo(today);
    }
  }

  async function copyReport() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.text);
      showToast("Report copied successfully. You can now paste it anywhere.");
    } catch {
      showToast("Copy failed. Please download the PDF or DOC instead.");
    }
  }

  async function downloadPdf() {
    if (!report) return;
    setDownloading("pdf");
    try {
      await downloadReportPdf(report);
      showToast("PDF report downloaded successfully");
    } catch {
      showToast("PDF download failed. Please try again.");
    } finally {
      setDownloading("");
    }
  }

  function downloadDoc() {
    if (!report) return;
    try {
      downloadReportDoc(report);
      showToast("DOC report downloaded successfully");
    } catch {
      showToast("DOC download failed. Please try again.");
    }
  }

  const maxCategory = useMemo(
    () =>
      report?.summary.categoryCounts.length
        ? Math.max(...report.summary.categoryCounts.map((c) => c.count))
        : 1,
    [report]
  );

  if (projects.length === 0) {
    return (
      <Empty icon={<FolderIcon size={24} />} title="No projects yet">
        Please add a project first, then you can generate its report here.
      </Empty>
    );
  }

  const stats = report
    ? [
        { label: "Work Entries", value: report.summary.totalEntries },
        { label: "Active Days", value: report.summary.activeDays },
        { label: "Tasks Completed", value: report.summary.doneTasks },
        {
          label: "In Progress / Pending",
          value: `${report.summary.inProgressTasks} / ${report.summary.pendingTasks}`,
        },
        { label: "Overall Completion", value: `${report.summary.completionPct}%` },
      ]
    : [];

  return (
    <div>
      <div className="card">
        <div className="card-head">
          <div className="head-text">
            <h2>Generate Report</h2>
            <p>
              Choose a project (or all projects) and a date range — the report
              is generated automatically with a visual summary, date-wise work
              details and task status, ready to download as PDF or DOC.
            </p>
          </div>
        </div>

        <div className="preset-row" role="group" aria-label="Date range presets">
          {[
            ["this-month", "This Month"],
            ["last-month", "Last Month"],
            ["last-30", "Last 30 Days"],
            ["custom", "Custom Range"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={`preset-btn ${preset === key ? "active" : ""}`}
              onClick={() => (key === "custom" ? setPreset("custom") : applyPreset(key))}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="report-controls">
          <label className="field">
            <span>Project</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value="all">All Projects</option>
            </select>
          </label>
          <label className="field">
            <span>From Date</span>
            <input
              type="date"
              value={from}
              max={to || today}
              onChange={(e) => {
                setFrom(e.target.value);
                setPreset("custom");
              }}
            />
          </label>
          <label className="field">
            <span>To Date</span>
            <input
              type="date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => {
                setTo(e.target.value);
                setPreset("custom");
              }}
            />
          </label>
        </div>

        <div className="report-actions">
          <button
            className="btn btn-primary"
            onClick={downloadPdf}
            disabled={!report || busy || downloading === "pdf"}
          >
            <DownloadIcon size={16} />
            {downloading === "pdf" ? "Preparing PDF…" : "Download PDF"}
          </button>
          <button className="btn" onClick={downloadDoc} disabled={!report || busy}>
            <FileTextIcon size={16} />
            Download DOC
          </button>
          <button className="btn" onClick={copyReport} disabled={!report || busy}>
            <CopyIcon size={16} />
            Copy Report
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
              <div className="doc-kicker">SEO Work Report</div>
              <h2>{report.title}</h2>
              <div className="doc-meta">
                {!report.isAll && report.projects[0]?.website && (
                  <span>{report.projects[0].website}</span>
                )}
                {!report.isAll && report.projects[0]?.client && (
                  <span>{report.projects[0].client}</span>
                )}
                {!report.isAll && report.projects[0]?.location && (
                  <span>{report.projects[0].location}</span>
                )}
                {!report.isAll && report.projects[0]?.assigned_date && (
                  <span className="doc-assigned">
                    <CalendarIcon size={13} />
                    Assigned on {formatDateOnly(report.projects[0].assigned_date)}
                  </span>
                )}
                {report.isAll && (
                  <span>{report.projects.map((p) => p.name).join(" · ")}</span>
                )}
              </div>
            </div>
            <div className="doc-month">{report.periodLabel}</div>
          </div>

          <div className="report-stats">
            {stats.map((s) => (
              <div className="report-stat" key={s.label}>
                <div className="report-stat-value">{s.value}</div>
                <div className="report-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          <h3 className="report-section">Work by Category</h3>
          {report.summary.categoryCounts.length === 0 ? (
            <p className="muted small">No work entries recorded in this period.</p>
          ) : (
            <div className="category-bars">
              {report.summary.categoryCounts.map(({ category, count }) => (
                <div className="category-bar-row" key={category}>
                  <span className="category-bar-label">{category}</span>
                  <span className="category-bar-track">
                    <span
                      className="category-bar-fill"
                      style={{ width: `${Math.max(4, (count / maxCategory) * 100)}%` }}
                    />
                  </span>
                  <span className="category-bar-count">{count}</span>
                </div>
              ))}
            </div>
          )}

          <h3 className="report-section">Date-wise Work Details</h3>
          {report.logs.length === 0 ? (
            <p className="muted small">No entries in this period.</p>
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time</th>
                    {report.isAll && <th>Project</th>}
                    <th>Category</th>
                    <th>Work Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {report.logs.map((l) => (
                    <tr key={l.id}>
                      <td className="nowrap">{formatDateOnly(istDateString(l.created_at))}</td>
                      <td className="nowrap">{formatTimeIST(l.created_at)}</td>
                      {report.isAll && <td>{l.project_name}</td>}
                      <td>
                        <CategoryBadge category={l.category} />
                      </td>
                      <td>{l.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="report-section">Tasks Completed / Approved</h3>
          {report.doneTasks.length === 0 ? (
            <p className="muted small">No tasks marked completed in this period.</p>
          ) : (
            <ul className="report-list">
              {report.doneTasks.map((t) => (
                <li key={t.id}>
                  <CategoryBadge category={t.category} />
                  <span>
                    {report.isAll && t.project_name ? `(${t.project_name}) ` : ""}
                    {t.title} — completed on{" "}
                    {formatDateOnly(istDateString(t.completed_at))}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="report-section">Work in Progress / Pending</h3>
          {report.openTasks.length === 0 ? (
            <p className="muted small">No pending tasks.</p>
          ) : (
            <ul className="report-list">
              {report.openTasks.map((t) => (
                <li key={t.id}>
                  <CategoryBadge category={t.category} />
                  <span>
                    {report.isAll && t.project_name ? `(${t.project_name}) ` : ""}
                    {t.title} — {t.status === "in_progress" ? "In Progress" : "Pending"}
                    {t.due_date ? ` (due ${formatDateOnly(t.due_date)})` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="report-generated">Generated on {report.generatedAt}</p>
        </div>
      )}
    </div>
  );
}
