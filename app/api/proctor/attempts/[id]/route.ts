import { route, toId, ownCourse, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";

// GET /api/proctor/attempts/:id  integrity timeline of one attempt.
// Instructor: only for their own courses. Admin: any attempt.
export const GET = route(["admin", "instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const attempt = await one(
    `SELECT at.id, at.status, at.started_at AS "startedAt", at.submitted_at AS "submittedAt",
            at.score, at.total, at.percent::float AS percent, at.passed, at.auto_submitted AS "autoSubmitted",
            u.name AS student, u.roll_no AS "rollNo", u.email,
            a.title AS assessment, a.course_id, c.code AS "courseCode"
       FROM attempts at
       JOIN users u ON u.id = at.student_id
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
      WHERE at.id = $1`,
    [id],
  );
  if (!attempt) throw new HttpError(404, "Attempt not found.");
  await ownCourse(user, attempt.course_id); // 404 for another instructor's course
  const events = await query(
    `SELECT id, type, detail, snapshot, created_at AS "createdAt"
       FROM proctor_events WHERE attempt_id = $1 ORDER BY created_at, id`,
    [id],
  );
  return { attempt, events };
});
