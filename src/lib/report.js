import { istDateString, formatDateOnly, formatIST, monthLabel } from "./util";

/**
 * Builds a work report for a date range (professional English, ready to send).
 * Supports one project or all projects together.
 *
 * Input:
 *   projects: [{...project}] included in the report (1 = single project)
 *   from, to: YYYY-MM-DD (Asia/Kolkata), inclusive
 *   logs: work log entries (any order, filtered here by work date)
 *   tasks: tasks of the included project(s)
 */
export function buildRangeReport({ projects, from, to, logs, tasks, allProjects = false }) {
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const isAll = allProjects || projects.length !== 1;
  const title = isAll ? "All Projects" : projects[0].name;

  const rangeLogs = logs
    .filter((l) => {
      const d = istDateString(l.created_at);
      return d >= from && d <= to;
    })
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((l) => ({ ...l, project_name: projectById.get(l.project_id)?.name || "" }));

  const doneTasks = tasks
    .filter(
      (t) =>
        t.status === "done" &&
        t.completed_at &&
        istDateString(t.completed_at) >= from &&
        istDateString(t.completed_at) <= to
    )
    .sort((a, b) => a.completed_at.localeCompare(b.completed_at))
    .map((t) => ({ ...t, project_name: projectById.get(t.project_id)?.name || "" }));

  const openTasks = tasks
    .filter((t) => t.status !== "done")
    .map((t) => ({ ...t, project_name: projectById.get(t.project_id)?.name || "" }));

  const categoryMap = {};
  for (const log of rangeLogs) {
    categoryMap[log.category] = (categoryMap[log.category] || 0) + 1;
  }
  const categoryCounts = Object.entries(categoryMap)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const activeDays = new Set(rangeLogs.map((l) => istDateString(l.created_at))).size;
  const totalTasks = tasks.length;
  const doneTotal = tasks.filter((t) => t.status === "done").length;
  const summary = {
    totalEntries: rangeLogs.length,
    activeDays,
    doneTasks: doneTasks.length,
    inProgressTasks: tasks.filter((t) => t.status === "in_progress").length,
    pendingTasks: tasks.filter((t) => t.status === "pending").length,
    openTasks: openTasks.length,
    totalTasks,
    completionPct: totalTasks ? Math.round((doneTotal / totalTasks) * 100) : 0,
    categoryCounts,
  };

  const periodLabel = `${formatDateOnly(from)} to ${formatDateOnly(to)}`;
  const generatedAt = formatIST(new Date().toISOString());

  /* ---------------- plain-text version (Copy button) ---------------- */
  const lines = [];
  lines.push(`SEO Work Report — ${title}`);
  lines.push(`Period: ${periodLabel}`);
  if (!isAll) {
    const project = projects[0];
    if (project.website) lines.push(`Website: ${project.website}`);
    if (project.client) lines.push(`Client / Company: ${project.client}`);
    if (project.location) lines.push(`Location: ${project.location}`);
    if (project.assigned_date) {
      lines.push(`Project assigned on: ${formatDateOnly(project.assigned_date)}`);
    }
  } else {
    lines.push(`Projects included: ${projects.map((p) => p.name).join(", ")}`);
  }
  lines.push(`Generated on: ${generatedAt}`);
  lines.push("");
  lines.push("Summary");
  lines.push("-------");
  lines.push(`Total work entries: ${summary.totalEntries}`);
  lines.push(`Active working days: ${summary.activeDays}`);
  lines.push(`Tasks completed in this period: ${summary.doneTasks}`);
  lines.push(`Tasks in progress: ${summary.inProgressTasks}`);
  lines.push(`Tasks pending: ${summary.pendingTasks}`);
  lines.push(`Overall task completion: ${summary.completionPct}%`);
  if (categoryCounts.length) {
    lines.push("");
    lines.push("Work by Category");
    lines.push("----------------");
    for (const { category, count } of categoryCounts) {
      lines.push(`- ${category}: ${count}`);
    }
  }
  lines.push("");
  lines.push("Date-wise Work Details");
  lines.push("----------------------");
  if (rangeLogs.length === 0) {
    lines.push("No work entries recorded in this period.");
  } else {
    let currentDate = "";
    for (const log of rangeLogs) {
      const date = istDateString(log.created_at);
      if (date !== currentDate) {
        currentDate = date;
        lines.push("");
        lines.push(formatDateOnly(date));
      }
      const time = formatIST(log.created_at).split(", ").slice(1).join(", ");
      const proj = isAll && log.project_name ? ` (${log.project_name})` : "";
      lines.push(`- [${log.category}]${proj} ${log.description}${time ? ` (${time})` : ""}`);
    }
  }
  lines.push("");
  lines.push("Tasks Completed / Approved");
  lines.push("--------------------------");
  if (doneTasks.length === 0) {
    lines.push("No tasks marked completed in this period.");
  } else {
    for (const task of doneTasks) {
      const proj = isAll && task.project_name ? ` (${task.project_name})` : "";
      lines.push(
        `- [${task.category}]${proj} ${task.title} — completed on ${formatDateOnly(istDateString(task.completed_at))}`
      );
    }
  }
  lines.push("");
  lines.push("Work in Progress / Pending");
  lines.push("--------------------------");
  if (openTasks.length === 0) {
    lines.push("No pending tasks.");
  } else {
    for (const task of openTasks) {
      const status = task.status === "in_progress" ? "In Progress" : "Pending";
      const proj = isAll && task.project_name ? ` (${task.project_name})` : "";
      lines.push(
        `- [${task.category}]${proj} ${task.title} — ${status}${task.due_date ? ` (due ${formatDateOnly(task.due_date)})` : ""}`
      );
    }
  }

  return {
    title,
    isAll,
    from,
    to,
    periodLabel,
    generatedAt,
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      website: p.website || "",
      client: p.client || "",
      location: p.location || "",
      assigned_date: p.assigned_date || null,
    })),
    summary,
    logs: rangeLogs,
    doneTasks,
    openTasks,
    text: lines.join("\n"),
  };
}

/** Backward-compatible monthly wrapper. */
export function buildMonthlyReport({ project, month, logs, tasks }) {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const report = buildRangeReport({
    projects: [project],
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
    logs,
    tasks,
  });
  return {
    ...report,
    month,
    monthLabel: monthLabel(month),
    text: report.text.replace("SEO Work Report", "Monthly SEO Work Report"),
  };
}
