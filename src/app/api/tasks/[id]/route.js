import { store } from "@/lib/db";
import { json, error, readBody, requireAuth } from "@/lib/api";
import { validateTaskBody, resolveCategory } from "@/lib/validate";

export async function PUT(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const existing = await store.getTask(id);
  if (!existing) return error("Task not found.", 404);
  const body = await readBody(request);
  // Allow partial updates (e.g. status-only change from the dashboard).
  const data = validateTaskBody({ ...existing, ...body });
  data.category = (await resolveCategory(data.category)) || existing.category;
  if (!data.title) return error("Please enter the task.");
  const completedAt =
    data.status === "done"
      ? existing.status === "done" && existing.completed_at
        ? existing.completed_at
        : new Date().toISOString()
      : null;
  const task = await store.updateTask(id, { ...data, completed_at: completedAt });
  return json({ task });
}

export async function DELETE(request, { params }) {
  const { response } = await requireAuth();
  if (response) return response;
  const { id } = await params;
  const deleted = await store.deleteTask(id);
  if (!deleted) return error("Task not found.", 404);
  return json({ ok: true });
}
