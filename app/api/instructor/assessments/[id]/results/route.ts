import { route, toId, ownCourse, csv, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";
import { finalizeExpired } from "@/lib/grading";

// GET /api/instructor/assessments/:id/results            results of every enrolled student
// GET /api/instructor/assessments/:id/results?format=csv  the same as a CSV report
export const GET = route(["instructor"], async ({ user, params, req }) => {
  await finalizeExpired();
  const id = toId(params.id);
  const a = await one(`SELECT * FROM assessments WHERE id = $1`, [id]);
  if (!a) throw new HttpError(404, "Assessment not found.");
  await ownCourse(user, a.course_id);

  const rows = await query(
    `SELECT u.id AS "studentId", u.name, u.roll_no AS "rollNo", u.email,
            at.id AS "attemptId", at.status, at.score, at.total, at.percent::float AS percent, at.passed,
            at.auto_submitted AS "autoSubmitted", at.started_at AS "startedAt", at.submitted_at AS "submittedAt",
            (SELECT COUNT(*)::int FROM proctor_events pe WHERE pe.attempt_id = at.id) AS flags
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attempts at ON at.student_id = u.id AND at.assessment_id = $1
      WHERE e.course_id = $2
      ORDER BY at.percent DESC NULLS LAST, u.name`,
    [id, a.course_id],
  );

  if (req.nextUrl.searchParams.get("format") === "csv") {
    return csv(
      `results-${id}.csv`,
      ["Roll no", "Student", "Email", "Status", "Score", "Total", "Percent", "Result", "Integrity flags", "Submitted at"],
      rows.map((r) => [
        r.rollNo ?? "", r.name, r.email,
        r.status === "submitted" ? "Submitted" : r.status === "in_progress" ? "In progress" : "Not attempted",
        r.score ?? "", r.total ?? "", r.percent ?? "",
        r.status === "submitted" ? (r.passed ? "Pass" : "Fail") : "",
        r.attemptId ? r.flags : "",
        r.submittedAt ? new Date(r.submittedAt).toISOString() : "",
      ]),
    );
  }

  const summary = await one(
    `SELECT COUNT(*)::int AS submissions,
            ROUND(AVG(percent), 1)::float AS "avgPercent",
            MAX(percent)::float AS "maxPercent", MIN(percent)::float AS "minPercent",
            ROUND(100.0 * COUNT(*) FILTER (WHERE passed) / NULLIF(COUNT(*), 0), 1)::float AS "passRate"
       FROM attempts WHERE assessment_id = $1 AND status = 'submitted'`,
    [id],
  );

  // how often each question was answered correctly (item analysis)
  const questions = await query(
    `SELECT q.id, q.text, t.name AS topic, q.difficulty,
            COUNT(at.id)::int AS answered,
            COUNT(*) FILTER (WHERE an.is_correct)::int AS correct
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
       LEFT JOIN attempts at ON at.assessment_id = aq.assessment_id AND at.status = 'submitted'
       LEFT JOIN answers an ON an.attempt_id = at.id AND an.question_id = q.id
      WHERE aq.assessment_id = $1
      GROUP BY q.id, t.name, aq.position ORDER BY aq.position`,
    [id],
  );
  return { summary, rows, questions };
});
