import { route, toId, ownCourse, str, HttpError } from "@/lib/api";
import { one } from "@/lib/db";

const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB (serverless request bodies are limited)
const ALLOWED = [
  "application/pdf",
  "text/plain",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

// POST /api/instructor/courses/:id/materials  (multipart form)
// fields: title, kind = text | link | file, topicId?, content?, url?, file?
export const POST = route(["instructor"], async ({ user, params, req }) => {
  const courseId = toId(params.id);
  await ownCourse(user, courseId);
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Invalid upload. The file may be too large (limit 3 MB).");
  });
  const title = str(form.get("title"), "Title", 200);
  const kind = String(form.get("kind") ?? "");
  let topicId: number | null = null;
  if (form.get("topicId")) {
    const t = await one(`SELECT id FROM topics WHERE id = $1 AND course_id = $2`, [Number(form.get("topicId")), courseId]);
    if (!t) throw new HttpError(400, "Choose a topic from this course.");
    topicId = t.id;
  }

  if (kind === "text") {
    const content = str(form.get("content"), "Content", 100_000);
    const row = await one(
      `INSERT INTO materials (course_id, topic_id, title, kind, content, created_by)
       VALUES ($1, $2, $3, 'text', $4, $5) RETURNING id`,
      [courseId, topicId, title, content, user.id],
    );
    return { id: row.id };
  }

  if (kind === "link") {
    const url = str(form.get("url"), "Link", 1000);
    if (!/^https?:\/\//i.test(url)) throw new HttpError(400, "The link must start with http:// or https://");
    const row = await one(
      `INSERT INTO materials (course_id, topic_id, title, kind, url, created_by)
       VALUES ($1, $2, $3, 'link', $4, $5) RETURNING id`,
      [courseId, topicId, title, url, user.id],
    );
    return { id: row.id };
  }

  if (kind === "file") {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "Choose a file to upload.");
    if (file.size > MAX_FILE_BYTES) throw new HttpError(400, "The file is larger than 3 MB.");
    const mime = file.type || (file.name.endsWith(".md") ? "text/markdown" : "");
    if (!ALLOWED.includes(mime)) {
      throw new HttpError(400, "Allowed file types: PDF, TXT, MD, PNG, JPG, DOCX, PPTX.");
    }
    const data = Buffer.from(await file.arrayBuffer());
    const row = await one(
      `INSERT INTO materials (course_id, topic_id, title, kind, file_name, file_mime, file_data, created_by)
       VALUES ($1, $2, $3, 'file', $4, $5, $6, $7) RETURNING id`,
      [courseId, topicId, title, file.name.slice(0, 200), mime, data, user.id],
    );
    return { id: row.id };
  }

  throw new HttpError(400, "Choose the type of material.");
});
