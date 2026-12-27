import { route, toId, ownCourse, body, str, HttpError } from "@/lib/api";
import { one } from "@/lib/db";

// POST /api/instructor/courses/:id/topics  { name }
export const POST = route(["instructor"], async ({ user, params, req }) => {
  const id = toId(params.id);
  await ownCourse(user, id);
  const name = str((await body(req)).name, "Topic name", 100);
  if (await one(`SELECT 1 FROM topics WHERE course_id = $1 AND lower(name) = lower($2)`, [id, name])) {
    throw new HttpError(409, "This topic already exists in the course.");
  }
  const row = await one(`INSERT INTO topics (course_id, name) VALUES ($1, $2) RETURNING id`, [id, name]);
  return { id: row.id };
});
