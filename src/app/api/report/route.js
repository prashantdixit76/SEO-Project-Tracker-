import { store } from "@/lib/db";
import { json, error, requireAuth } from "@/lib/api";
import { buildRangeReport } from "@/lib/report";
import { currentMonthIST, todayIST } from "@/lib/util";
import { validDateString } from "@/lib/validate";

export async function GET(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const params = new URL(request.url).searchParams;
  const projectId = params.get("projectId"); // a project id, or "all"

  // Date range (inclusive, IST). Legacy ?month=YYYY-MM still supported.
  let from = validDateString(params.get("from"));
  let to = validDateString(params.get("to"));
  const month = params.get("month");
  if ((!from || !to) && /^\d{4}-\d{2}$/.test(month || "")) {
    const [y, m] = month.split("-").map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    from = `${month}-01`;
    to = `${month}-${String(lastDay).padStart(2, "0")}`;
  }
  if (!from) from = `${currentMonthIST()}-01`;
  if (!to) to = todayIST();
  if (from > to) return error("The From date cannot be after the To date.");

  if (!projectId) return error("Please select a project.");

  let projects;
  let logs;
  let tasks;
  if (projectId === "all") {
    [projects, logs, tasks] = await Promise.all([
      store.listProjects(),
      store.listLogs(),
      store.listTasks(),
    ]);
    if (projects.length === 0) return error("Please add a project first.", 404);
  } else {
    const project = await store.getProject(projectId);
    if (!project) return error("Project not found.", 404);
    projects = [project];
    [logs, tasks] = await Promise.all([store.listLogs(projectId), store.listTasks(projectId)]);
  }

  const report = buildRangeReport({ projects, from, to, logs, tasks, allProjects: projectId === "all" });
  return json(report);
}
