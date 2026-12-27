import { route, toId, ownCourse, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";

// DELETE /api/instructor/topics/:id  only if no questions use it
export const DELETE = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const topic = await one(`SELECT * FROM topics WHERE id = $1`, [id]);
  if (!topic) throw new HttpError(404, "Topic not found.");
  await ownCourse(user, topic.course_id);
  if (await one(`SELECT 1 FROM questions WHERE topic_id = $1`, [id])) {
    throw new HttpError(409, "This topic has questions. Delete or move them first.");
  }
  await query(`DELETE FROM topics WHERE id = $1`, [id]);
  return { ok: true };
});
