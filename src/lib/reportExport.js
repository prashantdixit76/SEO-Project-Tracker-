import { formatDateOnly, formatIST, istDateString } from "./util.js";

/**
 * Report downloads: real PDF (jsPDF + autotable) and Word-compatible DOC
 * (HTML blob with inline styles). All user content is escaped in DOC;
 * PDF text is drawn as plain text by jsPDF.
 */

const NAVY = [11, 18, 32];
const INDIGO = [79, 70, 229];
const SLATE = [100, 116, 139];
const LIGHT = [241, 245, 249];
const GREEN = [21, 128, 61];
const AMBER = [180, 83, 9];

export function reportFilename(report, ext) {
  const safe = report.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "Project";
  return `${safe}-SEO-Report-${report.from}-to-${report.to}.${ext}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape HTML and keep the writer's line breaks exactly as written. */
function escapeHtmlWithBreaks(value) {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

function timeLabel(iso) {
  return formatIST(iso).split(", ").slice(1).join(", ");
}

function metaLines(report) {
  const lines = [`Period: ${report.periodLabel}`];
  if (!report.isAll) {
    const p = report.projects[0] || {};
    if (p.website) lines.push(`Website: ${p.website}`);
    if (p.client) lines.push(`Client / Company: ${p.client}`);
    if (p.location) lines.push(`Location: ${p.location}`);
    if (p.assigned_date) lines.push(`Project assigned on: ${formatDateOnly(p.assigned_date)}`);
  } else {
    lines.push(`Projects included: ${report.projects.map((p) => p.name).join(", ")}`);
  }
  lines.push(`Generated on: ${report.generatedAt}`);
  return lines;
}

function statCards(report) {
  const s = report.summary;
  return [
    { label: "Work Entries", value: String(s.totalEntries) },
    { label: "Active Days", value: String(s.activeDays) },
    { label: "Tasks Completed", value: String(s.doneTasks) },
    { label: "In Progress / Pending", value: `${s.inProgressTasks} / ${s.pendingTasks}` },
    { label: "Overall Completion", value: `${s.completionPct}%` },
  ];
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

export async function buildReportPdf(report) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 16;
    }
  };

  const sectionTitle = (text) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(...NAVY);
    doc.text(text, margin, y);
    doc.setDrawColor(...INDIGO);
    doc.setLineWidth(0.7);
    doc.line(margin, y + 2.2, margin + 16, y + 2.2);
    y += 8;
  };

  /* Header band */
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 40, "F");
  doc.setFillColor(...INDIGO);
  doc.rect(0, 40, pageW, 1.6, "F");
  doc.setTextColor(165, 180, 252);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("SEO PROJECT TRACKER  ·  SEO WORK REPORT", margin, 13);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(report.title, margin, 23);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(report.periodLabel, margin, 31);
  doc.setFontSize(8.5);
  doc.text(`Generated on ${report.generatedAt}`, pageW - margin, 31, { align: "right" });
  y = 50;

  /* Meta lines (website / client / assigned date etc.) */
  const meta = metaLines(report).slice(1, -1);
  if (meta.length) {
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE);
    for (const line of meta) {
      doc.text(line, margin, y);
      y += 5;
    }
    y += 2;
  }

  /* Summary stat cards */
  sectionTitle("Summary");
  const cards = statCards(report);
  const gap = 3;
  const cardW = (contentW - gap * (cards.length - 1)) / cards.length;
  const cardH = 20;
  ensureSpace(cardH + 4);
  cards.forEach((card, i) => {
    const x = margin + i * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, cardH, 2, 2, "FD");
    doc.setFillColor(...INDIGO);
    doc.rect(x, y, cardW, 1.4, "F");
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(card.value, x + cardW / 2, y + 10.5, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE);
    const labelLines = doc.splitTextToSize(card.label, cardW - 4);
    doc.text(labelLines, x + cardW / 2, y + 15.5, { align: "center" });
  });
  y += cardH + 8;

  /* Category bar chart */
  const cats = report.summary.categoryCounts;
  sectionTitle("Work by Category");
  if (cats.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text("No work entries recorded in this period.", margin, y);
    y += 8;
  } else {
    const max = Math.max(...cats.map((c) => c.count));
    const labelW = 48;
    const barMaxW = contentW - labelW - 14;
    for (const { category, count } of cats) {
      ensureSpace(8);
      doc.setFontSize(9.5);
      doc.setTextColor(...NAVY);
      doc.setFont("helvetica", "normal");
      doc.text(category, margin, y + 3.4, { maxWidth: labelW - 3 });
      doc.setFillColor(...LIGHT);
      doc.roundedRect(margin + labelW, y, barMaxW, 4.6, 1.2, 1.2, "F");
      doc.setFillColor(...INDIGO);
      const w = Math.max(4, (count / max) * barMaxW);
      doc.roundedRect(margin + labelW, y, w, 4.6, 1.2, 1.2, "F");
      doc.setFont("helvetica", "bold");
      doc.text(String(count), margin + labelW + barMaxW + 3, y + 3.6);
      y += 7.4;
    }
    y += 3;
  }

  /* Date-wise work table */
  sectionTitle("Date-wise Work Details");
  if (report.logs.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text("No entries in this period.", margin, y);
    y += 8;
  } else {
    const head = report.isAll
      ? [["Date", "Time", "Project", "Category", "Work Completed"]]
      : [["Date", "Time", "Category", "Work Completed"]];
    const body = report.logs.map((l) => {
      const base = [formatDateOnly(istDateString(l.created_at)), timeLabel(l.created_at)];
      return report.isAll
        ? [...base, l.project_name, l.category, l.description]
        : [...base, l.category, l.description];
    });
    autoTable(doc, {
      startY: y,
      head,
      body,
      margin: { left: margin, right: margin, bottom: 16 },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.4, textColor: [30, 41, 59] },
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: report.isAll
        ? { 0: { cellWidth: 24 }, 1: { cellWidth: 18 }, 2: { cellWidth: 30 }, 3: { cellWidth: 30 } }
        : { 0: { cellWidth: 26 }, 1: { cellWidth: 20 }, 2: { cellWidth: 34 } },
    });
    y = doc.lastAutoTable.finalY + 9;
  }

  /* Completed tasks */
  sectionTitle("Tasks Completed / Approved");
  if (report.doneTasks.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text("No tasks marked completed in this period.", margin, y);
    y += 8;
  } else {
    autoTable(doc, {
      startY: y,
      head: [report.isAll ? ["Task", "Project", "Category", "Completed On"] : ["Task", "Category", "Completed On"]],
      body: report.doneTasks.map((t) =>
        report.isAll
          ? [t.title, t.project_name, t.category, formatDateOnly(istDateString(t.completed_at))]
          : [t.title, t.category, formatDateOnly(istDateString(t.completed_at))]
      ),
      margin: { left: margin, right: margin, bottom: 16 },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.4, textColor: [30, 41, 59] },
      headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold", fontSize: 9 },
      alternateRowStyles: { fillColor: [240, 253, 244] },
    });
    y = doc.lastAutoTable.finalY + 9;
  }

  /* Open tasks */
  sectionTitle("Work in Progress / Pending");
  if (report.openTasks.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text("No pending tasks.", margin, y);
    y += 8;
  } else {
    autoTable(doc, {
      startY: y,
      head: [
        report.isAll
          ? ["Task", "Project", "Category", "Status", "Due Date"]
          : ["Task", "Category", "Status", "Due Date"],
      ],
      body: report.openTasks.map((t) => {
        const status = t.status === "in_progress" ? "In Progress" : "Pending";
        const due = t.due_date ? formatDateOnly(t.due_date) : "—";
        return report.isAll
          ? [t.title, t.project_name, t.category, status, due]
          : [t.title, t.category, status, due];
      }),
      margin: { left: margin, right: margin, bottom: 16 },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.4, textColor: [30, 41, 59] },
      headStyles: { fillColor: AMBER, textColor: 255, fontStyle: "bold", fontSize: 9 },
      alternateRowStyles: { fillColor: [255, 251, 235] },
    });
    y = doc.lastAutoTable.finalY + 9;
  }

  /* Footer with page numbers */
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...SLATE);
    doc.text(
      `SEO Project Tracker · ${report.title} · ${report.periodLabel}`,
      margin,
      pageH - 8
    );
    doc.text(`Page ${i} of ${total}`, pageW - margin, pageH - 8, { align: "right" });
  }
  return doc;
}

export async function downloadReportPdf(report) {
  const doc = await buildReportPdf(report);
  doc.save(reportFilename(report, "pdf"));
}

/* ------------------------------------------------------------------ */
/* DOC (Word-compatible HTML)                                          */
/* ------------------------------------------------------------------ */

export function buildReportDocHtml(report) {
  const s = report.summary;
  const cats = s.categoryCounts;
  const max = cats.length ? Math.max(...cats.map((c) => c.count)) : 1;

  const statCells = statCards(report)
    .map(
      (c) => `<td style="border:1px solid #e2e8f0;background:#f8fafc;padding:12px 8px;text-align:center;width:20%;">
        <div style="font-size:20pt;font-weight:bold;color:#0b1220;">${escapeHtml(c.value)}</div>
        <div style="font-size:8.5pt;color:#64748b;">${escapeHtml(c.label)}</div>
      </td>`
    )
    .join("");

  const catRows = cats.length
    ? cats
        .map(({ category, count }) => {
          const pct = Math.max(4, Math.round((count / max) * 100));
          return `<tr>
            <td style="padding:4px 8px 4px 0;font-size:10pt;color:#0f172a;width:170px;">${escapeHtml(category)}</td>
            <td style="padding:4px 0;">
              <table cellpadding="0" cellspacing="0" style="width:100%;"><tr>
                <td style="background:#4f46e5;height:12px;width:${pct}%;font-size:1px;">&nbsp;</td>
                <td style="background:#f1f5f9;height:12px;width:${100 - pct}%;font-size:1px;">&nbsp;</td>
              </tr></table>
            </td>
            <td style="padding:4px 0 4px 10px;font-size:10pt;font-weight:bold;color:#0f172a;width:36px;">${count}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td style="font-size:10pt;color:#64748b;">No work entries recorded in this period.</td></tr>`;

  const th = (t) =>
    `<th style="background:#0b1220;color:#ffffff;padding:7px 9px;font-size:9.5pt;text-align:left;">${t}</th>`;
  const td = (t, i) =>
    `<td style="padding:6px 9px;font-size:9.5pt;color:#1e293b;border-bottom:1px solid #e5e7eb;${i % 2 ? "background:#f8fafc;" : ""}">${t}</td>`;

  const workHead = report.isAll
    ? `<tr>${th("Date")}${th("Time")}${th("Project")}${th("Category")}${th("Work Completed")}</tr>`
    : `<tr>${th("Date")}${th("Time")}${th("Category")}${th("Work Completed")}</tr>`;
  const workRows = report.logs.length
    ? report.logs
        .map((l, i) => {
          const cells = [
            escapeHtml(formatDateOnly(istDateString(l.created_at))),
            escapeHtml(timeLabel(l.created_at)),
            ...(report.isAll ? [escapeHtml(l.project_name)] : []),
            escapeHtml(l.category),
            escapeHtmlWithBreaks(l.description),
          ];
          return `<tr>${cells.map((c) => td(c, i)).join("")}</tr>`;
        })
        .join("")
    : `<tr><td colspan="5" style="padding:8px 9px;font-size:10pt;color:#64748b;">No entries in this period.</td></tr>`;

  const doneRows = report.doneTasks.length
    ? report.doneTasks
        .map(
          (t) =>
            `<li style="font-size:10.5pt;color:#1e293b;margin-bottom:4px;"><b>[${escapeHtml(t.category)}]</b>${
              report.isAll && t.project_name ? ` (${escapeHtml(t.project_name)})` : ""
            } ${escapeHtmlWithBreaks(t.title)} — completed on ${escapeHtml(formatDateOnly(istDateString(t.completed_at)))}</li>`
        )
        .join("")
    : `<li style="font-size:10.5pt;color:#64748b;">No tasks marked completed in this period.</li>`;

  const openRows = report.openTasks.length
    ? report.openTasks
        .map((t) => {
          const status = t.status === "in_progress" ? "In Progress" : "Pending";
          return `<li style="font-size:10.5pt;color:#1e293b;margin-bottom:4px;"><b>[${escapeHtml(t.category)}]</b>${
            report.isAll && t.project_name ? ` (${escapeHtml(t.project_name)})` : ""
          } ${escapeHtmlWithBreaks(t.title)} — ${status}${t.due_date ? ` (due ${escapeHtml(formatDateOnly(t.due_date))})` : ""}</li>`;
        })
        .join("")
    : `<li style="font-size:10.5pt;color:#64748b;">No pending tasks.</li>`;

  const h2 = (t) =>
    `<h2 style="font-size:14pt;color:#0b1220;border-bottom:2px solid #4f46e5;padding-bottom:4px;margin:22px 0 10px;">${t}</h2>`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>SEO Work Report — ${escapeHtml(report.title)}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;margin:36px;color:#0f172a;">
  <table cellpadding="0" cellspacing="0" style="width:100%;background:#0b1220;">
    <tr><td style="padding:20px 22px;">
      <div style="font-size:9pt;font-weight:bold;color:#a5b4fc;letter-spacing:1px;">SEO PROJECT TRACKER &middot; SEO WORK REPORT</div>
      <div style="font-size:22pt;font-weight:bold;color:#ffffff;margin-top:4px;">${escapeHtml(report.title)}</div>
      <div style="font-size:11pt;color:#cbd5e1;margin-top:2px;">${escapeHtml(report.periodLabel)}</div>
    </td></tr>
  </table>
  <p style="font-size:10pt;color:#475569;margin:12px 0 0;">${metaLines(report)
    .slice(1)
    .map(escapeHtml)
    .join("<br>")}</p>

  ${h2("Summary")}
  <table cellpadding="0" cellspacing="6" style="width:100%;"><tr>${statCells}</tr></table>

  ${h2("Work by Category")}
  <table cellpadding="0" cellspacing="0" style="width:100%;">${catRows}</table>

  ${h2("Date-wise Work Details")}
  <table cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #e5e7eb;">${workHead}${workRows}</table>

  ${h2("Tasks Completed / Approved")}
  <ul style="margin:0;padding-left:20px;">${doneRows}</ul>

  ${h2("Work in Progress / Pending")}
  <ul style="margin:0;padding-left:20px;">${openRows}</ul>

  <p style="font-size:8.5pt;color:#94a3b8;margin-top:28px;border-top:1px solid #e5e7eb;padding-top:8px;">
    Generated by SEO Project Tracker &middot; ${escapeHtml(report.title)} &middot; ${escapeHtml(report.periodLabel)}
  </p>
</body></html>`;
}

export function downloadReportDoc(report) {
  const blob = new Blob(["\ufeff", buildReportDocHtml(report)], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = reportFilename(report, "doc");
  a.click();
  URL.revokeObjectURL(url);
}
