import { route, toId, HttpError } from "@/lib/api";
import { one } from "@/lib/db";

// POST /api/student/assessments/:id/start
// Creates the attempt and fixes its deadline on the server. Calling it again
// (for example after a page refresh) returns the SAME attempt, so the timer
// cannot be restarted.
export const POST = route(["student"], async ({ user, params }) => {
  const id = toId(params.id);
  const a = await one(
    `SELECT a.id, a.status, a.duration_minutes
       FROM assessments a
       JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = $2
      WHERE a.id = $1`,
    [id, user.id],
  );
  if (!a || a.status === "draft") throw new HttpError(404, "Assessment not found.");

  const existing = await one(`SELECT id, status FROM attempts WHERE assessment_id = $1 AND student_id = $2`, [id, user.id]);
  if (existing) {
    if (existing.status === "submitted") throw new HttpError(409, "You have already submitted this assessment.");
    return { attemptId: existing.id };
  }
  if (a.status !== "published") throw new HttpError(409, "This assessment is closed.");

  // UNIQUE (assessment_id, student_id) + ON CONFLICT makes two simultaneous
  // clicks (or two tabs) end up with one attempt.
  await one(
    `INSERT INTO attempts (assessment_id, student_id, started_at, deadline_at)
     VALUES ($1, $2, now(), now() + ($3 || ' minutes')::interval)
     ON CONFLICT (assessment_id, student_id) DO NOTHING`,
    [id, user.id, a.duration_minutes],
  );
  const attempt = await one(`SELECT id FROM attempts WHERE assessment_id = $1 AND student_id = $2`, [id, user.id]);
  return { attemptId: attempt.id };
});
