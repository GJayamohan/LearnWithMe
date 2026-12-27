import { route, body, toId, ownCourse, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";
import { parseQuestion } from "@/lib/questions";

async function load(user: Parameters<typeof ownCourse>[0], id: number) {
  const q = await one(`SELECT * FROM questions WHERE id = $1`, [id]);
  if (!q) throw new HttpError(404, "Question not found.");
  await ownCourse(user, q.course_id);
  // A question that students may already have answered must not change.
  const inUse = await one(
    `SELECT 1 FROM assessment_questions aq JOIN assessments a ON a.id = aq.assessment_id
      WHERE aq.question_id = $1 AND a.status <> 'draft'`,
    [id],
  );
  return { q, inUse: Boolean(inUse) };
}

// PATCH /api/instructor/questions/:id
//   { status: 'approved' | 'rejected' | 'draft' }           review decision
//   { text, options, correctIndex, difficulty, explanation } edit (optionally with status)
export const PATCH = route(["instructor"], async ({ user, params, req }) => {
  const id = toId(params.id);
  const { q, inUse } = await load(user, id);
  const b = await body(req);
  if (inUse) throw new HttpError(409, "This question is used in a published assessment and cannot be changed.");

  let status = q.status;
  if (b.status !== undefined) {
    if (!["draft", "approved", "rejected"].includes(b.status)) throw new HttpError(400, "Invalid status.");
    status = b.status;
  }
  if (b.text !== undefined) {
    const e = parseQuestion(b);
    let topicId = q.topic_id;
    if (b.topicId) {
      const t = await one(`SELECT id FROM topics WHERE id = $1 AND course_id = $2`, [Number(b.topicId), q.course_id]);
      if (!t) throw new HttpError(400, "Choose a topic from this course.");
      topicId = t.id;
    }
    await query(
      `UPDATE questions SET text = $2, options = $3, correct_index = $4, explanation = $5,
                            difficulty = $6, topic_id = $7, status = $8 WHERE id = $1`,
      [id, e.text, JSON.stringify(e.options), e.correctIndex, e.explanation, e.difficulty, topicId, status],
    );
  } else {
    await query(`UPDATE questions SET status = $2 WHERE id = $1`, [id, status]);
  }
  // a question that is no longer approved cannot stay in a draft assessment
  if (status !== "approved") await query(`DELETE FROM assessment_questions WHERE question_id = $1`, [id]);
  return { ok: true };
});

// DELETE /api/instructor/questions/:id
export const DELETE = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const { inUse } = await load(user, id);
  if (inUse) throw new HttpError(409, "This question is used in a published assessment and cannot be deleted.");
  await query(`DELETE FROM questions WHERE id = $1`, [id]);
  return { ok: true };
});
