// Automatic grading. Used for normal submissions and for attempts whose
// timer ran out (auto-submit).
import type { PoolClient } from "pg";
import { query, tx } from "./db";

/**
 * Grade one attempt inside a transaction.
 * The UPDATE ... WHERE status = 'in_progress' is the duplicate-submission guard:
 * only the first caller gets a row back; any later call returns false.
 */
export async function finalizeAttempt(
  client: PoolClient,
  attemptId: number,
  auto: boolean,
): Promise<boolean> {
  const locked = await client.query(
    `UPDATE attempts
        SET status = 'submitted',
            submitted_at = LEAST(now(), deadline_at),
            auto_submitted = $2
      WHERE id = $1 AND status = 'in_progress'
      RETURNING assessment_id`,
    [attemptId, auto],
  );
  if (locked.rowCount === 0) return false; // already submitted

  const assessmentId = locked.rows[0].assessment_id;

  // Mark each saved answer right or wrong.
  await client.query(
    `UPDATE answers a
        SET is_correct = (a.selected_index IS NOT NULL AND a.selected_index = q.correct_index)
       FROM questions q
      WHERE q.id = a.question_id AND a.attempt_id = $1`,
    [attemptId],
  );

  // Score = correct answers; total = questions in the assessment (unanswered = wrong).
  await client.query(
    `UPDATE attempts t
        SET score = s.score,
            total = s.total,
            percent = CASE WHEN s.total = 0 THEN 0 ELSE ROUND(100.0 * s.score / s.total, 2) END,
            passed = (CASE WHEN s.total = 0 THEN 0 ELSE 100.0 * s.score / s.total END) >= a.pass_percent
       FROM assessments a,
            (SELECT
               (SELECT COUNT(*) FROM assessment_questions WHERE assessment_id = $2) AS total,
               (SELECT COUNT(*) FROM answers WHERE attempt_id = $1 AND is_correct) AS score
            ) s
      WHERE t.id = $1 AND a.id = $2`,
    [attemptId, assessmentId],
  );
  return true;
}

/**
 * Auto-submit every attempt whose deadline has passed.
 * Called before dashboards/results are read, so nobody can keep an attempt
 * open by closing the browser.
 */
export async function finalizeExpired(): Promise<void> {
  const expired = await query<{ id: number }>(
    `SELECT id FROM attempts WHERE status = 'in_progress' AND deadline_at < now()`,
  );
  for (const { id } of expired) {
    await tx((c) => finalizeAttempt(c, id, true));
  }
}
