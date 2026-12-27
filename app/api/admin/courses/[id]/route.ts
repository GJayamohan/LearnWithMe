import { route, body, str, toId, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";

// PATCH /api/admin/courses/:id
export const PATCH = route(["admin"], async ({ req, params }) => {
  const id = toId(params.id);
  const b = await body(req);
  const code = str(b.code, "Course code", 20).toUpperCase();
  const title = str(b.title, "Title", 200);
  let instructorId: number | null = null;
  if (b.instructorId) {
    const ins = await one(`SELECT id FROM users WHERE id = $1 AND role = 'instructor'`, [Number(b.instructorId)]);
    if (!ins) throw new HttpError(400, "Choose a valid instructor.");
    instructorId = ins.id;
  }
  if (await one(`SELECT 1 FROM courses WHERE code = $1 AND id <> $2`, [code, id])) {
    throw new HttpError(409, "A course with this code already exists.");
  }
  const rows = await query(
    `UPDATE courses SET code = $2, title = $3, description = $4, instructor_id = $5 WHERE id = $1 RETURNING id`,
    [id, code, title, String(b.description ?? "").trim(), instructorId],
  );
  if (!rows.length) throw new HttpError(404, "Course not found.");
  return { ok: true };
});

// DELETE /api/admin/courses/:id  (removes its materials, questions, assessments and results too)
export const DELETE = route(["admin"], async ({ params }) => {
  const rows = await query(`DELETE FROM courses WHERE id = $1 RETURNING id`, [toId(params.id)]);
  if (!rows.length) throw new HttpError(404, "Course not found.");
  return { ok: true };
});
