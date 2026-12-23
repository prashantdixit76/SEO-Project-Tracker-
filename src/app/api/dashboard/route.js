import { store } from "@/lib/db";
import { json, requireAuth } from "@/lib/api";
import { todayIST, istDateString, daysBetween } from "@/lib/util";

export async function GET() {
  const { response } = await requireAuth();
  if (response) return response;

  const [projects, tasks, logs] = await Promise.all([
    store.listProjects(),
    store.listTasks(),
    store.listLogs(),
  ]);
  const today = todayIST();
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  const projectsWithCounts = projects.map((p) => {
    const own = tasks.filter((t) => t.project_id === p.id);
    return {
      ...p,
      counts: {
        total: own.length,
        pending: own.filter((t) => t.status === "pending").length,
        in_progress: own.filter((t) => t.status === "in_progress").length,
        done: own.filter((t) => t.status === "done").length,
      },
    };
  });

  const todayLogs = logs
    .filter((l) => istDateString(l.created_at) === today)
    .map((l) => ({ ...l, project_name: projectName.get(l.project_id) || "" }));

  // Stuck = not done, and either overdue or sitting untouched for 3+ days.
  const stuckTasks = tasks
    .filter((t) => t.status !== "done")
    .map((t) => {
      const ageDays = daysBetween(istDateString(t.updated_at || t.created_at), today);
      const overdue = t.due_date && t.due_date < today;
      return { ...t, project_name: projectName.get(t.project_id) || "", age_days: ageDays, overdue: Boolean(overdue) };
    })
    .filter((t) => t.overdue || t.age_days >= 3)
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.age_days - a.age_days);

  return json({
    today,
    stats: {
      projects: projects.length,
      pending: tasks.filter((t) => t.status === "pending").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      done: tasks.filter((t) => t.status === "done").length,
      todayLogs: todayLogs.length,
    },
    projects: projectsWithCounts,
    todayLogs,
    stuckTasks,
  });
}
