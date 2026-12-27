import { route, body, toId, ownCourse, HttpError } from "@/lib/api";
import { query, one, tx } from "@/lib/db";
import { generateQuestions } from "@/lib/ai";

export const maxDuration = 60; // AI calls can take a while

// POST /api/instructor/questions/generate
//   { courseId, topicId, difficulty, count, materialId? }
// Calls the AI model and stores the questions as DRAFTS. They cannot be used in
// an assessment until the instructor approves them.
export const POST = route(["instructor"], async ({ user, req }) => {
  const b = await body(req);
  const courseId = toId(b.courseId, "course");
  const course = await ownCourse(user, courseId);
  const topic = await one(`SELECT id, name FROM topics WHERE id = $1 AND course_id = $2`, [Number(b.topicId), courseId]);
  if (!topic) throw new HttpError(400, "Choose a topic from this course.");
  if (!["easy", "medium", "hard"].includes(b.difficulty)) throw new HttpError(400, "Choose a difficulty.");
  const count = Math.min(10, Math.max(1, Number(b.count) || 5));

  // Optional: ground the questions in an uploaded learning material.
  let material: Parameters<typeof generateQuestions>[0]["material"];
  if (b.materialId) {
    const m = await one(`SELECT * FROM materials WHERE id = $1 AND course_id = $2`, [Number(b.materialId), courseId]);
    if (!m) throw new HttpError(400, "Choose a material from this course.");
    if (m.kind === "text") {
      material = { title: m.title, text: m.content };
    } else if (m.kind === "file" && m.file_mime === "application/pdf") {
      material = { title: m.title, file: { mime: m.file_mime, base64: Buffer.from(m.file_data).toString("base64") } };
    } else if (m.kind === "file" && (m.file_mime === "text/plain" || m.file_mime === "text/markdown")) {
      material = { title: m.title, text: Buffer.from(m.file_data).toString("utf8") };
    } else if (m.kind === "file" && m.file_mime.startsWith("image/")) {
      material = { title: m.title, file: { mime: m.file_mime, base64: Buffer.from(m.file_data).toString("base64") } };
    } else {
      throw new HttpError(400, "AI generation works with text notes, PDF, TXT, MD and image materials.");
    }
  }

  const existing = await query<{ text: string }>(
    `SELECT text FROM questions WHERE topic_id = $1 AND status <> 'rejected' ORDER BY id DESC LIMIT 30`,
    [topic.id],
  );

  const generated = await generateQuestions({
    course: course.title,
    topic: topic.name,
    difficulty: b.difficulty,
    count,
    existing: existing.map((e) => e.text),
    material,
  });
  if (!generated.length) throw new HttpError(502, "The AI did not return usable questions. Please try again.");

  const ids = await tx(async (c) => {
    const out: number[] = [];
    for (const g of generated) {
      const r = await c.query(
        `INSERT INTO questions (course_id, topic_id, text, options, correct_index, explanation,
                                difficulty, source, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ai', 'draft', $8) RETURNING id`,
        [courseId, topic.id, g.question, JSON.stringify(g.options), g.correctIndex, g.explanation, b.difficulty, user.id],
      );
      out.push(r.rows[0].id);
    }
    return out;
  });
  return { created: ids.length, ids };
});
