import { route, body, toId, HttpError } from "@/lib/api";
import { query, one, tx } from "@/lib/db";

// GET /api/admin/courses/:id/enrollments  every student, with an "enrolled" flag
export const GET = route(["admin"], async ({ params }) => {
  const id = toId(params.id);
  const course = await one(`SELECT id, code, title FROM courses WHERE id = $1`, [id]);
  if (!course) throw new HttpError(404, "Course not found.");
  const students = await query(
    `SELECT u.id, u.name, u.email, u.roll_no AS "rollNo",
            (e.student_id IS NOT NULL) AS enrolled
       FROM users u
       LEFT JOIN enrollments e ON e.student_id = u.id AND e.course_id = $1
      WHERE u.role = 'student'
      ORDER BY u.name`,
    [id],
  );
  return { course, students };
});

// PUT /api/admin/courses/:id/enrollments  { studentIds: number[] }  replaces the enrolled set
export const PUT = route(["admin"], async ({ req, params }) => {
  const id = toId(params.id);
  const b = await body(req);
  const ids: number[] = Array.isArray(b.studentIds) ? b.studentIds.map(Number).filter(Number.isInteger) : [];
  if (!(await one(`SELECT 1 FROM courses WHERE id = $1`, [id]))) throw new HttpError(404, "Course not found.");
  await tx(async (c) => {
    await c.query(`DELETE FROM enrollments WHERE course_id = $1 AND NOT (student_id = ANY($2::int[]))`, [id, ids]);
    await c.query(
      `INSERT INTO enrollments (course_id, student_id)
       SELECT $1, u.id FROM users u WHERE u.id = ANY($2::int[]) AND u.role = 'student'
       ON CONFLICT DO NOTHING`,
      [id, ids],
    );
  });
  return { ok: true };
});
