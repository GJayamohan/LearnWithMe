import { route, body, toId, ownCourse, str, HttpError } from "@/lib/api";
import { query, one, tx } from "@/lib/db";
import { parseSettings } from "@/lib/questions";

async function load(user: Parameters<typeof ownCourse>[0], id: number) {
  const a = await one(`SELECT * FROM assessments WHERE id = $1`, [id]);
  if (!a) throw new HttpError(404, "Assessment not found.");
  await ownCourse(user, a.course_id);
  return a;
}

// GET /api/instructor/assessments/:id  settings + chosen questions
export const GET = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const a = await load(user, id);
  const course = await one(`SELECT id, code, title FROM courses WHERE id = $1`, [a.course_id]);
  const questions = await query(
    `SELECT q.id, q.text, q.options, q.correct_index AS "correctIndex", q.difficulty, q.source,
            t.name AS topic, aq.position
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       JOIN topics t ON t.id = q.topic_id
      WHERE aq.assessment_id = $1 ORDER BY aq.position, q.id`,
    [id],
  );
  const attempts = await one(`SELECT COUNT(*)::int AS n FROM attempts WHERE assessment_id = $1`, [id]);
  return {
    assessment: {
      id: a.id,
      title: a.title,
      description: a.description,
      courseId: a.course_id,
      durationMinutes: a.duration_minutes,
      passPercent: a.pass_percent,
      status: a.status,
      resultsReleased: a.results_released,
      proctored: a.proctored,
      attempts: attempts.n,
    },
    course,
    questions,
  };
});

// PATCH /api/instructor/assessments/:id
//   { title, description, durationMinutes, passPercent, questionIds }  edit (draft only for settings/questions)
//   { status: 'published' | 'closed' | 'draft' }                       publish / close / unpublish
//   { resultsReleased: boolean }                                       release results to students
export const PATCH = route(["instructor"], async ({ user, params, req }) => {
  const id = toId(params.id);
  const a = await load(user, id);
  const b = await body(req);

  if (b.resultsReleased !== undefined) {
    await query(`UPDATE assessments SET results_released = $2 WHERE id = $1`, [id, Boolean(b.resultsReleased)]);
  }

  // proctoring can be switched on or off at any time
  if (b.proctored !== undefined) {
    await query(`UPDATE assessments SET proctored = $2 WHERE id = $1`, [id, Boolean(b.proctored)]);
  }

  if (b.title !== undefined) {
    const title = str(b.title, "Title", 200);
    const description = String(b.description ?? "").trim();
    if (a.status === "draft") {
      const { durationMinutes, passPercent } = parseSettings(b);
      const ids: number[] = Array.isArray(b.questionIds) ? [...new Set<number>(b.questionIds.map(Number))] : [];
      // Business rule: only APPROVED questions from this course may be used.
      const ok = await query<{ id: number }>(
        `SELECT id FROM questions WHERE id = ANY($1::int[]) AND course_id = $2 AND status = 'approved'`,
        [ids, a.course_id],
      );
      if (ok.length !== ids.length) {
        throw new HttpError(400, "Only approved questions from this course can be added to an assessment.");
      }
      await tx(async (c) => {
        await c.query(
          `UPDATE assessments SET title = $2, description = $3, duration_minutes = $4, pass_percent = $5 WHERE id = $1`,
          [id, title, description, durationMinutes, passPercent],
        );
        await c.query(`DELETE FROM assessment_questions WHERE assessment_id = $1`, [id]);
        for (let i = 0; i < ids.length; i++) {
          await c.query(
            `INSERT INTO assessment_questions (assessment_id, question_id, position) VALUES ($1, $2, $3)`,
            [id, ids[i], i],
          );
        }
      });
    } else {
      // once published, timing, marks and questions are frozen so every student gets the same test
      await query(`UPDATE assessments SET title = $2, description = $3 WHERE id = $1`, [id, title, description]);
    }
  }

  if (b.status !== undefined && b.status !== a.status) {
    if (!["draft", "published", "closed"].includes(b.status)) throw new HttpError(400, "Invalid status.");
    if (b.status === "published") {
      const check = await one(
        `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE q.status <> 'approved')::int AS unapproved
           FROM assessment_questions aq JOIN questions q ON q.id = aq.question_id
          WHERE aq.assessment_id = $1`,
        [id],
      );
      if (check.total === 0) throw new HttpError(400, "Add at least one question before publishing.");
      if (check.unapproved > 0) throw new HttpError(400, "Every question must be approved before publishing.");
    }
    if (b.status === "draft") {
      const used = await one(`SELECT 1 FROM attempts WHERE assessment_id = $1`, [id]);
      if (used) throw new HttpError(409, "Students have already started this assessment, so it cannot go back to draft.");
    }
    await query(`UPDATE assessments SET status = $2 WHERE id = $1`, [id, b.status]);
  }
  return { ok: true };
});

// DELETE /api/instructor/assessments/:id
export const DELETE = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  await load(user, id);
  await query(`DELETE FROM assessments WHERE id = $1`, [id]);
  return { ok: true };
});
