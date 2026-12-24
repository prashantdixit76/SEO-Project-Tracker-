import { store } from "@/lib/db";
import { json, error, readBody, cleanString, requireAuth } from "@/lib/api";
import { CATEGORIES } from "@/lib/util";

export async function GET() {
  const { response } = await requireAuth();
  if (response) return response;
  const customs = await store.listCustomCategories();
  return json({
    categories: [...CATEGORIES, ...customs.map((c) => c.name)],
    customCategories: customs.map((c) => c.name),
  });
}

export async function POST(request) {
  const { response } = await requireAuth();
  if (response) return response;
  const body = await readBody(request);
  const name = cleanString(body.name, 60).replace(/\s+/g, " ");
  if (!name) return error("Please enter a category name.");
  if (name.length < 2) return error("Category name is too short.");
  // Dedupe case-insensitively against defaults and existing customs.
  const lower = name.toLowerCase();
  const def = CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (def) return json({ category: def, created: false });
  const customs = await store.listCustomCategories();
  const existing = customs.find((c) => c.name.toLowerCase() === lower);
  if (existing) return json({ category: existing.name, created: false });
  const created = await store.createCustomCategory(name);
  return json({ category: created.name, created: true }, 201);
}
