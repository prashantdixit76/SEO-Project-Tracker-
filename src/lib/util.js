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

/** HH:MM (24h) for a date, in Asia/Kolkata — for <input type="time">. */
export function istTimeString(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((x) => x.type === t).value;
  return `${get("hour")}:${get("minute")}`;
}

/**
 * Parse a work date (YYYY-MM-DD) + time (HH:MM, Asia/Kolkata) into an ISO
 * timestamp. Returns { iso } on success or { error } with a professional
 * English message. Future date/time is rejected — a work log records work
 * already done (a small grace covers clock differences).
 */
export function parseWorkDateTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
    return { error: "Please select a valid work date." };
  }
  const t = time || "00:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(t)) {
    return { error: "Please select a valid work time." };
  }
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm, ss = 0] = t.split(":").map(Number);
  // Asia/Kolkata is UTC+05:30 year-round.
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, ss) - (5 * 60 + 30) * 60000;
  const dt = new Date(utcMs);
  // Reject impossible dates like 2026-02-31 (Date.UTC would roll over).
  if (istDateString(dt) !== date || istTimeString(dt) !== t.slice(0, 5)) {
    return { error: "Please select a valid work date." };
  }
  if (utcMs > Date.now() + 2 * 60000) {
    return { error: "Work date and time cannot be in the future. Please select the date and time when the work was done." };
  }
  return { iso: dt.toISOString() };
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
