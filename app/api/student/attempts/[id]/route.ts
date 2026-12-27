import { route, toId, HttpError } from "@/lib/api";
import { query, one, tx } from "@/lib/db";
import { finalizeAttempt } from "@/lib/grading";

// GET /api/student/attempts/:id  the paper the student is working on.
// NOTE: correct_index and explanation are never selected here, so the correct
// answers do not reach the browser while the test is running.
export const GET = route(["student"], async ({ user, params }) => {
  const id = toId(params.id);
  let attempt = await one(
    `SELECT at.id, at.status, at.started_at, at.deadline_at, at.assessment_id,
            a.title, a.duration_minutes, a.pass_percent, a.proctored, c.code AS course_code, c.id AS course_id,
            (at.deadline_at < now()) AS expired, now() AS db_now
       FROM attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
      WHERE at.id = $1 AND at.student_id = $2`,
    [id, user.id],
  );
  if (!attempt) throw new HttpError(404, "Attempt not found.");

  // Time is up: grade it now with whatever was saved.
  if (attempt.status === "in_progress" && attempt.expired) {
    await tx((c) => finalizeAttempt(c, id, true));
    attempt = { ...attempt, status: "submitted" };
  }
  if (attempt.status === "submitted") return { status: "submitted", attemptId: id };

  const questions = await query(
    `SELECT q.id, q.text, q.options, t.name AS topic
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
      WHERE aq.assessment_id = $1 ORDER BY aq.position, q.id`,
    [attempt.assessment_id],
  );
  const saved = await query(`SELECT question_id, selected_index FROM answers WHERE attempt_id = $1`, [id]);
  const answers: Record<number, number | null> = {};
  for (const s of saved) answers[s.question_id] = s.selected_index;

  return {
    status: "in_progress",
    attemptId: id,
    title: attempt.title,
    courseCode: attempt.course_code,
    courseId: attempt.course_id,
    durationMinutes: attempt.duration_minutes,
    passPercent: attempt.pass_percent,
    proctored: attempt.proctored,
    startedAt: attempt.started_at,
    deadlineAt: attempt.deadline_at, // fixed when the attempt started
    // "now" from the same clock that set the deadline (the database), so the
    // browser can show the exact time left even if its own clock is wrong
    serverNow: attempt.db_now,
    questions,
    answers,
  };
});
