/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared wrapper for every API route: checks login + role, parses params,
// and converts thrown errors into JSON responses.
import type { NextRequest } from "next/server";
import { getSession, type Role, type Session } from "./auth";
import { one } from "./db";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Ctx = { req: NextRequest; user: Session; params: Record<string, string> };

/**
 * route(["instructor"], async ({ req, user, params }) => {...})
 * Only the listed roles may call the handler. Whatever it returns is sent as JSON.
 */
export function route(roles: Role[], fn: (ctx: Ctx) => Promise<unknown>) {
  return async (req: NextRequest, context: { params: Promise<any> }) => {
    try {
      const user = await getSession();
      if (!user) throw new HttpError(401, "Please log in.");
      if (!roles.includes(user.role)) throw new HttpError(403, "You do not have access to this.");
      const params = (await context.params) ?? {};
      const out = await fn({ req, user, params });
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true });
    } catch (e: any) {
      if (e instanceof HttpError) {
        return Response.json({ error: e.message }, { status: e.status });
      }
      // Postgres unique violation -> friendly message
      if (e?.code === "23505") {
        return Response.json({ error: "That already exists." }, { status: 409 });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}

/** Parse a positive integer id or throw 400. */
export function toId(value: unknown, label = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Invalid ${label}.`);
  return n;
}

/** Read the JSON body or throw 400. */
export async function body<T = any>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}

/** Trimmed non-empty string or throw 400. */
export function str(value: unknown, label: string, max = 5000): string {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s) throw new HttpError(400, `${label} is required.`);
  if (s.length > max) throw new HttpError(400, `${label} is too long.`);
  return s;
}

/** Instructor may only touch their own courses. Returns the course row. */
export async function ownCourse(user: Session, courseId: number) {
  const course = await one(
    user.role === "admin"
      ? "SELECT * FROM courses WHERE id = $1"
      : "SELECT * FROM courses WHERE id = $1 AND instructor_id = $2",
    user.role === "admin" ? [courseId] : [courseId, user.id],
  );
  if (!course) throw new HttpError(404, "Course not found.");
  return course;
}

/** Student may only touch courses they are enrolled in. */
export async function enrolledCourse(user: Session, courseId: number) {
  const course = await one(
    `SELECT c.* FROM courses c
     JOIN enrollments e ON e.course_id = c.id AND e.student_id = $2
     WHERE c.id = $1`,
    [courseId, user.id],
  );
  if (!course) throw new HttpError(404, "Course not found.");
  return course;
}

/** Turn rows into a CSV file download. */
export function csv(filename: string, headers: string[], rows: unknown[][]): Response {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  return new Response(text, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
