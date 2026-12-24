import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { validDateString } from "@/lib/validate";

export async function GET() {
  const { response } = await requireAuth();
  if (response) return response;
  const [projects, tasks] = await Promise.all([store.listProjects(), store.listTasks()]);
  const withCounts = projects.map((p) => {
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
  return json({ projects: withCounts });
}

export async function POST(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const body = await readBody(request);
  const name = cleanString(body.name, 200);
  if (!name) return error("Please enter the project name.");
  const project = await store.createProject({
    name,
    website: cleanString(body.website, 300),
    client: cleanString(body.client, 200),
    location: cleanString(body.location, 200),
    notes: cleanString(body.notes),
    assigned_date: validDateString(body.assigned_date),
  });
  return json({ project }, 201);
}
