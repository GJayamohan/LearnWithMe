import { route, body, toId, ownCourse, str, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";
import { parseSettings } from "@/lib/questions";

// GET /api/instructor/assessments?courseId=&status=&q=
export const GET = route(["instructor"], async ({ user, req }) => {
  await finalizeExpired();
  const sp = req.nextUrl.searchParams;
  const assessments = await query(
    `SELECT a.id, a.title, a.description, a.course_id AS "courseId", c.code AS "courseCode",
            a.duration_minutes AS "durationMinutes", a.pass_percent AS "passPercent",
            a.status, a.results_released AS "resultsReleased", a.proctored, a.created_at AS "createdAt",
            (SELECT COUNT(*)::int FROM proctor_events pe JOIN attempts at ON at.id = pe.attempt_id WHERE at.assessment_id = a.id) AS flags,
            (SELECT COUNT(*)::int FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS questions,
            (SELECT COUNT(*)::int FROM attempts at WHERE at.assessment_id = a.id AND at.status = 'submitted') AS submissions,
            (SELECT ROUND(AVG(at.percent), 1)::float FROM attempts at WHERE at.assessment_id = a.id AND at.status = 'submitted') AS "avgPercent",
            (SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE at.passed) / NULLIF(COUNT(*), 0), 1)::float
               FROM attempts at WHERE at.assessment_id = a.id AND at.status = 'submitted') AS "passRate",
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = a.course_id) AS enrolled
       FROM assessments a JOIN courses c ON c.id = a.course_id
      WHERE c.instructor_id = $1
        AND ($2 = 0 OR a.course_id = $2)
        AND ($3 = '' OR a.status = $3)
        AND ($4 = '' OR a.title ILIKE '%' || $4 || '%')
      ORDER BY a.created_at DESC`,
    [user.id, Number(sp.get("courseId")) || 0, sp.get("status") ?? "", (sp.get("q") ?? "").trim()],
  );
  return { assessments };
});

// POST /api/instructor/assessments  creates a draft
export const POST = route(["instructor"], async ({ user, req }) => {
  const b = await body(req);
  const courseId = toId(b.courseId, "course");
  await ownCourse(user, courseId);
  const title = str(b.title, "Title", 200);
  const { durationMinutes, passPercent } = parseSettings(b);
  const row = await one(
    `INSERT INTO assessments (course_id, title, description, duration_minutes, pass_percent, created_by, proctored)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [courseId, title, String(b.description ?? "").trim(), durationMinutes, passPercent, user.id, b.proctored !== false],
  );
  return { id: row.id };
});
