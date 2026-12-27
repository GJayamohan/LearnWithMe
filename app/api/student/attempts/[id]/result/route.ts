import { route, toId, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";

// GET /api/student/attempts/:id/result
// Until the instructor releases results the student only learns that the
// submission was received: no score and no correct answers.
export const GET = route(["student"], async ({ user, params }) => {
  const id = toId(params.id);
  const at = await one(
    `SELECT at.*, a.title, a.pass_percent, a.results_released, c.code AS course_code, c.id AS course_id
       FROM attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN courses c ON c.id = a.course_id
       JOIN enrollments e ON e.course_id = c.id AND e.student_id = at.student_id
      WHERE at.id = $1 AND at.student_id = $2`,
    [id, user.id],
  );
  if (!at) throw new HttpError(404, "Result not found.");
  if (at.status !== "submitted") throw new HttpError(409, "This assessment has not been submitted yet.");

  const flags = await one(`SELECT COUNT(*)::int AS n FROM proctor_events WHERE attempt_id = $1`, [id]);
  const base = {
    flags: flags.n,
    attemptId: id,
    title: at.title,
    courseCode: at.course_code,
    courseId: at.course_id,
    submittedAt: at.submitted_at,
    autoSubmitted: at.auto_submitted,
  };
  if (!at.results_released) return { released: false, ...base };

  const questions = await query(
    `SELECT q.id, q.text, q.options, q.correct_index AS "correctIndex", q.explanation,
            t.name AS topic, an.selected_index AS "selectedIndex", COALESCE(an.is_correct, FALSE) AS "isCorrect"
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
       LEFT JOIN answers an ON an.attempt_id = $1 AND an.question_id = q.id
      WHERE aq.assessment_id = $2 ORDER BY aq.position, q.id`,
    [id, at.assessment_id],
  );
  // topic-wise breakdown of this attempt
  const byTopic: Record<string, { topic: string; total: number; correct: number }> = {};
  for (const q of questions) {
    const t = (byTopic[q.topic] ??= { topic: q.topic, total: 0, correct: 0 });
    t.total++;
    if (q.isCorrect) t.correct++;
  }
  return {
    released: true,
    ...base,
    score: at.score,
    total: at.total,
    percent: Number(at.percent),
    passed: at.passed,
    passPercent: at.pass_percent,
    topics: Object.values(byTopic).map((t) => ({ ...t, percent: Math.round((1000 * t.correct) / t.total) / 10 })),
    questions,
  };
});
