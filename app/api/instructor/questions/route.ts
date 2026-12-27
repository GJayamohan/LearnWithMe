import { route, body, toId, ownCourse, HttpError } from "@/lib/api";
import { query, one } from "@/lib/db";
import { parseQuestion } from "@/lib/questions";

// GET /api/instructor/questions?courseId=&topicId=&difficulty=&status=&source=&q=
// Question bank with search and filters.
export const GET = route(["instructor"], async ({ user, req }) => {
  const sp = req.nextUrl.searchParams;
  const questions = await query(
    `SELECT q.id, q.course_id AS "courseId", c.code AS "courseCode", q.topic_id AS "topicId", t.name AS topic,
            q.text, q.options, q.correct_index AS "correctIndex", q.explanation,
            q.difficulty, q.source, q.status, q.created_at AS "createdAt",
            EXISTS (SELECT 1 FROM assessment_questions aq
                      JOIN assessments a ON a.id = aq.assessment_id
                     WHERE aq.question_id = q.id AND a.status <> 'draft') AS "inUse"
       FROM questions q
       JOIN courses c ON c.id = q.course_id
       JOIN topics t ON t.id = q.topic_id
      WHERE c.instructor_id = $1
        AND ($2 = 0 OR q.course_id = $2)
        AND ($3 = 0 OR q.topic_id = $3)
        AND ($4 = '' OR q.difficulty = $4)
        AND ($5 = '' OR q.status = $5)
        AND ($6 = '' OR q.source = $6)
        AND ($7 = '' OR q.text ILIKE '%' || $7 || '%')
      ORDER BY (q.status = 'draft') DESC, q.created_at DESC, q.id DESC
      LIMIT 300`,
    [
      user.id,
      Number(sp.get("courseId")) || 0,
      Number(sp.get("topicId")) || 0,
      sp.get("difficulty") ?? "",
      sp.get("status") ?? "",
      sp.get("source") ?? "",
      (sp.get("q") ?? "").trim(),
    ],
  );
  return { questions };
});

// POST /api/instructor/questions  create a question by hand (approved straight away)
export const POST = route(["instructor"], async ({ user, req }) => {
  const b = await body(req);
  const courseId = toId(b.courseId, "course");
  await ownCourse(user, courseId);
  const topic = await one(`SELECT id FROM topics WHERE id = $1 AND course_id = $2`, [Number(b.topicId), courseId]);
  if (!topic) throw new HttpError(400, "Choose a topic from this course.");
  const q = parseQuestion(b);
  const row = await one(
    `INSERT INTO questions (course_id, topic_id, text, options, correct_index, explanation,
                            difficulty, source, status, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', 'approved', $8) RETURNING id`,
    [courseId, topic.id, q.text, JSON.stringify(q.options), q.correctIndex, q.explanation, q.difficulty, user.id],
  );
  return { id: row.id };
});
