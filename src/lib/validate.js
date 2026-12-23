import { cleanString } from "./api";
import { CATEGORIES } from "./util";

export function validateTaskBody(body) {
  const title = cleanString(body.title, 300);
  const category = CATEGORIES.includes(body.category) ? body.category : "Other";
  const status = ["pending", "in_progress", "done"].includes(body.status) ? body.status : "pending";
  const priority = ["low", "medium", "high"].includes(body.priority) ? body.priority : "medium";
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(body.due_date || "") ? body.due_date : null;
  return {
    title,
    category,
    status,
    priority,
    due_date: dueDate,
    notes: cleanString(body.notes),
    link: cleanString(body.link, 500),
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the normalised (trimmed, lowercase) email, or "" if invalid. */
export function normalizeEmail(value) {
  const email = cleanString(value, 254).toLowerCase();
  return EMAIL_PATTERN.test(email) ? email : "";
}
