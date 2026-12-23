import { store } from "@/lib/db";
import { json, error, requireAuth } from "@/lib/api";
import { buildMonthlyReport } from "@/lib/report";
import { currentMonthIST } from "@/lib/util";

export async function GET(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const params = new URL(request.url).searchParams;
  const projectId = params.get("projectId");
  const month = /^\d{4}-\d{2}$/.test(params.get("month") || "")
    ? params.get("month")
    : currentMonthIST();
  if (!projectId) return error("Please select a project.");
  const project = await store.getProject(projectId);
  if (!project) return error("Project not found.", 404);
  const [logs, tasks] = await Promise.all([store.listLogs(projectId), store.listTasks(projectId)]);
  const report = buildMonthlyReport({ project, month, logs, tasks });
  return json({ project, month, ...report });
}
