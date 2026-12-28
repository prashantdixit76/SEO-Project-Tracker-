import { cleanString } from "./api";
import { CATEGORIES } from "./util";
import { store } from "./db";

/** Validate a YYYY-MM-DD date (real calendar date). Returns it or null. */
export function validDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return value;
}

/** Only http/https URLs are accepted for stored links. */
export function validHttpUrl(value) {
  const url = cleanString(value, 1000);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Resolve a category name against defaults + custom categories
 * (case-insensitive). Returns the canonical name, or null if unknown.
 */
export async function resolveCategory(name) {
  const cleaned = cleanString(name, 60);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  const def = CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (def) return def;
  const customs = await store.listCustomCategories();
  const custom = customs.find((c) => c.name.toLowerCase() === lower);
  return custom ? custom.name : null;
}

export function validateTaskBody(body) {
  const title = cleanString(body.title, 300);
  // Category is resolved separately (async, includes custom categories);
  // fall back to the raw value here and let the route validate it.
  const category = cleanString(body.category, 60) || "Other";
  const status = ["pending", "in_progress", "done"].includes(body.status) ? body.status : "pending";
  const priority = ["low", "medium", "high"].includes(body.priority) ? body.priority : "medium";
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(body.due_date || "") ? body.due_date : null;
  return {
    title,
    category,
    status,
    priority,
    due_date: dueDate,
    notes: cleanString(body.notes, 5000),
    link: cleanString(body.link, 500),
  };
}
