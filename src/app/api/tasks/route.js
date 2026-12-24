import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validateTaskBody, resolveCategory } from "@/lib/validate";


export async function GET(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const projectId = new URL(request.url).searchParams.get("projectId");
  const tasks = await store.listTasks(projectId || undefined);
  return json({ tasks });
}

export async function POST(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const body = await readBody(request);
  const data = validateTaskBody(body);
  data.category = (await resolveCategory(data.category)) || "Other";
  if (!data.title) return error("Please enter the task.");
  const projectId = cleanString(body.project_id, 100);
  if (!projectId || !(await store.getProject(projectId))) return error("Please select a project.", 400);
  const task = await store.createTask({ ...data, project_id: projectId });
  return json({ task }, 201);
}
