import { route } from "@/lib/api";
import { query } from "@/lib/db";

// GET /api/instructor/courses  courses taught by the logged-in instructor
export const GET = route(["instructor"], async ({ user }) => {
  const courses = await query(
    `SELECT c.id, c.code, c.title, c.description,
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students,
            (SELECT COUNT(*)::int FROM materials m WHERE m.course_id = c.id) AS materials,
            (SELECT COUNT(*)::int FROM questions q WHERE q.course_id = c.id AND q.status = 'approved') AS questions,
            (SELECT COUNT(*)::int FROM assessments a WHERE a.course_id = c.id) AS assessments
       FROM courses c WHERE c.instructor_id = $1 ORDER BY c.code`,
    [user.id],
  );
  return { courses };
});
