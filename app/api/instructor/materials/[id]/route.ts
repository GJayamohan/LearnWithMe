import { route, toId, ownCourse, HttpError } from "@/lib/api";
import { one, query } from "@/lib/db";

// DELETE /api/instructor/materials/:id
export const DELETE = route(["instructor"], async ({ user, params }) => {
  const id = toId(params.id);
  const m = await one(`SELECT course_id FROM materials WHERE id = $1`, [id]);
  if (!m) throw new HttpError(404, "Material not found.");
  await ownCourse(user, m.course_id);
  await query(`DELETE FROM materials WHERE id = $1`, [id]);
  return { ok: true };
});
