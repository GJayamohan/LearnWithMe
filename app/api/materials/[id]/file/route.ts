import { route, toId, HttpError } from "@/lib/api";
import { one } from "@/lib/db";

// GET /api/materials/:id/file  download an uploaded file.
// Allowed for: admin, the course's instructor, and students enrolled in the course.
export const GET = route(["admin", "instructor", "student"], async ({ user, params }) => {
  const m = await one(
    `SELECT m.file_name, m.file_mime, m.file_data, m.course_id, c.instructor_id
       FROM materials m JOIN courses c ON c.id = m.course_id
      WHERE m.id = $1 AND m.kind = 'file'`,
    [toId(params.id)],
  );
  if (!m) throw new HttpError(404, "File not found.");

  let allowed = user.role === "admin";
  if (user.role === "instructor") allowed = m.instructor_id === user.id;
  if (user.role === "student") {
    allowed = Boolean(
      await one(`SELECT 1 FROM enrollments WHERE course_id = $1 AND student_id = $2`, [m.course_id, user.id]),
    );
  }
  if (!allowed) throw new HttpError(404, "File not found.");

  return new Response(new Uint8Array(m.file_data), {
    headers: {
      "Content-Type": m.file_mime,
      "Content-Disposition": `inline; filename="${String(m.file_name).replace(/[^\w.\- ]/g, "_")}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
