import { route, body, str, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";

// GET /api/admin/courses?q=&instructorId=
export const GET = route(["admin"], async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const instructorId = Number(sp.get("instructorId")) || 0;
  const courses = await query(
    `SELECT c.id, c.code, c.title, c.description, c.instructor_id AS "instructorId",
            u.name AS "instructorName",
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students,
            (SELECT COUNT(*)::int FROM assessments a WHERE a.course_id = c.id) AS assessments,
            (SELECT COUNT(*)::int FROM materials m WHERE m.course_id = c.id) AS materials,
            (SELECT COUNT(*)::int FROM questions q WHERE q.course_id = c.id AND q.status = 'approved') AS questions,
            (SELECT ROUND(AVG(at.percent), 1)::float FROM attempts at JOIN assessments a ON a.id = at.assessment_id
              WHERE a.course_id = c.id AND at.status = 'submitted') AS "avgPercent"
       FROM courses c LEFT JOIN users u ON u.id = c.instructor_id
      WHERE ($1 = '' OR c.title ILIKE '%' || $1 || '%' OR c.code ILIKE '%' || $1 || '%')
        AND ($2 = 0 OR c.instructor_id = $2)
      ORDER BY c.code`,
    [q, instructorId],
  );
  const instructors = await query(
    `SELECT id, name FROM users WHERE role = 'instructor' AND active ORDER BY name`,
  );
  return { courses, instructors };
});

async function checkInstructor(id: unknown): Promise<number | null> {
  if (!id) return null;
  const row = await one(`SELECT id FROM users WHERE id = $1 AND role = 'instructor'`, [Number(id)]);
  if (!row) throw new HttpError(400, "Choose a valid instructor.");
  return row.id;
}

// POST /api/admin/courses
export const POST = route(["admin"], async ({ req }) => {
  const b = await body(req);
  const code = str(b.code, "Course code", 20).toUpperCase();
  const title = str(b.title, "Title", 200);
  const instructorId = await checkInstructor(b.instructorId);
  if (await one(`SELECT 1 FROM courses WHERE code = $1`, [code])) {
    throw new HttpError(409, "A course with this code already exists.");
  }
  const row = await one(
    `INSERT INTO courses (code, title, description, instructor_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [code, title, String(b.description ?? "").trim(), instructorId],
  );
  return { id: row.id };
});
