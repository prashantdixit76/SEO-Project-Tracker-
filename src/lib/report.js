import { istDateString, formatDateOnly, formatIST, monthLabel } from "./util";

/**
 * Builds the month-end work report (professional English, ready to send).
 * logs: work log entries for the month (any order)
 * tasks: all tasks of the project; done-in-month are picked out here.
 */
export function buildMonthlyReport({ project, month, logs, tasks }) {
  const monthLogs = logs
    .filter((l) => istDateString(l.created_at).startsWith(month))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const doneTasks = tasks
    .filter((t) => t.status === "done" && t.completed_at && istDateString(t.completed_at).startsWith(month))
    .sort((a, b) => a.completed_at.localeCompare(b.completed_at));

  const categoryCounts = {};
  for (const log of monthLogs) {
    categoryCounts[log.category] = (categoryCounts[log.category] || 0) + 1;
  }

  const byDate = {};
  for (const log of monthLogs) {
    const date = istDateString(log.created_at);
    if (!byDate[date]) byDate[date] = [];
    byDate[date].push(log);
  }

  const lines = [];
  lines.push(`Monthly SEO Work Report — ${project.name}`);
  lines.push(`Month: ${monthLabel(month)}`);
  if (project.website) lines.push(`Website: ${project.website}`);
  if (project.client) lines.push(`Client / Company: ${project.client}`);
  if (project.location) lines.push(`Location: ${project.location}`);
  lines.push("");

  lines.push("Summary of Work Done");
  lines.push("--------------------");
  if (monthLogs.length === 0) {
    lines.push("No work log entries recorded for this month.");
  } else {
    lines.push(`Total work entries: ${monthLogs.length}`);
    for (const [category, count] of Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])) {
      lines.push(`- ${category}: ${count}`);
    }
  }
  lines.push("");

  lines.push("Date-wise Work Details");
  lines.push("----------------------");
  if (monthLogs.length === 0) {
    lines.push("No entries.");
  } else {
    for (const date of Object.keys(byDate).sort()) {
      lines.push("");
      lines.push(formatDateOnly(date));
      for (const log of byDate[date]) {
        const time = formatIST(log.created_at).split(", ").slice(1).join(", ");
        lines.push(`- [${log.category}] ${log.description}${time ? ` (${time})` : ""}`);
      }
    }
  }
  lines.push("");

  lines.push("Tasks Completed / Approved");
  lines.push("--------------------------");
  if (doneTasks.length === 0) {
    lines.push("No tasks marked completed this month.");
  } else {
    for (const task of doneTasks) {
      lines.push(`- [${task.category}] ${task.title} — completed on ${formatDateOnly(istDateString(task.completed_at))}`);
    }
  }
  lines.push("");

  const openTasks = tasks.filter((t) => t.status !== "done");
  lines.push("Work in Progress / Pending");
  lines.push("--------------------------");
  if (openTasks.length === 0) {
    lines.push("No pending tasks.");
  } else {
    for (const task of openTasks) {
      const status = task.status === "in_progress" ? "In Progress" : "Pending";
      lines.push(`- [${task.category}] ${task.title} — ${status}${task.due_date ? ` (due ${formatDateOnly(task.due_date)})` : ""}`);
    }
  }

  return {
    text: lines.join("\n"),
    summary: {
      totalEntries: monthLogs.length,
      categoryCounts,
      doneTasks: doneTasks.length,
      openTasks: openTasks.length,
    },
    logs: monthLogs,
    doneTasks,
  };
}
