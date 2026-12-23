export const CATEGORIES = [
  "Website Audit",
  "Keyword Research",
  "Location Page",
  "Content",
  "On-Page SEO",
  "Technical SEO",
  "Backlinks",
  "Ranking Check",
  "GBP Post",
  "GBP Optimisation",
  "Other",
];

export const STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done / Approved" },
];

export const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export function statusLabel(value) {
  return STATUSES.find((s) => s.value === value)?.label || value;
}

/** YYYY-MM-DD for a date, in Asia/Kolkata. */
export function istDateString(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayIST() {
  return istDateString(new Date());
}

/** e.g. "23 Dec 2026, 10:42 PM" in Asia/Kolkata. */
export function formatIST(input) {
  if (!input) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(input));
}

export function formatDateOnly(yyyyMmDd) {
  if (!yyyyMmDd) return "";
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function monthLabel(yyyyMm) {
  const [y, m] = yyyyMm.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function currentMonthIST() {
  return todayIST().slice(0, 7);
}

export function daysBetween(aYmd, bYmd) {
  const a = Date.parse(`${aYmd}T00:00:00Z`);
  const b = Date.parse(`${bYmd}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}
