import { route, toId, body, HttpError } from "@/lib/api";
import { one } from "@/lib/db";

// PUT /api/student/attempts/:id/answer  { questionId, selectedIndex }
// Saves one answer as soon as the student picks it, so nothing is lost on refresh.
export const PUT = route(["student"], async ({ user, params, req }) => {
  const id = toId(params.id);
  const b = await body(req);
  const questionId = toId(b.questionId, "question");
  const selected = b.selectedIndex === null ? null : Number(b.selectedIndex);
  if (selected !== null && (!Number.isInteger(selected) || selected < 0 || selected > 3)) {
    throw new HttpError(400, "Invalid option.");
  }

  // Save only if: the attempt is mine, still in progress, not past its deadline
  // (5 seconds of grace for network delay), and the question belongs to this assessment.
  const saved = await one(
    `INSERT INTO answers (attempt_id, question_id, selected_index)
     SELECT at.id, aq.question_id, $4
       FROM attempts at
       JOIN assessment_questions aq ON aq.assessment_id = at.assessment_id AND aq.question_id = $3
      WHERE at.id = $1 AND at.student_id = $2
        AND at.status = 'in_progress' AND now() <= at.deadline_at + interval '5 seconds'
     ON CONFLICT (attempt_id, question_id) DO UPDATE SET selected_index = EXCLUDED.selected_index
     RETURNING question_id`,
    [id, user.id, questionId, selected],
  );
  if (!saved) throw new HttpError(409, "This attempt is no longer open, so the answer was not saved.");
  return { ok: true };
});
