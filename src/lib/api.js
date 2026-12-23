import { NextResponse } from "next/server";
import { getSession } from "./auth";

export function json(data, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Returns the session, or a 401 response to return directly. */
export async function requireAuth() {
  const session = await getSession();
  if (!session) return { session: null, response: error("Login required", 401) };
  return { session, response: null };
}

export async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export function cleanString(value, max = 2000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
